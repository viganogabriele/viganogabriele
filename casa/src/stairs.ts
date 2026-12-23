import type { Data } from "./collect.ts"
import { cat, CAT_CSS, document, escape, intro, line, n, percent, rect, text, thousands, type Format, type Theme } from "./svg.ts"

/** One step for each of these, in minutes. */
const STEPS: [minutes: number, label: string, short: string][] = [
  [1, "1 minute", "1 min"], [5, "5 minutes", "5 min"], [30, "30 minutes", "30 min"], [120, "2 hours", "2 h"],
  [480, "8 hours", "8 h"], [1440, "a day", "1 day"], [10080, "a week", "1 week"],
]

function duration(minutes: number): string {
  const [value, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [minutes / 60, "hour"] : [minutes / 1440, "day"]
  const count = Math.max(1, Math.round(value))
  return `${count} ${unit}${count === 1 ? "" : "s"}`
}
const median = ({ pulls }: Data) => pulls.merged[Math.floor(pulls.merged.length / 2)]
const within = ({ pulls }: Data, minutes: number) => pulls.merged.filter((time) => time <= minutes).length / pulls.merged.length
const heading = (data: Data) => `Half of my pull requests are upstairs within ${duration(median(data))}`

/** A cumulative chart that happens to be a staircase. The top landing is every merged pull request. */
export function drawStairs(data: Data, { width, phone }: Format, theme: Theme): string {
  const { opened, merged } = data.pulls
  const sentence = `I opened ${thousands(opened)} in public and ${thousands(merged.length)} were merged. Each step is how many had made it by then. `
    + `The cat waits where half of them have gone past.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const left = phone ? 0 : 290, tall = phone ? 190 : 236
  const top = phone ? block.bottom + 34 : 22, ground = top + tall
  const wide = (width - left) / STEPS.length
  const step = (index: number) => ({ x: left + index * wide, y: ground - within(data, STEPS[index][0]) * (tall - 14) })
  const half = STEPS.findIndex(([minutes]) => within(data, minutes) >= 0.5)
  const body = STEPS.map(([, label, short], index) => {
    const { x, y } = step(index), past = index >= half
    const share = percent(within(data, STEPS[index][0]))
    return rect(x, y, wide + 0.3, ground - y, "soft") + rect(x, y, wide + 0.3, 7, past ? "accent" : "faint")
      + `<path d="M${n(x)} ${n(ground)}V${n(y)}" stroke="var(--faint)"/>`
      + (index === half ? "" : text(x + wide / 2, y - 10, share, { size: phone ? 14 : 16, bold: true, anchor: "middle" }))
      + (index === half ? text(x + wide / 2, y + 26, share, { size: phone ? 14 : 16, bold: true, anchor: "middle" }) + cat(x + wide / 2, y, phone ? 1 : 1.35) : "")
      + text(x + wide / 2, ground + 20, phone ? short : label, { size: phone ? 11.5 : 12.5, color: "muted", anchor: "middle" })
  }).join("")
  return document({
    width, height: Math.max(block.bottom, ground + 26), theme, title: heading(data), css: CAT_CSS,
    body: block.svg + body + line(`M${n(left)} ${n(ground)}H${n(width)}`, "muted", 1.2),
  })
}

export const describeStairs = (data: Data) => escape(`${heading(data)}. ${STEPS.map(([minutes, label]) => `${percent(within(data, minutes))} within ${label}`).join(", ")}. `
  + `${thousands(data.pulls.merged.length)} merged out of ${thousands(data.pulls.opened)} opened.`)
