import { LINES_PER_LIGHT } from "../config.ts"
import type { Data, Unit } from "./collect.ts"
import { document, escape, fitted, intro, n, rect, sum, text, thousands, type Format, type Theme } from "./svg.ts"

const lines = (data: Data) => ({ mine: sum(data.units.map(({ mine }) => mine)), total: sum(data.units.map(({ total }) => total)) })
/** Rounding must not turn a few lines into nothing, or almost everything into everything. */
function share({ mine, total }: { mine: number; total: number }): string {
  if (mine === 0) return "–"
  if (mine === total) return "100%"
  const value = (mine / total) * 100
  return value < 1 ? "<1%" : `${Math.min(99, Math.round(value))}%`
}
const heading = (data: Data) => `My name is on ${share(lines(data))} of PoliNetwork’s code`

function unitsOf(data: Data): Unit[] {
  const { total } = lines(data)
  const big = data.units.filter((unit) => unit.total / total >= 0.018), small = data.units.filter((unit) => !big.includes(unit))
  return small.length === 0 ? big : [...big, { name: `${small.length} more`, mine: sum(small.map(({ mine }) => mine)), total: sum(small.map(({ total }) => total)) }]
}

/** Every light is the same number of lines, so a unit is as tall as its repository is big. */
export function drawRack(data: Data, { width, phone }: Format, theme: Theme): string {
  const { mine, total } = lines(data)
  const sentence = `PoliNetwork is the student network I help run. Each unit in this rack is one of its public repositories, each light is ${thousands(LINES_PER_LIGHT)} lines. `
    + `Of ${thousands(total)} lines, git blame puts my name on ${thousands(mine)}. Those are the blue ones.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const left = phone ? 0 : 290, top = phone ? block.bottom + 20 : 4
  const rail = phone ? 7 : 14, names = phone ? 98 : 146, values = phone ? 38 : 48
  const x = left + rail, wide = width - left - 2 * rail
  const room = wide - names - values, step = phone ? 9.2 : 10.4, perRow = Math.floor(room / step)

  let y = top + rail / 2 + 3, body = ""
  for (const [index, unit] of unitsOf(data).entries()) {
    const lights = Math.max(1, Math.round(unit.total / LINES_PER_LIGHT)), lit = Math.round(unit.mine / LINES_PER_LIGHT)
    const rows = Math.ceil(lights / perRow), height = Math.max(24, rows * step + 13)
    const first = y + height / 2 - ((rows - 1) * step) / 2, size = phone ? 11.5 : 13
    const dot = (light: number) => `M${n(x + names + ((light % perRow) + 0.5) * step)} ${n(first + Math.floor(light / perRow) * step)}h0`
    const dots = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, light) => dot(from + light)).join("")
    // A few of mine blink, like disks at work.
    const blinking = Array.from({ length: lit }, (_, light) => light).filter((light) => (light * 7 + index * 3) % 5 === 0)
    const steady = Array.from({ length: lit }, (_, light) => light).filter((light) => !blinking.includes(light))
    const draw = (d: string, color: string, more = "") => d && `<path d="${d}" stroke="var(--${color})"${more}/>`
    body += rect(x, y, wide, height, "plate", 2.5)
      + fitted(x + (phone ? 8 : 12), y + height / 2 + size * 0.35, names - (phone ? 14 : 22), unit.name, { size, bold: true, color: unit.mine > 0 ? "ink" : "muted" })
      + `<g fill="none" stroke-width="${n(step * 0.58)}" stroke-linecap="round">${draw(dots(lit, lights), "off")}${draw(steady.map(dot).join(""), "accent")}`
      + blinking.map((light) => draw(dot(light), "accent", ` class="led" style="animation-delay:-${n(((light * 13 + index * 5) % 17) * 0.3)}s"`)).join("") + `</g>`
      + text(x + wide - (phone ? 8 : 12), y + height / 2 + size * 0.35, share(unit), { size, color: unit.mine > 0 ? "ink" : "muted", anchor: "end" })
    y += height + 3
  }
  const bottom = y + rail / 2
  // The two rails, with their screw holes.
  const holes = Array.from({ length: Math.floor((bottom - top - 14) / 16) }, (_, index) => `M${n(left + rail / 2)} ${n(top + 14 + index * 16)}h0M${n(width - rail / 2)} ${n(top + 14 + index * 16)}h0`).join("")
  const frame = `<rect x="${n(left + 0.75)}" y="${n(top)}" width="${n(width - left - 1.5)}" height="${n(bottom - top)}" rx="5" fill="none" stroke="var(--faint)" stroke-width="1.5"/>`
    + `<path d="${holes}" stroke="var(--off)" stroke-width="${phone ? 2 : 3.2}" stroke-linecap="round"/>`
  return document({
    width, height: Math.max(block.bottom, bottom + 2), theme, title: heading(data), body: block.svg + frame + body,
    css: `.led{animation:led 2.9s steps(1) infinite}@keyframes led{0%,58%{opacity:1}59%,70%{opacity:.25}71%,84%{opacity:1}85%,92%{opacity:.25}93%,100%{opacity:1}}`,
  })
}

export function describeRack(data: Data): string {
  const { mine, total } = lines(data)
  return escape(`${heading(data)}: ${thousands(mine)} of ${thousands(total)} lines in its active public repositories. `
    + `${data.units.filter((unit) => unit.mine > 0).sort((a, b) => b.mine / b.total - a.mine / a.total).map((unit) => `${unit.name} ${share(unit)}`).join(", ")}.`)
}
