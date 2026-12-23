import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { availableParallelism, tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { AUTHOR, HIDDEN, languageOf, LOGIN, ORG, TIME_ZONE } from "../config.ts"

export type Project = { name: string; /** When I made each commit, oldest first. */ commits: string[] }
export type Unit = { name: string; mine: number; total: number }
export type Data = {
  /** When the count was made. */
  at: string
  own: Project[]
  org: Project[]
  /** Minutes from Monday 00:00 in Milan, one for every commit. */
  minutes: number[]
  /** Commits that touched each language. */
  languages: Record<string, number>
  units: Unit[]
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
      headers: { authorization: `Bearer ${auth}`, "user-agent": "homelab" },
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

type Found = { name: string; url: string; isPrivate: boolean; isFork: boolean; isArchived: boolean; languages: { totalSize: number }; defaultBranchRef: { target: { oid: string } } | null }

async function repositories(auth: string, kind: "user" | "organization", login: string): Promise<Found[]> {
  const query = `query($login:String!,$after:String){owner:${kind}(login:$login){repositories(first:100,after:$after,privacy:PUBLIC,ownerAffiliations:OWNER){
    pageInfo{hasNextPage endCursor} nodes{name url isPrivate isFork isArchived languages{totalSize} defaultBranchRef{target{oid}}}}}}`
  const found: Found[] = await pages(auth, query, { login }, (data) => data.owner.repositories)
  // The token on my computer can see private repositories: drop them here, whatever the query said.
  return found.filter((repo) => !repo.isPrivate && !repo.isFork && repo.defaultBranchRef && !HIDDEN.has(repo.name))
}

async function pullRequests(auth: string): Promise<Data["pulls"]> {
  const query = `query($login:String!,$after:String){user(login:$login){pullRequests(first:100,after:$after){
    pageInfo{hasNextPage endCursor} nodes{createdAt mergedAt repository{isPrivate name owner{login}}}}}}`
  const all = (await pages(auth, query, { login: LOGIN }, (data) => data.user.pullRequests))
    .filter(({ repository }) => !repository.isPrivate && !(repository.owner.login === LOGIN && HIDDEN.has(repository.name)))
  const merged = all.filter((pull) => pull.mergedAt)
    .map((pull) => Math.round((Date.parse(pull.mergedAt) - Date.parse(pull.createdAt)) / 6000) / 10)
    .sort((a, b) => a - b)
  return { opened: all.length, merged }
}

/** Everything the API can tell without cloning. Two equal surveys draw the same pictures. */
export type Survey = { own: Found[]; org: Found[]; pulls: Data["pulls"]; fingerprint: string }

export async function survey(): Promise<Survey> {
  const auth = await token()
  const [own, org, pulls] = await Promise.all([
    repositories(auth, "user", LOGIN), repositories(auth, "organization", ORG), pullRequests(auth),
  ])
  const heads = [...own, ...org].map((repo) => `${repo.url} ${repo.defaultBranchRef!.target.oid} ${repo.isArchived}`).sort()
  const fingerprint = createHash("sha256").update(JSON.stringify([heads, pulls.opened, pulls.merged.length])).digest("hex").slice(0, 16)
  return { own, org, pulls, fingerprint }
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

const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
function minuteOfWeek(date: string): number {
  const parts = Object.fromEntries(clock.formatToParts(new Date(date)).map(({ type, value }) => [type, value]))
  return DAYS.indexOf(parts.weekday) * 1440 + Number(parts.hour) * 60 + Number(parts.minute)
}

export async function collect({ own, org, pulls }: Survey): Promise<Data> {
  const data: Data = { at: new Date().toISOString(), own: [], org: [], minutes: [], languages: {}, units: [], pulls }
  const folder = await mkdtemp(join(tmpdir(), "homelab-"))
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
        data.minutes.push(minuteOfWeek(commit.date))
        for (const language of commit.languages) data.languages[language] = (data.languages[language] ?? 0) + 1
      }
      if (commits.length > 0)
        data[mine ? "own" : "org"].push({ name: repo.name, commits: commits.map(({ date }) => new Date(date).toISOString()).sort() })
      if (!mine) {
        const lines = await linesIn(clone, commits.length > 0)
        if (lines.total > 0) data.units.push({ name: repo.name, ...lines })
      }
      await rm(clone, { recursive: true, force: true })
    })
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
  // The clones finish in any order, the files should not change because of it.
  for (const projects of [data.own, data.org]) projects.sort((a, b) => a.commits[0].localeCompare(b.commits[0]) || a.name.localeCompare(b.name))
  data.minutes.sort((a, b) => a - b)
  data.units.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
  return data
}
