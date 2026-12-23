import { DRIVES, NAMES, RECENT_DAYS } from "../config.ts"
import type { Data } from "./collect.ts"
import { commitsOnDisk } from "./disk.ts"
import { document, escape, n, paragraph, rect, text, thousands, type Theme } from "./svg.ts"

type Drive = { repo: string; name: string; about: string; tag: string; busy: boolean }

export function drivesOf(data: Data): Drive[] {
  return DRIVES.flatMap(({ repo, about, tag }) => {
    const project = data.own.find(({ name }) => name === repo)
    // Renamed, deleted or made private: the drive comes out by itself.
    if (!project) return []
    const busy = Date.parse(data.at) - Date.parse(project.commits.at(-1)!) < RECENT_DAYS * 86_400_000
    return [{ repo, name: NAMES[repo] ?? repo, about, tag: tag ?? `${thousands(commitsOnDisk(data, NAMES[repo] ?? repo))} commits`, busy }]
  })
}

export const DRIVES_HEADING = "Pick a drive"
export const DRIVES_SENTENCE = `The projects I would open first, and they do open. A blue light means I worked on it in the last ${RECENT_DAYS} days. The ones with an event on the label were built at hackathons.`

/** A hot-swap drive, seen from the front. Two fit side by side on a page, one on a phone. */
export function drawDrive({ name, about, tag, busy }: Drive, phone: boolean, theme: Theme): string {
  const width = phone ? 325 : 415, x = 54
  const lines = paragraph(x + 8, 41, width - x - 26, about, { size: 13, color: "muted" }, 18)
  // The same height for all, unless a description really needs a third line.
  const height = Math.max(104, Math.round(lines.bottom + 31))
  const slots = Array.from({ length: 7 }, (_, index) => `M15 ${26 + index * 8.6}h16`).join("")
  const label = { size: 12, bold: true }
  const body = rect(0.5, 0.5, width - 1, height - 1, "plate", 6)
    // The handle, with its vents and its light.
    + `<path d="M46.5 0V${height}" stroke="var(--faint)"/><path d="${slots}" stroke="var(--off)" stroke-width="3.2" stroke-linecap="round"/>`
    + `<circle cx="23" cy="13" r="3.4" fill="var(--${busy ? "accent" : "off"})"${busy ? ` class="led"` : ""}/>`
    + text(x + 8, 30, name, { size: 19, bold: true })
    + lines.svg
    + text(x + 8, height - 12, tag, { ...label, color: busy ? "accent" : "muted" })
    + `<path d="M${n(width - 25)} 27l8 -8m-6.5 0h6.5v6.5" fill="none" stroke="var(--muted)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`
  return document({ width, height: height + 4, theme, title: name, body, css: `.led{animation:led 2.6s steps(1) infinite}@keyframes led{0%,60%,76%,100%{opacity:1}61%,75%{opacity:.3}}` })
}
export const describeDrive = ({ name, about, tag, busy }: Drive) => escape(`${name}. ${about} ${tag}${busy ? ", worked on this week" : ""}.`)
