import { DISK_DAYS, MAX_TRACKS, NAMES, RECENT_DAYS, TIME_ZONE } from "../config.ts"
import type { Data } from "./collect.ts"
import { document, escape, line, measure, n, paragraph, sum, text, thousands, type Format, type Theme } from "./svg.ts"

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

/** What a ring says about a project, for whoever else wants to say the same. */
export function onDisk(data: Data, name: string): { count: number; recent: boolean } {
  const track = tracksOf(data, Infinity).find((track) => track.name === name)
  return track ? { count: track.count, recent: isRecent(track) } : { count: 0, recent: false }
}

const sentence = (tracks: Track[], total: number) =>
  `This disk is my last year of work. ${tracks.length < total ? `My ${tracks.length} busiest projects get a ring each` : "Each ring is a project"}, and each mark on it is a day I committed. `
  + `Read it clockwise, from the names round to today.`

export function drawDisk(data: Data, { width, phone }: Format, theme: Theme): string {
  const limit = phone ? MAX_TRACKS.phone : MAX_TRACKS.desktop
  const tracks = tracksOf(data, limit), everything = tracksOf(data, Infinity)
  const commits = sum(everything.map(({ count }) => count))

  const title = phone ? text(-1, 34, "Gabriele Viganò", { size: 42, bold: true })
    : text(-2, 50, "Gabriele", { size: 62, bold: true }) + text(-2, 108, "Viganò", { size: 62, bold: true })
  const about = paragraph(0, phone ? 52 : 134, phone ? width : 292, sentence(tracks, everything.length), { size: 14, color: "muted" }, 20)

  // Three quarters of a turn, from noon round to nine. The free quarter is where the names go.
  const outer = phone ? 149 : 298, hub = phone ? 38 : 58
  const pitch = Math.min(phone ? 13 : 18, (outer - hub) / tracks.length), inner = outer - pitch * tracks.length
  const cx = width - outer - (phone ? 25 : 34), cy = phone ? about.bottom + 34 + outer : 24 + outer
  const angle = (ago: number) => ((1 - ago / DISK_DAYS) * 1.5 - 0.5) * Math.PI
  const at = (radius: number, turn: number) => `${n(cx + radius * Math.cos(turn))} ${n(cy + radius * Math.sin(turn))}`
  const arc = (radius: number, from: number, to: number) => `M${at(radius, from)}A${n(radius)} ${n(radius)} 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(radius, to)}`
  const thick = pitch - (phone ? 2.6 : 4), start = angle(DISK_DAYS), today = angle(0)

  const rings = tracks.map((track, index) => {
    const radius = inner + (index + 0.5) * pitch, recent = isRecent(track)
    const oldest = Math.max(...track.days.keys()), newest = Math.min(...track.days.keys())
    // Never thinner than a pixel and a half, or the marks near the centre would vanish.
    const half = Math.max((angle(0) - angle(1)) / 2, 0.8 / radius)
    const marks = [...track.days].sort(([a], [b]) => b - a).map(([ago, count]) => {
      const middle = angle(ago + 0.5)
      return line(arc(radius, middle - half, middle + half), ago < RECENT_DAYS ? "accent" : "mark", thick, ago < RECENT_DAYS ? "" : `opacity="${n(Math.min(1, 0.4 + count / 14))}"`)
    }).join("")
    const size = phone ? 11 : 13, baseline = cy - radius + size * 0.35, name = { size, bold: true }
    // A thin line leads from the name to the days when the project was alive.
    return line(arc(radius, start, today), "faint", 1)
      + line(arc(radius, angle(oldest + 1), angle(newest)), "track", thick) + marks
      + text(cx - 8, baseline, track.name, { ...name, color: recent ? "accent" : "ink", anchor: "end" })
      + text(cx - 14 - measure(track.name, name), baseline, String(track.count), { size, color: "muted", anchor: "end" })
  }).join("")

  const months = Array.from({ length: 13 }, (_, back) => {
    const now = new Date(calendar.format(new Date(data.at)))
    const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1), ago = now.getTime() / DAY - first / DAY
    if (ago < 4 || ago > DISK_DAYS - 4) return ""
    const turn = angle(ago), label = outer + (phone ? 13 : 18), size = phone ? 10 : 11.5
    // No name where it would run into the arrow at the start or into today at the end.
    const crowded = (turn - start) * label < (phone ? 29 : 32) || (today - turn) * label < (phone ? 17 : 34)
    return line(`M${at(inner, turn)}L${at(outer + 5, turn)}`, "faint", 1, `stroke-dasharray="1 3"`)
      + (crowded ? "" : `<text x="${n(cx + label * Math.cos(turn))}" y="${n(cy + label * Math.sin(turn) + 4)}" font-size="${size}" fill="var(--muted)" text-anchor="middle">${new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(first)}</text>`)
  }).join("")

  // The light that slides over a spinning platter.
  const sheen = `<clipPath id="platter"><path d="M${at(outer, start)}A${outer} ${outer} 0 1 1 ${at(outer, today)}L${at(inner, today)}A${n(inner)} ${n(inner)} 0 1 0 ${at(inner, start)}z"/></clipPath>`
    + `<g clip-path="url(#platter)"><g class="spin" style="transform-origin:${n(cx)}px ${n(cy)}px">`
    + [0, Math.PI].flatMap((turn) => [0.3, 0.2, 0.11, 0.04].map((half) =>
      `<path d="M${n(cx)} ${n(cy)}L${at(outer, turn - half)}A${outer} ${outer} 0 0 1 ${at(outer, turn + half)}z" fill="var(--ink)" opacity=".016"/>`)).join("") + `</g></g>`
  const head = line(`M${at(inner - 5, today)}L${at(outer + 6, today)}`, "accent", 2.4, `stroke-linecap="round"`)
    + `<circle cx="${n(cx - outer - 6)}" cy="${n(cy)}" r="5" fill="var(--accent)"/><circle class="ping" cx="${n(cx - outer - 6)}" cy="${n(cy)}" r="5" fill="var(--accent)"/>`
  const centre = text(cx, cy + (phone ? 1 : 2), thousands(commits), { size: phone ? 19 : 25, bold: true, anchor: "middle" }) + text(cx, cy + (phone ? 14 : 20), "commits", { size: phone ? 11 : 13, color: "muted", anchor: "middle" })

  const clock = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", ...(phone ? {} : { hour: "2-digit", minute: "2-digit" }) }).format(new Date(data.at))
  const now = phone ? text(7, cy - 27, "Today", { size: 13, bold: true, color: "accent" }) + text(7, cy - 13, clock, { size: 11, color: "muted" })
    : text(cx - outer - 22, cy - 1, "Today", { size: 14, bold: true, color: "accent", anchor: "end" }) + text(cx - outer - 22, cy + 15, clock, { size: 12, color: "muted", anchor: "end" })
  const ago = text(cx - 8, cy - outer - (phone ? 7 : 9), "A year ago", { size: phone ? 11 : 12, color: "muted", anchor: "end" })
    + line(`M${n(cx)} ${n(cy - outer - 11)}h15m-4 -3.5l4 3.5l-4 3.5`, "muted", 1.2)

  // How to read a ring, on a piece of one.
  const top = phone ? cy + outer + 36 : cy + outer - 104
  const sample = (y: number, marks: string) => line(`M0 ${n(y)}h40`, "faint", 1) + line(`M6 ${n(y)}h28`, "track", 12) + marks
  const mark = (x: number, y: number, more: string) => line(`M${x} ${n(y - 6)}v12`, "mark", 3.2, more)
  const legend = [
    [sample(top, ""), "From first commit to last"],
    [sample(top + 26, mark(12, top + 26, `opacity=".45"`) + mark(20, top + 26, `opacity=".7"`) + mark(28, top + 26, "")), "Brighter, more commits"],
    [sample(top + 52, line(`M24 ${n(top + 46)}v12M30 ${n(top + 46)}v12`, "accent", 3.2)), `The last ${RECENT_DAYS} days`],
  ].map(([drawing, label], index) => drawing + text(50, top + index * 26 + 4.5, label, { size: 13, color: "muted" })).join("")

  return document({
    width, height: phone ? top + 66 : cy + outer + 28, theme, title: "Gabriele Viganò",
    css: `.spin{animation:spin 9s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}.ping{transform-box:fill-box;transform-origin:center;animation:ping 2.6s ease-out infinite}@keyframes ping{0%{transform:none;opacity:.6}70%,100%{transform:scale(3.2);opacity:0}}`,
    body: title + about.svg + months + rings + sheen + head + centre + now + ago + legend,
  })
}

export function describeDisk(data: Data): string {
  const tracks = tracksOf(data, MAX_TRACKS.desktop)
  return escape(`Gabriele Viganò. A disk with my last year of work, a ring per project and a mark per day with commits. `
    + `Oldest first: ${tracks.map(({ name, count }) => `${name} (${count})`).join(", ")}. `
    + `Worked on in the last ${RECENT_DAYS} days: ${tracks.filter(isRecent).map(({ name }) => name).join(", ") || "nothing"}.`)
}
