import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { collect, type Data } from "./src/collect.ts"
import { drawHouse } from "./src/house.ts"
import { drawMeter } from "./src/meter.ts"
import { drawPlan } from "./src/plan.ts"
import { drawPlate, PLATES } from "./src/plates.ts"
import { writeReadme } from "./src/readme.ts"
import { drawStairs } from "./src/stairs.ts"
import { DESKTOP, PHONE } from "./src/svg.ts"

const here = import.meta.dirname, out = join(here, "out"), cache = join(here, ".count.json")

const data: Data = process.argv.includes("--cached") ? JSON.parse(await readFile(cache, "utf8")) : await collect()
// Never replace the house with an empty one because the API had a bad day.
if (data.own.length === 0 || data.rooms.length === 0 || data.pulls.merged.length === 0) throw new Error("The count came back empty, keeping the old pictures.")
await writeFile(cache, JSON.stringify(data))

await mkdir(out, { recursive: true })
for (const [name, draw] of Object.entries({ house: drawHouse, meter: drawMeter, plan: drawPlan, stairs: drawStairs })) {
  await writeFile(join(out, `${name}-light.svg`), draw(data, DESKTOP, "light"))
  await writeFile(join(out, `${name}-dark.svg`), draw(data, DESKTOP, "dark"))
  await writeFile(join(out, `${name}-phone.svg`), draw(data, PHONE, "auto"))
}
for (const { file, label } of PLATES) await writeFile(join(out, `plate-${file}.svg`), drawPlate(label))
await writeFile(join(here, "..", "README.md"), writeReadme(data))
