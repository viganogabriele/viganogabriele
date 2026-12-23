import { DISK_DAYS, MAX_TRACKS, NAMES, RECENT_DAYS, TIME_ZONE } from "../config.ts"
import type { Data } from "./collect.ts"
import { document, escape, line, measure, n, paragraph, percent, sum, text, thousands, type Format, type Theme } from "./svg.ts"

type Track = { name: string; first: string; count: number; days: Map<number, number> }

const DAY = 86_400_000
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, dateStyle: "short" })
/** Days in Milan, so that "today" ends at midnight there. */
const dayOf = (date: string | Date) => Date.parse(calendar.format(new Date(date))) / DAY

function tracksOf(data: Data, limit: number): Track[] {
  const today = dayOf(data.at)
  const projects = [
    ...data.own.map(({ name, commits }) => ({ name: NAMES[name] ?? name, commits })),
    { name: "PoliNetwork", commits: data.org.flatMap(({ commits }) => commits).sort() },
  ]
  return projects.flatMap(({ name, commits }) => {
    const days = new Map<number, number>()
    for (const commit of commits) {
      const ago = today - dayOf(commit)
      if (ago >= 0 && ago < DISK_DAYS) days.set(ago, (days.get(ago) ?? 0) + 1)
    }
    return days.size === 0 ? [] : [{ name, first: commits[0], count: sum([...days.values()]), days }]
  }).sort((a, b) => b.count - a.count).slice(0, limit).sort((a, b) => a.first.localeCompare(b.first))
}
const isRecent = (track: Track) => Math.min(...track.days.keys()) < RECENT_DAYS

/** Languages become the partitions of the disk. */
function partitions(data: Data) {
  const all = sum(Object.values(data.languages))
  const sorted = Object.entries(data.languages).map(([name, count]) => ({ name, share: count / all })).sort((a, b) => b.share - a.share)
  const shown = sorted.filter(({ share }) => share >= 0.03).slice(0, 5)
  const rest = 1 - sum(shown.map(({ share }) => share))
  return rest > 0.005 ? [...shown, { name: "Other", share: rest }] : shown
}

const sentence = (tracks: Track[], total: number) =>
  `On Linux every disk is a file in /dev. This one holds a year of my work. ${tracks.length < total ? `The ${tracks.length} busiest projects have a track each` : "Every project has its track"}, `
  + `oldest near the centre, and every mark is a day I committed. The head is on today, blue is the last ${RECENT_DAYS} days.`

export function drawDisk(data: Data, { width, phone }: Format, theme: Theme): string {
  const limit = phone ? MAX_TRACKS.phone : MAX_TRACKS.desktop
  const tracks = tracksOf(data, limit), total = tracksOf(data, Infinity).length
  const commits = sum(tracksOf(data, Infinity).map(({ count }) => count))

  const title = text(phone ? -1 : -2, phone ? 34 : 50, "/dev/viganò", { size: phone ? 42 : 58, bold: true })
  const about = paragraph(0, phone ? 52 : 74, phone ? width : 330, sentence(tracks, total), { size: 14, color: "muted" }, 20)

  // Three quarters of a turn, from noon round to nine. The free quarter is where the names go.
  const outer = phone ? 163 : 298, hub = phone ? 38 : 56
  const pitch = Math.min(phone ? 13 : 16, (outer - hub) / tracks.length), inner = outer - pitch * tracks.length
  const cx = width - outer - (phone ? 5 : 34), cy = phone ? about.bottom + 26 + outer : 24 + outer
  const angle = (ago: number) => ((1 - ago / DISK_DAYS) * 1.5 - 0.5) * Math.PI
  const at = (radius: number, turn: number) => `${n(cx + radius * Math.cos(turn))} ${n(cy + radius * Math.sin(turn))}`
  const arc = (radius: number, from: number, to: number) => `M${at(radius, from)}A${n(radius)} ${n(radius)} 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(radius, to)}`
  const thick = pitch - (phone ? 2.2 : 2.6), start = angle(DISK_DAYS), today = angle(0)

  const rings = tracks.map((track, index) => {
    const radius = inner + (index + 0.5) * pitch, recent = isRecent(track)
    const oldest = Math.max(...track.days.keys()), newest = Math.min(...track.days.keys())
    // Never thinner than a pixel and a half, or the marks near the centre would vanish.
    const half = Math.max((angle(0) - angle(1)) / 2, 0.8 / radius)
    const marks = [...track.days].sort(([a], [b]) => b - a).map(([ago, count]) => {
      const middle = angle(ago + 0.5)
      return line(arc(radius, middle - half, middle + half), ago < RECENT_DAYS ? "accent" : "mark", thick, ago < RECENT_DAYS ? "" : `opacity="${n(Math.min(1, 0.4 + count / 14))}"`)
    }).join("")
    const size = phone ? 10.5 : 12, baseline = cy - radius + size * 0.35, name = { size, bold: true }
    return line(arc(radius, start, today), "plate", thick)
      + line(arc(radius, angle(oldest + 1), angle(newest)), "track", thick) + marks
      + text(cx - 8, baseline, track.name, { ...name, color: recent ? "accent" : "ink", anchor: "end" })
      + text(cx - 14 - measure(track.name, name), baseline, String(track.count), { size, color: "muted", anchor: "end" })
  }).join("")

  const months = Array.from({ length: 13 }, (_, back) => {
    const now = new Date(calendar.format(new Date(data.at)))
    const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1), ago = now.getTime() / DAY - first / DAY
    if (ago < 4 || ago > DISK_DAYS - 4) return ""
    const turn = angle(ago), label = outer + (phone ? 0 : 20)
    return line(`M${at(outer + 1, turn)}L${at(outer + 5, turn)}`, "muted", 1)
      + (phone ? "" : `<text x="${n(cx + label * Math.cos(turn))}" y="${n(cy + label * Math.sin(turn) + 4)}" font-size="11.5" fill="var(--muted)" text-anchor="middle">${new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(first)}</text>`)
  }).join("")

  // The light that slides over a spinning platter.
  const sheen = `<clipPath id="platter"><path d="M${at(outer, start)}A${outer} ${outer} 0 1 1 ${at(outer, today)}L${at(inner, today)}A${n(inner)} ${n(inner)} 0 1 0 ${at(inner, start)}z"/></clipPath>`
    + `<g clip-path="url(#platter)"><g class="spin" style="transform-origin:${n(cx)}px ${n(cy)}px">`
    + [0, Math.PI].flatMap((turn) => [0.3, 0.2, 0.11, 0.04].map((half) =>
      `<path d="M${n(cx)} ${n(cy)}L${at(outer, turn - half)}A${outer} ${outer} 0 0 1 ${at(outer, turn + half)}z" fill="var(--ink)" opacity=".016"/>`)).join("") + `</g></g>`
  const head = line(`M${at(inner - 5, today)}L${at(outer + 6, today)}`, "accent", 2.4, `stroke-linecap="round"`)
    + `<circle cx="${n(cx - outer - 6)}" cy="${n(cy)}" r="5" fill="var(--accent)"/><circle class="ping" cx="${n(cx - outer - 6)}" cy="${n(cy)}" r="5" fill="var(--accent)"/>`
  const centre = text(cx, cy + (phone ? 1 : 2), thousands(commits), { size: phone ? 19 : 25, bold: true, anchor: "middle" }) + text(cx, cy + (phone ? 14 : 20), "commits", { size: phone ? 11 : 13, color: "muted", anchor: "middle" })

  // Partitions: a column next to the disk, or a bar under it on a phone.
  const parts = partitions(data), tones = (index: number) => index === 0 ? `fill="var(--accent)"` : `fill="var(--ink)" fill-opacity="${n([0, 0.8, 0.6, 0.44, 0.3, 0.16][index] ?? 0.16)}"`
  const top = phone ? cy + outer + 30 : cy + 64, wide = phone ? width : 178
  let from = 0
  const bar = parts.map(({ share }, index) => {
    const x = from, length = share * wide
    from += length
    return `<rect x="${n(x)}" y="${n(top + 12)}" width="${n(Math.max(1, length - 2))}" height="12" ${tones(index)}/>`
  }).join("")
  const rows = parts.map(({ name, share }, index) => {
    const column = phone ? index % 2 : 0, x = column * (wide / 2 + 8), y = top + 48 + (phone ? Math.floor(index / 2) : index) * 21, right = phone ? x + wide / 2 - 8 : wide
    return `<rect x="${n(x)}" y="${n(y - 9)}" width="9" height="9" ${tones(index)}/>` + text(x + 16, y, name, { size: 13, bold: true }) + text(right, y, percent(share), { size: 13, color: "muted", anchor: "end" })
  }).join("")
  const partition = text(0, top, "Partitions", { size: 14, bold: true }) + bar + rows
  const bottom = top + 48 + (Math.ceil(parts.length / (phone ? 2 : 1)) - 1) * 21 + 6

  return document({
    width, height: Math.max(cy + outer + (phone ? 8 : 28), bottom), theme, title: "/dev/viganò",
    css: `.spin{animation:spin 9s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.ping{transform-box:fill-box;transform-origin:center;animation:ping 2.6s ease-out infinite}@keyframes ping{0%{transform:none;opacity:.6}70%,100%{transform:scale(3.2);opacity:0}}`,
    body: title + about.svg + rings + sheen + months + head + centre + partition,
  })
}

export function describeDisk(data: Data): string {
  const tracks = tracksOf(data, MAX_TRACKS.desktop)
  return escape(`/dev/viganò, a disk with a year of my work: ${thousands(sum(tracks.map(({ count }) => count)))} public commits, one track per project, one mark per day. `
    + `Oldest first: ${tracks.map(({ name, count }) => `${name} (${count})`).join(", ")}. `
    + `Worked on in the last ${RECENT_DAYS} days: ${tracks.filter(isRecent).map(({ name }) => name).join(", ") || "nothing"}. `
    + `Languages: ${partitions(data).map(({ name, share }) => `${name} ${percent(share)}`).join(", ")}.`)
}
