import type { Data } from "./collect.ts"
import { document, escape, intro, line, n, percent, rect, text, thousands, type Format, type Theme } from "./svg.ts"

function duration(minutes: number, short = false): string {
  const [value, unit, brief] = minutes < 60 ? [minutes, "minute", "min"] : minutes < 1440 ? [minutes / 60, "hour", "h"] : [minutes / 1440, "day", "d"]
  const count = Math.max(1, Math.round(value))
  return short ? `${count} ${brief}` : `${count} ${unit}${count === 1 ? "" : "s"}`
}
const RANKS = [0.25, 0.5, 0.75, 0.9]
const rank = ({ pulls }: Data, share: number) => pulls.merged[Math.min(pulls.merged.length - 1, Math.floor(share * pulls.merged.length))]
const heading = (data: Data) => `Half of my pull requests are merged within ${duration(rank(data, 0.5))}`

/** One track of the disk, unrolled. Every mark is a pull request and time runs on a log scale. */
export function drawLatency(data: Data, { width, phone }: Format, theme: Theme): string {
  const { opened, merged } = data.pulls
  const sentence = `Latency, the way a server would log it. Each mark is one of the ${thousands(merged.length)} that were merged, out of ${thousands(opened)} I opened in public. The faster half is blue.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const left = phone ? 0 : 290, tall = phone ? 56 : 72, top = phone ? block.bottom + 66 : 62
  const low = 0.5, high = Math.max(43_200, merged.at(-1)!)
  const x = (minutes: number) => left + 4 + (Math.log(Math.max(low, minutes) / low) / Math.log(high / low)) * (width - left - 8)
  const half = Math.ceil(merged.length / 2)
  const marks = (times: number[]) => times.map((time) => `M${n(x(time))} ${n(top + 5)}v${tall - 10}`).join("")
  const body = rect(left, top, width - left, tall, "plate", 3)
    // Drawn one by one: where they overlap, they get brighter.
    + merged.map((time, index) => line(marks([time]), index < half ? "accent" : "mark", 1.6, `opacity="${index < half ? 0.5 : 0.42}"`)).join("")

  let previous = -Infinity
  const labels = RANKS.map((share) => {
    const at = x(rank(data, share)), strong = share === 0.5, room = phone ? 62 : 92
    const label = Math.max(previous + room, Math.min(at, width - room / 2))
    previous = label
    return line(`M${n(at)} ${n(top - 2)}V${n(top - 12)}L${n(label)} ${n(top - 18)}`, strong ? "accent" : "muted", 1.4)
      + text(label, top - 40, duration(rank(data, share), phone), { size: phone ? 14 : 16, bold: true, color: strong ? "accent" : "ink", anchor: "middle" })
      + text(label, top - 24, `${percent(share)} merged`.slice(0, phone ? 3 : undefined), { size: 12, color: "muted", anchor: "middle" })
  }).join("")
  const axis = ([[1, "1 min"], [10, "10 min"], [60, "1 hour"], [480, "8 hours"], [1440, "1 day"], [10_080, "1 week"], [43_200, "1 month"]] as const)
    .filter(([minutes]) => !phone || ![480].includes(minutes)).map(([minutes, label]) =>
      line(`M${n(x(minutes))} ${n(top + tall + 3)}v5`, "muted", 1)
      + text(Math.min(x(minutes), width), top + tall + 23, phone ? label.replace(/ (h)ours?| (d)ay| (w)eek| (mo)nth/, " $1$2$3$4") : label, { size: 12, color: "muted", anchor: x(minutes) > width - 24 ? "end" : "middle" })).join("")
  return document({ width, height: Math.max(block.bottom, top + tall + 28), theme, title: heading(data), body: block.svg + body + labels + axis })
}

export const describeLatency = (data: Data) => escape(`${heading(data)}. ${RANKS.map((share) => `${percent(share)} within ${duration(rank(data, share))}`).join(", ")}. `
  + `${thousands(data.pulls.merged.length)} merged out of ${thousands(data.pulls.opened)} opened.`)
