import { readFileSync } from "node:fs"
import { join } from "node:path"

const fonts = join(import.meta.dirname, "..", "fonts")
const widths: Record<string, Record<string, number>> = JSON.parse(readFileSync(join(fonts, "widths.json"), "utf8"))
const faces = new Map([500, 700].map((weight) => {
  const file = readFileSync(join(fonts, `bricolage-${weight}.woff2`)).toString("base64")
  return [weight, `@font-face{font-family:B;font-display:swap;font-weight:${weight};src:url(data:font/woff2;base64,${file}) format("woff2")}`]
}))

/** One accent, and greys around it. */
const LIGHT = {
  ink: "#1f2328", muted: "#59636e", faint: "#d1d9e0", plate: "#f3f5f8", track: "#dde3ea", off: "#c3ccd6",
  mark: "#1f2328", accent: "#1f63e0", paper: "#ffffff",
}
const DARK: typeof LIGHT = {
  ink: "#f0f6fc", muted: "#9198a1", faint: "#30363d", plate: "#171e27", track: "#2c3642", off: "#3a4450",
  mark: "#f0f6fc", accent: "#5c9dff", paper: "#0d1117",
}
export type Color = keyof typeof LIGHT

export type Theme = "light" | "dark" | "auto"
export type Format = { width: number; phone: boolean }
export const DESKTOP: Format = { width: 846, phone: false }
export const PHONE: Format = { width: 350, phone: true }

const variables = (palette: typeof LIGHT) => `:root{${Object.entries(palette).map(([name, value]) => `--${name}:${value}`).join(";")}}`

function themeCss(theme: Theme): string {
  if (theme === "light") return variables(LIGHT)
  if (theme === "dark") return variables(DARK)
  return `${variables(LIGHT)}@media (prefers-color-scheme:dark){${variables(DARK)}}`
}

export const n = (value: number) => String(Math.round(value * 10) / 10)
export const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
export const fill = (color: Color) => `fill="var(--${color})"`

export function document(options: { width: number; height: number; theme: Theme; title: string; css?: string; body: string }): string {
  const { width, height, theme, title, css = "", body } = options
  // Small pictures often need one weight, and each one weighs 16 kB.
  const fonts = (body.includes(`class="b"`) ? faces.get(700) : "") + (/<text (?![^>]*class="b")/.test(body) ? faces.get(500)! : "")
  // Safari rounds the height of a picture to a whole pixel and shrinks the drawing to fit, so units of different heights
  // would not line up. Without an aspect ratio to keep it fills the width, and the stretch is less than a pixel.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}" preserveAspectRatio="none" role="img">
<title>${escape(title)}</title>
<style>${fonts}${themeCss(theme)}text{font-family:B,"Helvetica Neue",Helvetica,Arial,sans-serif;font-weight:500;text-rendering:geometricPrecision}.b{font-weight:700}${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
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

/** The same, across the page: for the sections made of many pictures. */
export function header(heading: string, sentence: string, { width, phone }: Format, theme: Theme): string {
  const head = paragraph(0, 4, phone ? width : 270, heading, { size: 26, bold: true }, 29)
  const body = paragraph(phone ? 0 : 290, phone ? head.bottom + 9 : 7, phone ? width : width - 290, sentence, { size: 14, color: "muted" }, 20)
  return document({ width, height: Math.max(head.bottom, body.bottom) + 10, theme, title: heading, body: head.svg + body.svg })
}

export const rect = (x: number, y: number, width: number, height: number, color: Color, radius = 0, more = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}"${radius ? ` rx="${radius}"` : ""} ${fill(color)}${more && ` ${more}`}/>`
export const line = (d: string, color: Color, width: number, more = "") =>
  `<path d="${d}" fill="none" stroke="var(--${color})" stroke-width="${n(width)}"${more && ` ${more}`}/>`

export const thousands = (value: number) => value.toLocaleString("en-US")
export const percent = (share: number) => `${Math.round(share * 100)}%`
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
