import { TIME_ZONE } from "../config.ts"
import { circle, line, n, path, type Color } from "./svg.ts"

const DAY = 86_400_000
/** A new moon, and the average time between two of them. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14)
const LUNATION = 29.530588 * DAY

/** 0 is new, 0.5 is full. */
export const moonPhase = (at: Date) => (((at.getTime() - NEW_MOON) % LUNATION) + LUNATION) % LUNATION / LUNATION

/** Tonight's moon as it looks from Milan: it grows from the right. */
export function moon(x: number, y: number, r: number, at: Date): string {
  const phase = moonPhase(at)
  const waxing = phase < 0.5
  const terminator = Math.cos(phase * 2 * Math.PI) * r
  const outer = waxing ? 1 : 0
  const inner = (terminator > 0) === waxing ? 0 : 1
  const lit = `M${n(x)} ${n(y - r)}A${r} ${r} 0 0 ${outer} ${n(x)} ${n(y + r)}A${n(Math.abs(terminator))} ${r} 0 0 ${inner} ${n(x)} ${n(y - r)}z`
  return `<g class="night"><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 2.6)}" fill="url(#moon)"/><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#1c2430"/><path d="${lit}" fill="#f7e9bf"/></g>`
}

export const sun = (x: number, y: number, r: number) =>
  `<g class="day"><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 1.7)}" fill="#ffd45e" opacity=".22"/><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="#ffcb3d"/></g>`

export const cloud = (x: number, y: number, scale: number) =>
  `<path class="day" transform="translate(${n(x)} ${n(y)}) scale(${scale})" d="M0 0a11 11 0 0 1 4 -21a18 18 0 0 1 34 -5a14 14 0 0 1 22 10a8.5 8.5 0 0 1 2 16z" fill="#e6eef4"/>`

export function stars(areas: [x: number, y: number, width: number, height: number][], random: () => number): string {
  const dots = areas.flatMap(([x, y, width, height]) => Array.from({ length: Math.round((width * height) / 1500) }, () =>
    `<circle cx="${n(x + random() * width)}" cy="${n(y + random() * height)}" r="${n(0.5 + random() * 0.8)}"${random() < 0.3 ? ` class="tw" style="animation-delay:-${n(random() * 6)}s"` : ` opacity="${n(0.3 + random() * 0.5)}"`}/>`))
  return `<g class="night" fill="#fff">${dots.join("")}</g>`
}
export const SKY_CSS = `.tw{animation:tw 6s ease-in-out infinite}@keyframes tw{0%,100%{opacity:.8}50%{opacity:.15}}`

export type Season = "winter" | "spring" | "summer" | "autumn"
export const monthOf = (at: Date) => Number(new Intl.DateTimeFormat("en", { timeZone: TIME_ZONE, month: "numeric" }).format(at))
export const seasonOf = (month: number): Season =>
  month === 12 || month < 3 ? "winter" : month < 6 ? "spring" : month < 9 ? "summer" : "autumn"

const FLOWERS: Record<Season, string[]> = {
  winter: ["#d64545", "#f4f0e8"], spring: ["#ef8fb0", "#f6d34f", "#ffffff"], summer: ["#e5484d", "#f0647c"], autumn: ["#b0569c", "#e08a2c"],
}

export function pot(x: number, y: number, season: Season, random: () => number): string {
  const leaves = [-3.4, 0, 3.4].map((dx) => circle(x + dx, y - 10 - random() * 2, 3.4, "leaf")).join("")
  const blooms = [-3.5, 0.5, 4].map((dx) =>
    `<circle cx="${n(x + dx)}" cy="${n(y - 11 - random() * 4)}" r="1.6" fill="${FLOWERS[season][Math.floor(random() * FLOWERS[season].length)]}"/>`).join("")
  return leaves + blooms + path(`M${n(x - 5)} ${n(y - 8)}h10l-1.5 8h-7z`, "pot")
}

/** The tree on the pavement follows the season. `y` is the ground. */
export function tree(x: number, y: number, height: number, season: Season, random: () => number): string {
  const top = y - height
  const trunk = line(`M${x} ${y}V${n(top + 24)}M${x} ${n(y - height * 0.45)}l-11 -20M${x} ${n(y - height * 0.55)}l11 -20M${x} ${n(top + 34)}l-7 -18M${x} ${n(top + 28)}l6 -20M${n(x - 11)} ${n(y - height * 0.45 - 20)}l-4 -13M${n(x + 11)} ${n(y - height * 0.55 - 20)}l4 -12`, "bark", 2.4)
  if (season === "winter") return trunk
  const colors = { spring: ["#f3b6cb", "#e99ab6", "#7fb069"], summer: ["#4f8a4c", "#5f9c57", "#437a43"], autumn: ["#d9822b", "#c45a2a", "#e0a93b"] }[season]
  const crown = Array.from({ length: 26 }, (_, index) => {
    const angle = random() * Math.PI * 2, reach = Math.sqrt(random())
    return `<circle cx="${n(x + Math.cos(angle) * reach * 15)}" cy="${n(top + height * 0.3 + Math.sin(angle) * reach * height * 0.3)}" r="${n(4.5 + random() * 3)}" fill="${colors[index % colors.length]}"/>`
  }).join("")
  return trunk + crown
}

export const BULBS: string[] = ["#ff5c5c", "#ffd45e", "#5ecb8b", "#6cb6ff"]
/** December only: lights along a railing. */
export function fairyLights(x0: number, x1: number, y: number): string {
  const step = 21, count = Math.round((x1 - x0) / step), width = (x1 - x0) / count
  let wire = `M${n(x0)} ${n(y)}`, bulbs = ""
  for (let index = 0; index < count; index++) {
    wire += `q${n(width / 2)} 9 ${n(width)} 0`
    bulbs += `<circle cx="${n(x0 + (index + 0.5) * width)}" cy="${n(y + 5.5)}" r="1.9" fill="${BULBS[index % 4]}" class="fl" style="animation-delay:-${(index % 4) * 0.9}s"/>`
  }
  return line(wire, "iron" satisfies Color, 0.8) + bulbs
}
export const LIGHTS_CSS = `.fl{animation:fl 3.600s ease-in-out infinite}@keyframes fl{0%,60%,100%{opacity:1}80%{opacity:.3}}`

/** Random, but the same picture for the same seed: a run without news must not change the files. */
export function seeded(text: string): () => number {
  let state = 2166136261
  for (const char of text) state = Math.imul(state ^ char.codePointAt(0)!, 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}
