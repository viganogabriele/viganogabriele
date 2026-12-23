import { readFileSync } from "node:fs"
import { join } from "node:path"

const fonts = join(import.meta.dirname, "..", "fonts")
const widths: Record<string, Record<string, number>> = JSON.parse(readFileSync(join(fonts, "widths.json"), "utf8"))
const fontFace = [500, 700].map((weight) => {
  const file = readFileSync(join(fonts, `bricolage-${weight}.woff2`)).toString("base64")
  return `@font-face{font-family:B;font-weight:${weight};src:url(data:font/woff2;base64,${file}) format("woff2")}`
}).join("")

/** The light theme is the house by day, the dark theme is the same house at night. */
const DAY = {
  ink: "#1f2328", muted: "#59636e", faint: "#d8dee4", soft: "#f3f1ec",
  wall: "#f2c55c", shade: "#dfab3d", onwall: "#33240a", stone: "#ddd5c6", joint: "#c6bca9", slab: "#a79c89", iron: "#3d434b",
  frame: "#fbf6e9", glass: "#8fb3c7", curtain: "#dbe7ec", lamp: "#fff0ad", inside: "#8a5a1c", shutter: "#3e7257", louvre: "#2f5a44",
  roof: "#b9583d", tile: "#9c4530", wood: "#7a4a2b", earth: "#e6dfd2", cellar: "#f6f1e6", brick: "#e4d8c3", steel: "#2b3138",
  leaf: "#4f8a4c", bark: "#7b5b43", pot: "#c0603d", accent: "#e8a800", onaccent: "#33240a", cat: "#c96f28", blue: "#1d5fa8", marble: "#fbfaf7",
}
const NIGHT: typeof DAY = {
  ink: "#f0f6fc", muted: "#9198a1", faint: "#30363d", soft: "#161b22",
  wall: "#54401f", shade: "#3f3018", onwall: "#f6e7c4", stone: "#3a3833", joint: "#2c2a27", slab: "#6f675a", iron: "#0c0f13",
  frame: "#8d8370", glass: "#141c27", curtain: "#273443", lamp: "#ffd45e", inside: "#7a4b10", shutter: "#234636", louvre: "#173127",
  roof: "#6b3226", tile: "#54261d", wood: "#4d2f1c", earth: "#1a1815", cellar: "#26221c", brick: "#322c24", steel: "#0f1318",
  leaf: "#2f5a35", bark: "#4a382b", pot: "#8a4329", accent: "#ffc93c", onaccent: "#2a1d05", cat: "#c8722f", blue: "#17497f", marble: "#cfcabf",
}
export type Color = keyof typeof DAY

export type Theme = "light" | "dark" | "auto"
export type Format = { width: number; phone: boolean }
export const DESKTOP: Format = { width: 846, phone: false }
export const PHONE: Format = { width: 350, phone: true }

const variables = (palette: typeof DAY, night: boolean) =>
  `:root{${Object.entries(palette).map(([name, value]) => `--${name}:${value}`).join(";")}}.${night ? "day" : "night"}{display:none}`

function themeCss(theme: Theme): string {
  if (theme === "light") return variables(DAY, false)
  if (theme === "dark") return variables(NIGHT, true)
  return `@media not all and (prefers-color-scheme:dark){${variables(DAY, false)}}@media (prefers-color-scheme:dark){${variables(NIGHT, true)}}`
}

export const n = (value: number) => String(Math.round(value * 10) / 10)
export const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
export const fill = (color: Color) => `fill="var(--${color})"`

export function document(options: { width: number; height: number; theme: Theme; title: string; css?: string; body: string }): string {
  const { width, height, theme, title, css = "", body } = options
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}" role="img">
<title>${escape(title)}</title>
<style>${fontFace}${themeCss(theme)}text{font-family:B,"Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:500;text-rendering:geometricPrecision}.b{font-weight:700}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
${body}
</svg>
`
}

export type TextStyle = { size: number; bold?: boolean; color?: Color; anchor?: "start" | "middle" | "end" }

export const measure = (text: string, { size, bold }: TextStyle) =>
  [...text].reduce((sum, char) => sum + (widths[bold ? 700 : 500][char] ?? 0.6), 0) * size

export function text(x: number, y: number, content: string, { size, bold, color = "ink", anchor = "start" }: TextStyle): string {
  return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" ${fill(color)}${bold ? ` class="b"` : ""}`
    + `${anchor === "start" ? "" : ` text-anchor="${anchor}"`}${size >= 24 ? ` letter-spacing="-.02em"` : ""}>${escape(content)}</text>`
}

/** The same text, smaller if that is what it takes to fit. */
export const fitted = (x: number, y: number, width: number, content: string, style: TextStyle) =>
  text(x, y, content, { ...style, size: Math.min(style.size, (style.size * width) / measure(content, style)) })

export type Block = { svg: string; bottom: number }

export function paragraph(x: number, top: number, width: number, content: string, style: TextStyle, leading: number): Block {
  const lines: string[] = []
  for (const word of content.split(" ")) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word
    // Some slack, for browsers that round widths or fall back to another font.
    if (lines.length > 0 && measure(longer, style) <= width * 0.97) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  const first = top + style.size * 0.8
  return {
    svg: lines.map((line, index) => text(x, first + index * leading, line, style)).join(""),
    bottom: first + (lines.length - 1) * leading + style.size * 0.25,
  }
}

/** The heading and the sentence that open a section. */
export function intro(x: number, top: number, width: number, heading: string, sentence: string): Block {
  const head = paragraph(x, top, width, heading, { size: 26, bold: true }, 29)
  const body = paragraph(x, head.bottom + 9, width, sentence, { size: 14, color: "muted" }, 20)
  return { svg: head.svg + body.svg, bottom: body.bottom }
}

export const rect = (x: number, y: number, width: number, height: number, color: Color, radius = 0, more = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"${radius ? ` rx="${radius}"` : ""} ${fill(color)}${more && ` ${more}`}/>`
export const path = (d: string, color: Color, more = "") => `<path d="${d}" ${fill(color)}${more && ` ${more}`}/>`
export const line = (d: string, color: Color, width: number, more = "") =>
  `<path d="${d}" fill="none" stroke="var(--${color})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more && ` ${more}`}/>`
export const circle = (x: number, y: number, r: number, color: Color, more = "") =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${fill(color)}${more && ` ${more}`}/>`

/** The cat of the house. It sits facing left on the point (x, y). */
export const cat = (x: number, y: number, scale = 1) => `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})">`
  + line("M8 -2c7 1 10 -4 7 -9", "cat", 2.6, `class="tail"`)
  + path("M-6 0c-1 -8 1 -11 3 -13c-3 -1 -5 -4 -4 -7l-.6 -4.600l3.4 2.300h3.400l3.4 -2.300l0 5c0 3 -1 5 -2 6c6 2 9 8 9 13.600z", "cat")
  + `<circle cx="-4" cy="-18" r="1" fill="#1b1206"/><circle cx="-.2" cy="-18" r="1" fill="#1b1206"/></g>`
export const CAT_CSS = `.tail{transform-origin:8px -2px;animation:tail 5s ease-in-out infinite}@keyframes tail{0%,70%,100%{transform:rotate(0)}80%{transform:rotate(14deg)}90%{transform:rotate(-8deg)}}`

export const thousands = (value: number) => value.toLocaleString("en-US")
export const percent = (share: number) => `${Math.round(share * 100)}%`
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
