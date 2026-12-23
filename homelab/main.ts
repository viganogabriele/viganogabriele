import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { TIME_ZONE } from "./config.ts"
import { collect, survey, type Data } from "./src/collect.ts"
import { drawDisk } from "./src/disk.ts"
import { drawLatency } from "./src/latency.ts"
import { drawPower } from "./src/power.ts"
import { drawRack } from "./src/rack.ts"
import { writeReadme } from "./src/readme.ts"
import { DESKTOP, PHONE } from "./src/svg.ts"

const here = import.meta.dirname, out = join(here, "out"), cache = join(here, ".count.json"), state = join(out, "state.json")
const option = (name: string) => process.argv.includes(`--${name}`)

/** What the pictures on the page were drawn from. The day counts too, because the head of the disk moves. */
type State = { day: string; fingerprint: string }
const today = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, dateStyle: "short" }).format(new Date())

let data: Data & { fingerprint: string }
if (option("cached")) data = JSON.parse(await readFile(cache, "utf8"))
else {
  const found = await survey()
  if (option("if-changed")) {
    const last: State = await readFile(state, "utf8").then(JSON.parse).catch(() => ({ day: "", fingerprint: "" }))
    if (last.day === today && last.fingerprint === found.fingerprint) {
      console.log("Nothing new since the last write.")
      process.exit(0)
    }
  }
  data = { fingerprint: found.fingerprint, ...await collect(found) }
  // Never replace the drawings with empty ones because the API had a bad day.
  if (data.own.length === 0 || data.units.length === 0 || data.pulls.merged.length === 0) throw new Error("The count came back empty, keeping the old pictures.")
  await writeFile(cache, JSON.stringify(data))
}

await mkdir(out, { recursive: true })
for (const [name, draw] of Object.entries({ disk: drawDisk, rack: drawRack, power: drawPower, latency: drawLatency })) {
  await writeFile(join(out, `${name}-light.svg`), draw(data, DESKTOP, "light"))
  await writeFile(join(out, `${name}-dark.svg`), draw(data, DESKTOP, "dark"))
  await writeFile(join(out, `${name}-phone.svg`), draw(data, PHONE, "auto"))
}
await writeFile(join(here, "..", "README.md"), writeReadme(data))
await writeFile(state, `${JSON.stringify({ day: today, fingerprint: data.fingerprint } satisfies State)}\n`)
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, "drawn=true\n")
