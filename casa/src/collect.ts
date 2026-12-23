import { execFile } from "node:child_process"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { availableParallelism, tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { AUTHOR, languageOf, LOGIN, ORG, TIME_ZONE } from "../config.ts"

export type Repo = { name: string; commits: number; first: string; last: string }
export type Room = { name: string; mine: number; total: number }
export type Data = {
  /** When the count was made. */
  at: string
  own: Repo[]
  org: Repo[]
  /** Commits by weekday (Monday first) and hour, Milan time. */
  week: number[][]
  /** Commits that touched each language. */
  languages: Record<string, number>
  rooms: Room[]
  pulls: { opened: number; /** Minutes from opening to merging, ascending. */ merged: number[] }
}

const run = promisify(execFile)
const git = async (cwd: string, ...args: string[]) =>
  (await run("git", ["-C", cwd, ...args], { maxBuffer: 1 << 30 })).stdout

async function inParallel<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let next = 0
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await work(items[index])
    }
  }))
  return results
}

async function token(): Promise<string> {
  return process.env.GITHUB_TOKEN ?? (await run("gh", ["auth", "token"])).stdout.trim()
}

async function graphql(auth: string, query: string, variables: object): Promise<any> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${auth}`, "user-agent": "casa" },
      body: JSON.stringify({ query, variables }),
    })
    const body: any = await response.json().catch(() => ({}))
    if (response.ok && !body.errors) return body.data
    if (attempt === 4) throw new Error(`GitHub API ${response.status}: ${JSON.stringify(body.errors ?? body)}`)
    await new Promise((done) => setTimeout(done, attempt * 3000))
  }
}

async function pages(auth: string, query: string, variables: object, pick: (data: any) => any): Promise<any[]> {
  const nodes: any[] = []
  for (let after: string | null = null; ;) {
    const page = pick(await graphql(auth, query, { ...variables, after }))
    nodes.push(...page.nodes)
    if (!page.pageInfo.hasNextPage) return nodes
    after = page.pageInfo.endCursor
  }
}

type Found = { name: string; url: string; isPrivate: boolean; isFork: boolean; isArchived: boolean; languages: { totalSize: number } }

async function repositories(auth: string, kind: "user" | "organization", login: string): Promise<Found[]> {
  const query = `query($login:String!,$after:String){owner:${kind}(login:$login){repositories(first:100,after:$after,privacy:PUBLIC,ownerAffiliations:OWNER){
    pageInfo{hasNextPage endCursor} nodes{name url isPrivate isFork isArchived languages{totalSize}}}}}`
  const found: Found[] = await pages(auth, query, { login }, (data) => data.owner.repositories)
  // The token on my computer can see private repositories: drop them here, whatever the query said.
  return found.filter((repo) => !repo.isPrivate && !repo.isFork)
}

async function pullRequests(auth: string): Promise<Data["pulls"]> {
  const query = `query($login:String!,$after:String){user(login:$login){pullRequests(first:100,after:$after){
    pageInfo{hasNextPage endCursor} nodes{createdAt mergedAt repository{isPrivate}}}}}`
  const all = (await pages(auth, query, { login: LOGIN }, (data) => data.user.pullRequests)).filter((pull) => !pull.repository.isPrivate)
  const merged = all.filter((pull) => pull.mergedAt)
    .map((pull) => Math.round((Date.parse(pull.mergedAt) - Date.parse(pull.createdAt)) / 6000) / 10)
    .sort((a, b) => a - b)
  return { opened: all.length, merged }
}

type Commit = { sha: string; date: string; languages: Set<string> }

async function commitsIn(folder: string): Promise<Commit[]> {
  const log = await git(folder, "log", "--no-merges", "--format=%x01%H%x09%aI%x09%an", "--name-only").catch(() => "") // Empty repository.
  return log.split("\x01").slice(1).flatMap((entry) => {
    const [head, ...files] = entry.split("\n")
    const [sha, date, author] = head.split("\t")
    if (!AUTHOR.test(author.normalize("NFC"))) return []
    return [{ sha, date, languages: new Set(files.map(languageOf).filter((language) => language !== undefined)) }]
  })
}

/** Lines of source code that are not blank, and how many of them `git blame` puts under my name. */
async function linesIn(folder: string, mineToo: boolean): Promise<{ mine: number; total: number }> {
  const files = (await git(folder, "ls-files", "-z")).split("\0").filter((file) => file && languageOf(file))
  const counts = await inParallel(files, availableParallelism(), async (file) => {
    if (!mineToo) {
      const content = await readFile(join(folder, file), "utf8").catch(() => "") // Symbolic links to nowhere.
      return { mine: 0, total: content.split("\n").filter((line) => line.trim()).length }
    }
    let mine = 0, total = 0, author = ""
    for (const line of (await git(folder, "blame", "--line-porcelain", "--", file).catch(() => "")).split("\n")) {
      if (line.startsWith("author ")) author = line.slice(7)
      else if (line.startsWith("\t") && line.trim()) {
        total++
        if (AUTHOR.test(author.normalize("NFC"))) mine++
      }
    }
    return { mine, total }
  })
  return counts.reduce((sum, count) => ({ mine: sum.mine + count.mine, total: sum.total + count.total }), { mine: 0, total: 0 })
}

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, weekday: "short", hour: "2-digit", hourCycle: "h23" })
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export async function collect(): Promise<Data> {
  const auth = await token()
  const [own, org, pulls] = await Promise.all([
    repositories(auth, "user", LOGIN), repositories(auth, "organization", ORG), pullRequests(auth),
  ])
  const data: Data = {
    at: new Date().toISOString(), own: [], org: [], rooms: [], pulls,
    week: DAYS.map(() => Array.from({ length: 24 }, () => 0)), languages: {},
  }
  const folder = await mkdtemp(join(tmpdir(), "casa-"))
  const seen = new Set<string>()
  try {
    const jobs = [
      ...own.map((repo) => ({ repo, mine: true })),
      ...org.filter((repo) => !repo.isArchived && repo.languages.totalSize > 0).map((repo) => ({ repo, mine: false })),
    ]
    await inParallel(jobs, 4, async ({ repo, mine }) => {
      const clone = join(folder, `${mine ? "own" : "org"}-${repo.name}`)
      await run("git", ["clone", "--quiet", "--single-branch", repo.url, clone])
      const commits = (await commitsIn(clone)).filter(({ sha }) => !seen.has(sha))
      for (const commit of commits) {
        seen.add(commit.sha)
        const parts = Object.fromEntries(clock.formatToParts(new Date(commit.date)).map(({ type, value }) => [type, value]))
        data.week[DAYS.indexOf(parts.weekday)][Number(parts.hour)]++
        for (const language of commit.languages) data.languages[language] = (data.languages[language] ?? 0) + 1
      }
      if (commits.length > 0) {
        const dates = commits.map(({ date }) => new Date(date).toISOString()).sort()
        data[mine ? "own" : "org"].push({ name: repo.name, commits: commits.length, first: dates[0], last: dates.at(-1)! })
      }
      if (!mine) {
        const lines = await linesIn(clone, commits.length > 0)
        if (lines.total > 0) data.rooms.push({ name: repo.name, ...lines })
      }
      await rm(clone, { recursive: true, force: true })
    })
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
  // The clones finish in any order, the files should not change because of it.
  data.own.sort((a, b) => a.first.localeCompare(b.first))
  data.org.sort((a, b) => a.first.localeCompare(b.first))
  data.rooms.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  return data
}
