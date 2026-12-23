import { CELLAR, COMMITS_PER_POT, HIDDEN, LIGHT_DAYS, MAX_WINDOWS, NAMES, SHUTTER_DAYS } from "../config.ts"
import type { Data, Repo } from "./collect.ts"
import { cloud, fairyLights, LIGHTS_CSS, monthOf, moon, pot, seasonOf, seeded, SKY_CSS, stars, sun, tree, type Season } from "./sky.ts"
import {
  cat, CAT_CSS, circle, document, escape, fitted, line, n, paragraph, path, percent, rect, sum, text, thousands,
  type Format, type Theme,
} from "./svg.ts"

type State = "lit" | "dark" | "closed"
const daysSince = (date: string, now: string) => (Date.parse(now) - Date.parse(date)) / 86_400_000
const stateOf = (repo: Repo, now: string): State => {
  const days = daysSince(repo.last, now)
  return days <= LIGHT_DAYS ? "lit" : days <= SHUTTER_DAYS ? "dark" : "closed"
}
const nameOf = (repo: Repo) => NAMES[repo.name] ?? repo.name
const commits = (count: number) => `${thousands(count)} commit${count === 1 ? "" : "s"}`
const total = (data: Data) => sum([...data.own, ...data.org].map((repo) => repo.commits))

/** Everything I started myself, in the order it moved in. */
const tenants = (data: Data) => data.own
  .filter((repo) => !HIDDEN.has(repo.name) && repo.name !== CELLAR)
  .sort((a, b) => b.commits - a.commits).slice(0, MAX_WINDOWS)
  .sort((a, b) => a.first.localeCompare(b.first))

const SENTENCE = `My projects live in a casa di ringhiera, the old Milanese block of flats with shared balconies. Oldest tenants at the bottom. `
  + `A light is on where I committed in the last ${LIGHT_DAYS} days, shutters close after ${SHUTTER_DAYS} quiet ones, a flower pot is ${COMMITS_PER_POT} commits. `
  + `The languages are hanging out to dry.`

/** What you can see through a window when the light is on. */
const INSIDE = [
  // Somebody at a desk, with the screen on.
  (x: number, y: number) => rect(x - 13, y - 14, 26, 2.5, "inside") + rect(x + 1, y - 25, 10, 8, "inside") + rect(x + 5, y - 17, 2, 3, "inside")
    + circle(x - 6, y - 27, 4, "inside") + path(`M${n(x - 12)} ${n(y - 14)}c0 -12 11 -12 12 0z`, "inside"),
  // A lamp over a table.
  (x: number, y: number) => line(`M${n(x)} ${n(y - 58)}v18`, "inside", 1.2) + path(`M${n(x - 8)} ${n(y - 33)}l5 -8h6l5 8z`, "inside")
    + rect(x - 11, y - 14, 22, 2.5, "inside") + rect(x - 8, y - 12, 2, 12, "inside") + rect(x + 6, y - 12, 2, 12, "inside"),
  // Shelves.
  (x: number, y: number) => [22, 36, 50].map((up) => rect(x - 14, y - up, 28, 1.6, "inside")
    + [-11, -8, -5, 1, 4, 9].map((dx, index) => rect(x + dx, y - up - 6 - ((index * up) % 4), 2.2, 6 + ((index * up) % 4), "inside")).join("")).join(""),
  // Curtains and a plant.
  (x: number, y: number) => path(`M${n(x - 17)} ${n(y - 60)}h13c0 22 -4 40 -13 46z`, "inside", `opacity=".45"`) + path(`M${n(x + 17)} ${n(y - 60)}h-13c0 22 4 40 13 46z`, "inside", `opacity=".45"`)
    + path(`M${n(x - 4)} ${n(y - 14)}h8l-1.5 9h-5z`, "inside") + line(`M${n(x)} ${n(y - 14)}v-12M${n(x)} ${n(y - 17)}l-6 -8M${n(x)} ${n(y - 17)}l6 -8`, "inside", 1.8),
]

const PANE = { width: 34, height: 60 }

function casement(x: number, y: number, state: State, variant: number): string {
  const { width, height } = PANE
  const left = x - width / 2, top = y - height
  const leaf = (at: number, wide: number) => rect(at, top, wide, height, "shutter", 1)
    + line(Array.from({ length: 13 }, (_, index) => `M${n(at + 2.5)} ${n(top + 5 + index * 4.2)}h${n(wide - 5)}`).join(""), "louvre", 1.3)
  const frame = rect(left - 3, top - 3, width + 6, height + 3, "frame", 1)
  if (state === "closed") return frame + leaf(left, width / 2 - 0.4) + leaf(x + 0.4, width / 2 - 0.4)
  const open = leaf(left - 3 - 15, 15) + leaf(left + width + 3, 15)
  const glow = state === "lit" ? `<ellipse class="night" cx="${n(x)}" cy="${n(y - height / 2)}" rx="54" ry="50" fill="url(#glow)"/>` : ""
  const room = state === "lit"
    ? rect(left, top, width, height, "lamp") + INSIDE[variant % INSIDE.length](x, y)
    : rect(left, top, width, height, "glass") + path(`M${n(left)} ${n(top)}h11c0 26 -3 44 -11 52z`, "curtain") + path(`M${n(left + width)} ${n(top)}h-11c0 26 3 44 11 52z`, "curtain")
  const mullion = `<path d="M${n(x)} ${n(top)}v${height}M${n(left)} ${n(top + 17)}h${width}" stroke="var(--frame)" stroke-width="1.6"/>`
  return glow + frame + room + mullion + open
}

const FLOOR = 112
const RAIL = 25

function floor(x: number, y: number, column: number, repos: Repo[], variants: Map<string, number>, now: string, season: Season, lights: boolean, slots = repos.length): string {
  const width = column * slots, base = y + FLOOR - 7
  const windows = repos.map((repo, index) => {
    const middle = x + (index + 0.5) * column
    return fitted(middle, y + 17, column - 10, nameOf(repo), { size: 13.5, bold: true, color: "onwall", anchor: "middle" })
      + text(middle, y + 31, commits(repo.commits), { size: 11.5, color: "onwall", anchor: "middle" })
      + casement(middle, base, stateOf(repo, now), variants.get(repo.name) ?? 0)
  }).join("")
  const bars = `M${n(x)} ${n(base - RAIL)}h${n(width)}M${n(x)} ${n(base - 4)}h${n(width)}`
    + Array.from({ length: Math.floor(width / 6) }, (_, index) => `M${n(x + 3 + index * 6)} ${n(base - RAIL)}v${RAIL}`).join("")
  const pots = repos.map((repo, index) => {
    const random = seeded(repo.name), middle = x + (index + 0.5) * column
    const spots = [-0.4, 0.4, -0.28, 0.28].map((share) => middle + share * column)
    return spots.slice(0, Math.min(4, Math.floor(repo.commits / COMMITS_PER_POT))).map((at) => pot(at, base - RAIL + 6, season, random)).join("")
  }).join("")
  return rect(x, y, width, FLOOR, "wall")
    + `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="9" fill="#000" opacity=".12"/>` + windows
    + `<path d="${bars}" fill="none" stroke="var(--iron)" stroke-width="1.2"/>` + pots
    + (lights ? fairyLights(x, x + width, base - RAIL + 1) : "")
    + rect(x - 5, base, width + 10, 7, "slab", 1)
}

function roof(x: number, y: number, width: number, smoking: boolean): string {
  const edge = 9, height = 26
  const tiles = Array.from({ length: Math.floor((width + 2 * edge) / 11) }, (_, index) => `M${n(x - edge + 5 + index * 11)} ${n(y - 4)}v-${height - 6}`).join("")
  const chimney = x + width * 0.72
  const smoke = [0, 1, 2].map((puff) => `<circle class="smoke" style="animation-delay:-${puff * 2.2}s" cx="${n(chimney + 9)}" cy="${n(y - height - 32)}" r="5" fill="var(--muted)"/>`).join("")
  const aerial = x + width * 0.3
  return (smoking ? smoke : "")
    + rect(chimney, y - height - 20, 18, 26, "wall") + rect(chimney - 3, y - height - 24, 24, 5, "tile", 1)
    + line(`M${n(aerial)} ${n(y - height)}v-34M${n(aerial - 15)} ${n(y - height - 30)}h30M${n(aerial - 11)} ${n(y - height - 36)}v12M${n(aerial - 4)} ${n(y - height - 35)}v10M${n(aerial + 4)} ${n(y - height - 34)}v8M${n(aerial + 11)} ${n(y - height - 33)}v6`, "muted", 1.5)
    + path(`M${n(x - edge)} ${n(y)}l14 -${height}h${n(width + 2 * edge - 28)}l14 ${height}z`, "roof")
    + `<path d="${tiles}" stroke="var(--tile)" stroke-width="1.4" clip-path="url(#roof)"/>`
    + `<clipPath id="roof"><path d="M${n(x - edge)} ${n(y)}l14 -${height}h${n(width + 2 * edge - 28)}l14 ${height}z"/></clipPath>`
    + rect(x - edge - 2, y - 4, width + 2 * edge + 4, 5, "tile", 1)
    + cat(x + width * 0.52, y - height, 0.95)
}

const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: "#3d7be0", JavaScript: "#f0c419", CSS: "#8a63d2", HTML: "#e5633a", QML: "#45b36b", Python: "#3f86b5", "C#": "#2f8f46",
  Rust: "#b7653a", Shell: "#7fb347", Go: "#28a9c9", Swift: "#f0644a", Kotlin: "#a46be8", Svelte: "#ff5a2b", Astro: "#d9569f",
}
const GARMENTS = [
  "M-13 0l-9 8l6 8l5 -4v26h22v-26l5 4l6 -8l-9 -8h-6c-2 6 -12 6 -14 0z", // T-shirt
  "M-11 0h22l3 40h-11l-3 -26l-3 26h-11z", // Trousers
  "M-15 0h30v32h-30z", // Towel
  "M-5 0h10l1 12c5 9 11 24 11 24h-34c0 0 6 -15 11 -24z", // Dress
  "M-8 0h7v19l-1 6l-9 5c-6 1 -7 -6 -2 -8l5 -4zM3 0h7v19l-1 6l-9 5c-3 .500 -4 -2 -3 -4l6 -8z", // Socks
  "M-13 0h26v13h-9l-4 5l-4 -5h-9z", // Underpants
]

const washing = (data: Data) => {
  const all = sum(Object.values(data.languages))
  return Object.entries(data.languages).sort(([, a], [, b]) => b - a)
    .map(([language, count]) => ({ language, share: count / all })).filter(({ share }) => share >= 0.02).slice(0, 6)
}

/** The languages, hung out to dry on the terrace. */
function clothesline(x: number, y: number, width: number, data: Data): string {
  const items = washing(data), step = (width - 24) / items.length, base = y + FLOOR - 7
  const rope = (at: number) => y + 14 + Math.sin((at / width) * Math.PI) * 7
  const poles = [6, width - 6].map((at) => rect(x + at - 1.5, y + 4, 3, FLOOR - 11, "muted", 1) + line(`M${n(x + at - 6)} ${n(y + 14)}h12`, "muted", 2)).join("")
  const garments = items.map(({ language, share }, index) => {
    const at = 12 + (index + 0.5) * step, top = rope(at)
    return `<g transform="translate(${n(x + at)} ${n(top)})"><g class="wash" style="animation-delay:-${n(index * 0.7)}s"><path d="${GARMENTS[index]}" fill="${LANGUAGE_COLORS[language] ?? "#8b949e"}"/>`
      + `${rect(-7, -3, 2.2, 6, "muted", 1)}${rect(5, -3, 2.2, 6, "muted", 1)}</g></g>`
      + fitted(x + at, y + 72, step - 3, language, { size: 12, bold: true, anchor: "middle" })
      + text(x + at, y + 86, percent(share), { size: 11.5, color: "muted", anchor: "middle" })
  }).join("")
  const parapet = rect(x, base - 8, width, 8, "shade")
  return line(`M${n(x + 6)} ${n(y + 14)}Q${n(x + width / 2)} ${n(y + 28)} ${n(x + width - 6)} ${n(y + 14)}`, "muted", 1.1)
    + poles + garments + parapet + rect(x - 5, base, width + 5, 7, "slab", 1)
}

/** PoliNetwork has the shop on the ground floor: a box on the shelf for every repository. */
function shop(x: number, y: number, width: number, height: number, columns: number, data: Data): string {
  const goods = [...data.org].sort((a, b) => b.commits - a.commits).slice(0, 8)
  const rows = Math.ceil(goods.length / columns)
  const stripe = 13, awning = y + 30, stripes = Math.floor(width / stripe), wide = width / stripes
  const cloth = Array.from({ length: stripes }, (_, index) =>
    path(`M${n(x + index * wide)} ${n(awning)}h${n(wide)}v15a${n(wide / 2)} 6 0 0 1 -${n(wide)} 0z`, index % 2 ? "marble" : "blue")).join("")
  const top = awning + 15, inside = y + height - top - 9
  const lit = goods.some((repo) => stateOf(repo, data.at) === "lit")
  const cell = (width - 20) / columns, shelf = (inside - 8) / rows
  const boxes = goods.map((repo, index) => {
    const left = x + 10 + (index % columns) * cell, bottom = top + 8 + (Math.floor(index / columns) + 1) * shelf - 3
    const on = stateOf(repo, data.at) === "lit", tall = shelf - 9
    return rect(left + 3, bottom - tall, cell - 6, tall, on ? "accent" : "frame", 3)
      + fitted(left + cell / 2, bottom - tall / 2 - 0.5, cell - 14, repo.name, { size: 11.5, bold: true, color: "onaccent", anchor: "middle" })
      + text(left + cell / 2, bottom - tall / 2 + 9.5, String(repo.commits), { size: 10, color: "onaccent", anchor: "middle" })
      + (index % columns === 0 ? rect(x + 8, bottom, width - 16, 3, "wood") : "")
  }).join("")
  return rect(x, y + 5, width, height - 5, "wood", 2)
    + rect(x + 4, y + 8, width - 8, 21, "blue", 2) + text(x + width / 2, y + 23.5, "PoliNetwork", { size: 14.5, bold: true, color: "marble", anchor: "middle" })
    + rect(x + 6, top, width - 12, inside, lit ? "lamp" : "glass") + boxes + cloth
}

function door(x: number, y: number, width: number, height: number, number: number): string {
  const ground = y + height, half = width / 2, spring = y + 14 + half
  const arch = (inset: number) => `M${n(x + inset)} ${n(ground)}V${n(spring)}a${n(half - inset)} ${n(half - inset)} 0 0 1 ${n(width - 2 * inset)} 0V${n(ground)}z`
  const panels = [x + 10, x + half + 3].map((at) =>
    [spring + 6, spring + 6 + (ground - spring - 10) / 2].map((top) => rect(at, top, half - 13, (ground - spring - 10) / 2 - 5, "inside", 1, `opacity=".5"`)).join("")).join("")
  return path(arch(0), "slab") + path(arch(6), "wood")
    + `<path d="M${n(x + 6)} ${n(spring)}a${n(half - 6)} ${n(half - 6)} 0 0 1 ${n(width - 12)} 0z" fill="var(--lamp)"/>`
    + line(`M${n(x + half)} ${n(spring)}v-${n(half - 7)}M${n(x + half)} ${n(spring)}l-${n(half * 0.58)} -${n(half * 0.58)}M${n(x + half)} ${n(spring)}l${n(half * 0.58)} -${n(half * 0.58)}`, "wood", 2)
    + panels + line(`M${n(x + half)} ${n(spring)}V${n(ground)}`, "slab", 1.2)
    + circle(x + half - 5, spring + (ground - spring) / 2, 1.8, "accent") + circle(x + half + 5, spring + (ground - spring) / 2, 1.8, "accent")
    // The house number is the number of windows.
    + rect(x + width + 7, y + 22, 27, 20, "blue", 3) + text(x + width + 20.5, y + 36.5, String(number), { size: 13, bold: true, color: "marble", anchor: "middle" })
    + rect(x + width + 12, y + 52, 17, 34, "slab", 2)
    + [0, 1, 2, 3].map((row) => circle(x + width + 17, y + 58.5 + row * 7, 1.8, "accent") + rect(x + width + 21, y + 57.5 + row * 7, 5, 2, "stone")).join("")
}

/** Milan puts a marble plaque where something happened. */
function plaque(x: number, y: number, width: number, data: Data): string {
  const since = new Date([...data.own, ...data.org].map((repo) => repo.first).sort()[0]).getFullYear()
  const middle = x + width / 2
  return rect(x, y, width, 62, "marble", 2) + `<rect x="${n(x + 3.5)}" y="${n(y + 3.5)}" width="${n(width - 7)}" height="55" fill="none" stroke="#a79c89" stroke-width=".8"/>`
    + [[5.5, 5.5], [width - 5.5, 5.5], [5.5, 56.5], [width - 5.5, 56.5]].map(([dx, dy]) => circle(x + dx, y + dy, 1.5, "slab")).join("")
    + `<g>${text(middle, y + 18, "In this house", { size: 11, color: "onaccent", anchor: "middle" })}${text(middle, y + 36, commits(total(data)), { size: 17, bold: true, color: "onaccent", anchor: "middle" })}`
    + `${text(middle, y + 51, `have been made since ${since}`, { size: 11, color: "onaccent", anchor: "middle" })}</g>`
}

const bicycle = (x: number, y: number) => circle(x, y - 14, 13, "stone", `fill-opacity="0" stroke="var(--iron)" stroke-width="2"`) + circle(x + 44, y - 14, 13, "stone", `fill-opacity="0" stroke="var(--iron)" stroke-width="2"`)
  + line(`M${n(x)} ${n(y - 14)}l12 -19h22l10 19M${n(x + 12)} ${n(y - 33)}l8 19h-20M${n(x + 20)} ${n(y - 14)}l14 -19M${n(x + 33)} ${n(y - 38)}l1 5M${n(x + 29)} ${n(y - 40)}h9`, "accent", 2.4)
  + line(`M${n(x + 7)} ${n(y - 38)}h9M${n(x + 12)} ${n(y - 38)}v5`, "iron", 2.6)

const streetlamp = (x: number, y: number, height: number) =>
  `<ellipse class="night" cx="${n(x)}" cy="${n(y - height + 6)}" rx="26" ry="34" fill="url(#glow)"/>`
  + line(`M${n(x)} ${n(y)}v-${n(height - 14)}`, "iron", 3) + `<path class="night" d="M${n(x)} ${n(y)}v-${n(height - 14)}" stroke="#4a525d" stroke-width="3"/>`
  + rect(x - 5, y - 8, 10, 8, "steel", 1) + path(`M${n(x - 7)} ${n(y - height + 14)}l-3 -14h20l-3 14z`, "lamp") + path(`M${n(x - 12)} ${n(y - height)}l12 -8l12 8z`, "steel")

/** The homelab, under the pavement. */
function cellar(x: number, y: number, width: number, height: number, repo: Repo | undefined, phone: boolean): string {
  const vaults = phone ? 2 : 3, bay = width / vaults, ground = y + height - 8
  const arches = Array.from({ length: vaults }, (_, index) => {
    const left = x + index * bay + 6, wide = bay - 12
    return path(`M${n(left)} ${n(ground)}V${n(y + 38)}q${n(wide / 2)} -52 ${n(wide)} 0V${n(ground)}z`, "cellar")
      + line([0, 1, 2, 3].map((row) => `M${n(left + 12 + ((row * 37) % 60))} ${n(y + 46 + row * 15)}h13`).join(""), "brick", 5)
  }).join("")
  // The rack: one row of lights per machine, green while they blink.
  const rackX = x + bay * 1.5 - 44, rackY = ground - 86
  const units = Array.from({ length: 6 }, (_, unit) => {
    const top = rackY + 6 + unit * 13
    const leds = Array.from({ length: 7 }, (_, led) => `<circle class="led" style="animation-delay:-${n(((unit * 5 + led * 3) % 11) * 0.31)}s" cx="${n(rackX + 34 + led * 6.5)}" cy="${n(top + 5.5)}" r="1.7" fill="${(unit + led) % 5 === 0 ? "#ffc93c" : "#3ddc84"}"/>`).join("")
    return `<rect x="${n(rackX + 5)}" y="${n(top)}" width="78" height="11" rx="1.5" fill="#222a34"/>` + line(`M${n(rackX + 10)} ${n(top + 5.5)}h16`, "muted", 1.6) + leds
  }).join("")
  const rack = `<rect x="${n(rackX)}" y="${n(rackY)}" width="88" height="86" rx="3" fill="#0f1318" stroke="#48515d" stroke-width="1.5"/>${units}`
  const cable = `M${n(rackX + 88)} ${n(rackY + 24)}h14V${n(y - 2)}`
  const labelX = x + (phone ? 16 : bay * 0.5), anchor = phone ? "start" as const : "middle" as const
  const label = text(labelX, y + 48, "homelab", { size: 15, bold: true, anchor })
    + text(labelX, y + 64, repo ? commits(repo.commits) : "always on", { size: 11.5, color: "muted", anchor })
  const bottles = (left: number) => [0, 1].map((row) => rect(left, ground - 15 - row * 17, 60, 2.5, "wood")
    + Array.from({ length: 5 }, (_, index) => circle(left + 7 + index * 11.5, ground - 21 - row * 17, 4.5, "shutter") + circle(left + 7 + index * 11.5, ground - 21 - row * 17, 1.6, "wood")).join("")).join("")
    + rect(left - 1, ground - 42, 2.5, 42, "wood") + rect(left + 59, ground - 42, 2.5, 42, "wood")
  const store = phone ? bottles(x + 20) : bottles(x + bay * 0.5 - 30)
    + boxes(x + bay * 2.5 - 58, ground)
  return rect(0, y, x * 2 + width, height, "earth") + rect(x - 8, y, width + 16, height, "slab") + arches + label + store
    + line(cable, "accent", 2.2) + `<path d="${cable}" class="pulse" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` + rack
}

/** Archived boxes and a washing machine, because it is still a cellar. */
const boxes = (x: number, ground: number) => rect(x, ground - 26, 34, 26, "wood", 1) + rect(x + 6, ground - 46, 26, 20, "pot", 1)
  + line(`M${n(x + 11)} ${n(ground - 18)}h12M${n(x + 14)} ${n(ground - 38)}h10`, "frame", 2)
  + rect(x + 66, ground - 48, 44, 48, "frame", 3) + circle(x + 88, ground - 21, 14, "steel") + circle(x + 88, ground - 21, 10.5, "glass")
  + path(`M${n(x + 78.5)} ${n(ground - 20)}q5 -5 9.5 0t9.5 0a9.5 9.5 0 0 1 -19 0z`, "blue") + circle(x + 74, ground - 42, 2, "steel") + rect(x + 90, ground - 43.5, 14, 3, "steel", 1)

const CSS = `.wash{animation:wash 5s ease-in-out infinite}@keyframes wash{0%,100%{transform:rotate(-2.500deg)}50%{transform:rotate(3deg)}}`
  + `.led{animation:led 2.300s steps(1) infinite}@keyframes led{0%,64%{opacity:1}65%,82%{opacity:.2}83%,100%{opacity:1}}`
  + `.smoke{opacity:0;transform-box:fill-box;transform-origin:center;animation:smoke 6.600s linear infinite}@keyframes smoke{0%{opacity:0;transform:none}15%{opacity:.35}100%{opacity:0;transform:translate(26px,-38px) scale(2.6)}}`
  + `.pulse{stroke-dasharray:7 130;animation:pulse 2.800s linear infinite}@keyframes pulse{from{stroke-dashoffset:137}to{stroke-dashoffset:0}}`

export function drawHouse(data: Data, { width, phone }: Format, theme: Theme): string {
  const now = new Date(data.at), month = monthOf(now), season = seasonOf(month), december = month === 12
  const repos = tenants(data), columns = phone ? 3 : 6
  const x = phone ? 12 : 46, inner = width - 2 * x, column = inner / columns
  const loose = repos.length % columns // Windows on the last floor, which leaves the rest of it to the terrace.
  const shared = loose > 0 && columns - loose >= (phone ? columns : 3)
  const fullFloors = Math.floor(repos.length / columns) + (loose > 0 && !shared ? 1 : 0)
  const upper = shared ? repos.slice(-loose) : []

  // Two lit windows next to each other never show the same room.
  const variants = new Map(repos.filter((repo) => stateOf(repo, data.at) === "lit").map((repo, index) => [repo.name, index]))

  const head = text(phone ? 0 : 2, phone ? 36 : 52, "Casa Viganò", { size: phone ? 42 : 60, bold: true })
  const textWidth = phone ? width : 392
  const about = paragraph(phone ? 0 : 4, phone ? 52 : 76, textWidth, SENTENCE, { size: 14, color: "muted" }, 20)
  const top = Math.max(about.bottom + (phone ? 26 : 12), phone ? 0 : 196)

  const terraceWidth = shared ? inner - upper.length * column : inner
  const upperX = x + terraceWidth
  const facade = top + FLOOR
  const smoking = [...data.own, ...data.org].some((repo) => daysSince(repo.last, data.at) < 1)

  let body = `<defs><radialGradient id="glow"><stop offset="0" stop-color="#ffd45e" stop-opacity=".42"/><stop offset="1" stop-color="#ffd45e" stop-opacity="0"/></radialGradient><radialGradient id="moon"><stop offset=".3" stop-color="#ffe9a8" stop-opacity=".22"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient></defs>`
  const random = seeded("sky")
  body += phone ? stars([[250, 0, 100, 44], [0, about.bottom + 4, width, 60]], random) : stars([[430, 0, 416, 140], [0, top + 40, 40, 300], [806, 130, 40, 380]], random)
  body += phone ? moon(322, 28, 11, now) + sun(322, 28, 12) : moon(766, 68, 25, now) + sun(766, 68, 25) + cloud(520, 74, 1.050) + cloud(690, 112, 0.7)
  body += head + about.svg
  // The top floor and the terrace next to it, then the full floors down to the shop.
  body += clothesline(x, top, terraceWidth, data)
  if (shared) body += roof(upperX, top, inner - terraceWidth, smoking) + floor(upperX, top, column, upper, variants, data.at, season, december)
  for (let level = 0; level < fullFloors; level++) {
    const start = (fullFloors - 1 - level) * columns
    const row = repos.slice(start, start + columns)
    // The newest floor can end with an empty wall, waiting for the next project.
    body += floor(x, facade + level * FLOOR, column, row, variants, data.at, season, december, columns)
  }

  const y = facade + fullFloors * FLOOR, height = phone ? 208 : 136, street = y + height
  const courses = Array.from({ length: Math.floor(height / 17) }, (_, row) => `M${n(x)} ${n(y + (row + 1) * 17)}h${n(inner)}`).join("")
  body += rect(x, y, inner, height, "stone") + `<path d="${courses}" stroke="var(--joint)" stroke-width="1.2"/>` + `<rect x="${n(x)}" y="${n(y)}" width="${n(inner)}" height="8" fill="#000" opacity=".12"/>`
  if (phone) body += door(x + 6, y + 60, 62, height - 60, repos.length) + shop(x + 112, y + 12, inner - 120, height - 12, 2, data) + cat(x + 93, street, 0.95)
  else {
    body += shop(x + 14, y + 6, 372, height - 6, 4, data) + door(x + 410, y + 12, 84, height - 12, repos.length)
      + plaque(x + 558, y + 16, 180, data) + bicycle(x + 640, street)
    body += tree(20, street, 168, season, seeded("tree")) + streetlamp(width - 26, street, 150)
  }
  const under = phone ? 124 : 122
  body += cellar(x, street + 6, inner, under, data.own.find((repo) => repo.name === CELLAR), phone)
  body += rect(0, street, width, 7, "slab", 1)
  return document({
    width, height: street + 6 + under, theme, title: "Casa Viganò",
    css: CSS + CAT_CSS + SKY_CSS + (december ? LIGHTS_CSS : ""), body,
  })
}

export function describeHouse(data: Data): string {
  const repos = tenants(data)
  const list = (state: State) => repos.filter((repo) => stateOf(repo, data.at) === state).map((repo) => `${nameOf(repo)} (${repo.commits})`).join(", ") || "none"
  return escape(`Casa Viganò, a Milanese block of flats with a window for each of my ${repos.length} public projects and ${thousands(total(data))} commits in total. `
    + `Lights on, worked on this week: ${list("lit")}. Lights off: ${list("dark")}. Shutters closed: ${list("closed")}. `
    + `PoliNetwork has the shop on the ground floor: ${[...data.org].sort((a, b) => b.commits - a.commits).slice(0, 8).map((repo) => `${repo.name} (${repo.commits})`).join(", ")}. The homelab is in the cellar. `
    + `On the washing line: ${washing(data).map(({ language, share }) => `${language} ${percent(share)}`).join(", ")}.`)
}
