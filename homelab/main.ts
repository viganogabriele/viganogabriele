import { appendFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { PORTS, TIME_ZONE } from "./config.ts"
import { collect, survey, type Data } from "./src/collect.ts"
import { drawDisk } from "./src/disk.ts"
import { drawDrive, DRIVES_HEADING, DRIVES_SENTENCE, drivesOf } from "./src/drives.ts"
import { drawLatency } from "./src/latency.ts"
import { drawPower } from "./src/power.ts"
import { drawPort } from "./src/ports.ts"
import { drawUnit, rackHeading, rackSentence, unitsOf } from "./src/rack.ts"
import { writeReadme } from "./src/readme.ts"
import { DESKTOP, header, PHONE, type Format, type Theme } from "./src/svg.ts"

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

const pictures: Record<string, (format: Format, theme: Theme) => string> = {
  disk: (format, theme) => drawDisk(data, format, theme),
  power: (format, theme) => drawPower(data, format, theme),
  latency: (format, theme) => drawLatency(data, format, theme),
  drives: (format, theme) => header(DRIVES_HEADING, DRIVES_SENTENCE, format, theme),
  rack: (format, theme) => header(rackHeading(data), rackSentence(data), format, theme),
}
PORTS.forEach(({ file, label, address }, index) => { pictures[`port-${file}`] = ({ phone }, theme) => drawPort(label, address, index, phone, theme) })
for (const drive of drivesOf(data)) pictures[`drive-${drive.repo}`] = ({ phone }, theme) => drawDrive(drive, phone, theme)
unitsOf(data).forEach((unit, index) => { pictures[`unit-${index + 1}`] = (format, theme) => drawUnit(unit, index, format, theme) })

// Draw everything first, so that a mistake leaves the old files alone.
const files = Object.entries(pictures).flatMap(([name, draw]) => [
  [`${name}-light.svg`, draw(DESKTOP, "light")], [`${name}-dark.svg`, draw(DESKTOP, "dark")], [`${name}-phone.svg`, draw(PHONE, "auto")],
])
await mkdir(out, { recursive: true })
for (const old of await readdir(out)) if (old.endsWith(".svg")) await rm(join(out, old))
for (const [name, svg] of files) await writeFile(join(out, name), svg)
await writeFile(join(here, "..", "README.md"), writeReadme(data))
await writeFile(state, `${JSON.stringify({ day: today, fingerprint: data.fingerprint } satisfies State)}\n`)
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, "drawn=true\n")
