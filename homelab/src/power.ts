import type { Data } from "./collect.ts"
import { document, escape, intro, line, n, percent, rect, text, thousands, type Format, type Theme } from "./svg.ts"

const WEEK = 7 * 1440, OPENS = 7 * 60, BIN = 10
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** Band F3 of Italian bills, the cheap one: 23 to 7 every night, and the whole of Sunday. */
const isCheap = (minute: number) => minute >= 6 * 1440 || minute % 1440 < OPENS || minute % 1440 >= 23 * 60
const cheap = ({ minutes }: Data) => minutes.filter(isCheap).length
const heading = (data: Data) => `${percent(cheap(data) / data.minutes.length)} of my commits run on cheap power`

/** Commits around each moment of the week. Sunday night runs into Monday, so it goes round. */
function curve(minutes: number[]): number[] {
  const bins = Array.from({ length: WEEK / BIN }, () => 0)
  for (const minute of minutes) bins[Math.floor(minute / BIN)]++
  const spread = 2.2, reach = 7
  return bins.map((_, index) => {
    let height = 0
    for (let near = -reach; near <= reach; near++) height += bins[(index + near + bins.length) % bins.length] * Math.exp(-((near / spread) ** 2) / 2)
    return height
  })
}

/** One line a day, from 7 in the morning to 7 the next, so a night stays with the day it belongs to. */
export function drawPower(data: Data, { width, phone }: Format, theme: Theme): string {
  const sentence = `Italian homes usually pay less for electricity from 23 to 7 and all of Sunday. A homelab never sleeps, so it notices. `
    + `Each line is a day in Milan, from 7 in the morning to 7 the next, and it rises with my commits.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const left = phone ? 0 : 290, labels = 38, x0 = left + labels, wide = width - x0
  const gap = phone ? 34 : 40, peak = phone ? 62 : 84
  const top = phone ? block.bottom + 26 + peak : 14 + peak, bottom = top + 6 * gap
  const heights = curve(data.minutes), max = Math.max(...heights)
  const x = (minute: number) => x0 + (minute / 1440) * wide
  const night = x(23 * 60 - OPENS)

  const rows = DAYS.map((name, day) => {
    const base = top + day * gap
    const points = Array.from({ length: 1440 / BIN + 1 }, (_, step) => {
      const bin = ((day * 1440 + OPENS) / BIN + step) % heights.length
      return [x(step * BIN), base - (heights[bin] / max) * peak] as const
    })
    const draw = (from: number, to: number) => `M${points.slice(from, to + 1).map(([px, py]) => `${n(px)} ${n(py)}`).join("L")}`
    const split = (23 * 60 - OPENS) / BIN, last = points.length - 1, sunday = day === 6
    const body = `<path d="${draw(0, last)}L${n(width)} ${n(base + 2)}H${n(x0)}z" fill="var(--paper)"/>`
    const under = (from: number, to: number) => `<path d="${draw(from, to)}L${n(points[to][0])} ${n(base)}H${n(points[from][0])}z" fill="var(--accent)" opacity=".14"/>`
    return body + under(sunday ? 0 : split, last)
      + (sunday ? "" : line(draw(0, split), "ink", 1.7, `stroke-linejoin="round"`)) + line(draw(sunday ? 0 : split, last), "accent", 2, `stroke-linejoin="round"`)
      + text(left, base + 1, name, { size: 13, bold: true, color: sunday ? "accent" : "ink" })
  }).join("")
  const axis = [7, 12, 18, 23, 31].map((hour) => {
    const at = x(hour * 60 - OPENS)
    return line(`M${n(Math.min(at, width - 0.5))} ${n(bottom + 7)}v5`, hour >= 23 ? "accent" : "muted", 1)
      + text(at, bottom + 27, `${hour % 24}:00`, { size: 12, color: hour >= 23 ? "accent" : "muted", bold: hour >= 23, anchor: hour === 7 ? "start" : hour === 31 ? "end" : "middle" })
  }).join("")
  // Behind the lines, so the hills stand in front of it.
  const zone = rect(night, top - peak + (phone ? 4 : -6), width - night, bottom - top + peak + 8, "plate")
    + text((night + width) / 2, top - peak + (phone ? 20 : 12), "Cheap", { size: 12.5, bold: true, color: "accent", anchor: "middle" })
  // The paper under each hill hides the ones behind it, but it must match the zone it covers.
  const paper = rows.replaceAll(`fill="var(--paper)"/>`, `fill="url(#ground)"/>`)
  const ground = `<defs><linearGradient id="ground" gradientUnits="userSpaceOnUse" x1="${n(night - 0.1)}" x2="${n(night + 0.1)}" y1="0" y2="0"><stop offset="0" stop-color="var(--paper)"/><stop offset="1" stop-color="var(--plate)"/></linearGradient></defs>`
  return document({ width, height: Math.max(block.bottom, bottom + 32), theme, title: heading(data), body: ground + block.svg + zone + paper + axis })
}

export const describePower = (data: Data) =>
  escape(`${heading(data)}: ${thousands(cheap(data))} of ${thousands(data.minutes.length)} happen between 23 and 7 or on a Sunday, Milan time.`)
