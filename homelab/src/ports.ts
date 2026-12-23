import { document, fitted, rect, text, type Theme } from "./svg.ts"

/** A network port with the cable in. Four in a row on a page, two on a phone. */
export function drawPort(label: string, address: string, index: number, phone: boolean, theme: Theme): string {
  const width = phone ? 142 : 204, height = phone ? 44 : 58, size = phone ? 26 : 32
  const x = phone ? 10 : 13, y = (height - size) / 2, u = size / 16
  // The socket, with the notch for the clip on top and its eight contacts.
  const socket = `<path d="M${x} ${y + 4 * u}h${3 * u}v${-2 * u}h${2 * u}v${-2 * u}h${6 * u}v${2 * u}h${2 * u}v${2 * u}h${3 * u}v${12 * u}h${-16 * u}z" fill="var(--paper)" stroke="var(--off)" stroke-width="1.5" stroke-linejoin="round"/>`
    + `<path d="${Array.from({ length: 6 }, (_, pin) => `M${x + (3 + pin * 2) * u} ${y + 13.5 * u}v${-3.5 * u}`).join("")}" stroke="var(--accent)" stroke-width="${u * 0.9}"/>`
  const left = x + size + (phone ? 10 : 13)
  const light = `<circle cx="${width - 12}" cy="12" r="2.6" fill="var(--accent)" class="link" style="animation-delay:-${index * 0.7}s"/>`
  return document({
    width, height: height + 4, theme, title: label,
    css: `.link{animation:link 2.8s steps(1) infinite}@keyframes link{0%,50%,62%,74%,100%{opacity:1}51%,61%,63%,73%{opacity:.25}}`,
    body: rect(0.5, 0.5, width - 1, height - 1, "plate", 6) + `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="5.5" fill="none" stroke="var(--faint)"/>`
      + socket + light + text(left, height / 2 + (phone ? 5 : -2), label, { size: phone ? 15 : 16, bold: true })
      + (phone ? "" : fitted(left, height / 2 + 15, width - left - 10, address, { size: 11.5, color: "muted" })),
  })
}
