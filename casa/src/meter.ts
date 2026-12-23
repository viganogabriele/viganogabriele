import type { Data } from "./collect.ts"
import { document, escape, intro, line, n, percent, rect, sum, text, thousands, type Format, type Theme } from "./svg.ts"

/** Italian electricity bands. F3 is the cheap one: every night from 23 to 7, and the whole of Sunday. */
const band = (day: number, hour: number): 1 | 2 | 3 =>
  day === 6 || hour < 7 || hour === 23 ? 3 : day === 5 || hour === 7 || hour >= 19 ? 2 : 1

const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const inBand = (data: Data, wanted: number) => sum(data.week.flatMap((hours, day) => hours.filter((_, hour) => band(day, hour) === wanted)))
const all = (data: Data) => sum(data.week.flat())
const heading = (data: Data) => `${percent(inBand(data, 3) / all(data))} of my commits run on the cheap rate`

/** The dial of an old meter, with the last digit in yellow. */
function counter(x: number, y: number, value: number): string {
  const digits = String(value).padStart(6, "0")
  return `<rect x="${n(x)}" y="${n(y)}" width="204" height="58" rx="8" fill="#0f1318" stroke="#48515d" stroke-width="1.5"/>`
    + [...digits].map((digit, index) => {
      const left = x + 12 + index * 22, last = index === digits.length - 1
      return `<rect x="${n(left)}" y="${n(y + 12)}" width="19" height="34" rx="2.5" fill="${last ? "#ffc93c" : "#2a323d"}"/>`
        + `<text x="${n(left + 9.5)}" y="${n(y + 36)}" font-size="20" class="b" text-anchor="middle" fill="${last ? "#2a1d05" : "#f0f6fc"}">${digit}</text>`
    }).join("")
    // The disc turns, like the real one.
    + `<g transform="translate(${n(x + 171)} ${n(y + 29)})"><circle r="16" fill="#8b949e"/><circle r="12.5" fill="#c9d1d9"/><g class="disc"><path d="M0 0L-3.5 -12A12.5 12.5 0 0 1 3.5 -12z" fill="#d64545"/></g><circle r="2.5" fill="#48515d"/></g>`
}

export function drawMeter(data: Data, { width, phone }: Format, theme: Theme): string {
  const sentence = `Italian power bills split the week into three bands. F3, nights from 23 to 7 and all of Sunday, usually costs the least. `
    + `Every dot is an hour of the week in Milan, and it grows with my commits.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const labels = phone ? 30 : 36, left = phone ? 0 : 290
  const cell = (width - left - labels) / 24, tall = phone ? 21 : 27
  const top = phone ? block.bottom + 22 : 8, x0 = left + labels
  const max = Math.max(...data.week.flat())
  const dots = data.week.map((hours, day) => hours.map((count, hour) => {
    const night = band(day, hour) === 3
    const x = x0 + (hour + 0.5) * cell, y = top + (day + 0.5) * tall
    const tile = night ? rect(x - cell / 2, y - tall / 2, cell + 0.2, tall + 0.2, "soft") : ""
    if (count === 0) return tile + `<circle cx="${n(x)}" cy="${n(y)}" r="1" fill="var(--faint)"/>`
    const reach = Math.max(1.6, Math.sqrt(count / max) * (Math.min(cell, tall) / 2 - 0.4))
    return tile + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(reach)}" fill="var(--${night ? "accent" : "muted"})"${night ? "" : ` opacity="${band(day, hour) === 2 ? 0.75 : 0.5}"`}/>`
  }).join("")).join("")
  const bottom = top + 7 * tall
  const days = NAMES.map((name, day) => text(left, top + (day + 0.5) * tall + 4.5, name, { size: 12.5, color: day === 6 ? "ink" : "muted", bold: day === 6 })).join("")
  const hours = [0, 7, 12, 19, 23].map((hour) => line(`M${n(x0 + hour * cell)} ${n(bottom + 3)}v4`, "muted", 1)
    + text(x0 + hour * cell, bottom + 20, `${hour}:00`, { size: 12, color: "muted", anchor: hour === 0 ? "start" : hour === 23 ? "end" : "middle" })).join("")
  // How much of the total each band takes, as a single bar.
  const barY = bottom + (phone ? 40 : 44), barWidth = width - x0
  let from = x0
  const bands = ([[3, "accent", "nights and Sunday"], [2, "muted", "evenings and Saturday"], [1, "muted", "working hours"]] as const).map(([number, color, when]) => {
    const share = inBand(data, number) / all(data), wide = share * barWidth, start = from
    from += wide
    return rect(start, barY, wide - 3, 12, color, 3, number === 3 ? "" : `opacity="${number === 2 ? 0.75 : 0.5}"`)
      + text(start, barY + 30, `F${number}  ${percent(share)}`, { size: 13.5, bold: true })
      + (phone ? "" : text(start, barY + 47, when, { size: 12, color: "muted" }))
  }).join("")
  const end = barY + (phone ? 36 : 52)
  const dial = phone ? "" : counter(0, Math.max(block.bottom + 20, end - 60), all(data))
  return document({
    width, height: Math.max(end, phone ? 0 : block.bottom + 80), theme, title: heading(data),
    css: `.disc{animation:disc 7s linear infinite}@keyframes disc{to{transform:rotate(360deg)}}`,
    body: block.svg + dots + days + hours + bands + dial,
  })
}

export const describeMeter = (data: Data) => escape(`${heading(data)}: ${thousands(inBand(data, 3))} of ${thousands(all(data))} fall at night, from 23 to 7, or on a Sunday. `
  + `Evenings and Saturdays take ${percent(inBand(data, 2) / all(data))}, working hours ${percent(inBand(data, 1) / all(data))}.`)
