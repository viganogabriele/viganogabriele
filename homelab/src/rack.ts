import { LINES_PER_LIGHT } from "../config.ts"
import type { Data, Unit } from "./collect.ts"
import { document, escape, fitted, n, rect, sum, text, thousands, type Format, type Theme } from "./svg.ts"

const lines = (data: Data) => ({ mine: sum(data.units.map(({ mine }) => mine)), total: sum(data.units.map(({ total }) => total)) })
/** Rounding must not turn a few lines into nothing, or almost everything into everything. */
function share({ mine, total }: { mine: number; total: number }): string {
  if (mine === 0) return "–"
  if (mine === total) return "100%"
  const value = (mine / total) * 100
  return value < 1 ? "<1%" : `${Math.min(99, Math.round(value))}%`
}
const heading = (data: Data) => `My name is on ${share(lines(data))} of PoliNetwork’s code`

/** The last one stands for all the small ones, and has no repository of its own. */
export function unitsOf(data: Data): (Unit & { rest?: boolean })[] {
  const { total } = lines(data)
  const big = data.units.filter((unit) => unit.total / total >= 0.018), small = data.units.filter((unit) => !big.includes(unit))
  return small.length === 0 ? big : [...big, { rest: true, name: `${small.length} more`, mine: sum(small.map(({ mine }) => mine)), total: sum(small.map(({ total }) => total)) }]
}

export const rackHeading = heading
export function rackSentence(data: Data): string {
  const { mine, total } = lines(data)
  return `Each light is ${thousands(LINES_PER_LIGHT)} lines. Of the ${thousands(total)} in PoliNetwork’s active public repositories, git blame puts my name on ${thousands(mine)}: the blue ones. Click a unit to open its repository.`
}

/**
 * One picture per unit, because a picture in a README can only have one link. They pile up with no frame around
 * them, so a browser that leaves a pixel between two pictures does no harm.
 */
export function drawUnit(unit: Unit, index: number, { width, phone }: Format, theme: Theme): string {
  const ear = phone ? 12 : 20, names = phone ? 104 : 172, values = phone ? 40 : 58
  const room = width - 2 * ear - names - values, step = phone ? 9 : 10.6, perRow = Math.floor(room / step)
  const lights = Math.max(1, Math.round(unit.total / LINES_PER_LIGHT)), lit = Math.round(unit.mine / LINES_PER_LIGHT)
  const rows = Math.ceil(lights / perRow), height = Math.max(phone ? 29 : 31, rows * step + 17), middle = height / 2
  const first = middle - ((rows - 1) * step) / 2, size = phone ? 11.5 : 14
  const dot = (light: number) => `M${n(ear + names + ((light % perRow) + 0.5) * step)} ${n(first + Math.floor(light / perRow) * step)}h0`
  const mine = Array.from({ length: lit }, (_, light) => light)
  // A few of mine blink, like disks at work.
  const blinks = (light: number) => (light * 7 + index * 3) % 5 === 0
  const draw = (d: string, color: string, more = "") => d && `<path d="${d}" stroke="var(--${color})"${more}/>`
  const color = unit.mine > 0 ? "ink" as const : "muted" as const
  const body = rect(0, 0, width, height, "plate", 3) + rect(ear, 0, 1, height, "faint") + rect(width - ear - 1, 0, 1, height, "faint")
    + [ear / 2, width - ear / 2].map((x) => `<circle cx="${n(x)}" cy="${n(middle)}" r="${phone ? 2 : 3}" fill="none" stroke="var(--off)" stroke-width="1.4"/>`).join("")
    + fitted(ear + (phone ? 7 : 14), middle + size * 0.35, names - (phone ? 12 : 26), unit.name, { size, bold: true, color })
    + `<g fill="none" stroke-width="${n(step * 0.58)}" stroke-linecap="round">${draw(Array.from({ length: Math.max(0, lights - lit) }, (_, light) => dot(lit + light)).join(""), "off")}`
    + draw(mine.filter((light) => !blinks(light)).map(dot).join(""), "accent")
    + mine.filter(blinks).map((light) => draw(dot(light), "accent", ` class="led" style="animation-delay:-${n(((light * 13 + index * 5) % 17) * 0.3)}s"`)).join("") + `</g>`
    + text(width - ear - (phone ? 7 : 14), middle + size * 0.35, share(unit), { size, bold: true, color, anchor: "end" })
  return document({
    width, height: height + 4, theme, title: unit.name, body,
    css: `.led{animation:led 2.9s steps(1) infinite}@keyframes led{0%,58%{opacity:1}59%,70%{opacity:.25}71%,84%{opacity:1}85%,92%{opacity:.25}93%,100%{opacity:1}}`,
  })
}
export const describeUnit = (unit: Unit) => escape(`${unit.name}, ${thousands(unit.total)} lines${unit.mine > 0 ? `, ${share(unit)} under my name` : ""}`)

