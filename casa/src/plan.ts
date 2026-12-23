import type { Data, Room } from "./collect.ts"
import { document, escape, fitted, intro, measure, n, rect, sum, text, thousands, type Format, type TextStyle, type Theme } from "./svg.ts"

type Box = { x: number; y: number; width: number; height: number }

const lines = (data: Data) => ({ mine: sum(data.rooms.map((room) => room.mine)), total: sum(data.rooms.map((room) => room.total)) })
/** Never rounded up to a whole: 999.7 thousandths are not all of them. */
const thousandths = ({ mine, total }: { mine: number; total: number }) => mine === total ? 1000 : Math.min(999, Math.round((mine / total) * 1000))
const heading = (data: Data) => `I hold ${thousandths(lines(data))} thousandths of PoliNetwork’s code`

/** The big rooms, and the small ones together in the last. */
function rooms(data: Data, smallest: number): Room[] {
  const { total } = lines(data)
  const big = data.rooms.filter((room) => room.total / total >= smallest)
  const small = data.rooms.filter((room) => !big.includes(room))
  return small.length === 0 ? big : [...big, { name: `${small.length} more`, mine: sum(small.map((room) => room.mine)), total: sum(small.map((room) => room.total)) }]
}

/** Squarified treemap: rooms as close to a square as they get, with the area of the code in them. */
function layout(items: Room[], box: Box): Map<Room, Box> {
  const placed = new Map<Room, Box>()
  let { x, y, width, height } = box
  const scale = (width * height) / sum(items.map((item) => item.total))
  let rest = [...items]
  while (rest.length > 0) {
    const side = Math.min(width, height)
    const worst = (row: Room[]) => {
      const depth = (sum(row.map((item) => item.total)) * scale) / side
      return Math.max(...row.map((item) => { const long = (item.total * scale) / depth; return Math.max(long / depth, depth / long) }))
    }
    let count = 1
    while (count < rest.length && worst(rest.slice(0, count + 1)) <= worst(rest.slice(0, count))) count++
    const row = rest.slice(0, count), depth = (sum(row.map((item) => item.total)) * scale) / side
    let at = 0
    for (const item of row) {
      const long = (item.total * scale) / depth
      placed.set(item, width >= height ? { x, y: y + at, width: depth, height: long } : { x: x + at, y, width: long, height: depth })
      at += long
    }
    if (width >= height) { x += depth; width -= depth } else { y += depth; height -= depth }
    rest = rest.slice(count)
  }
  return placed
}

const WALL = 4

/** A long name goes on two lines, at a dot or a hyphen. */
function nameLines(name: string, width: number, style: TextStyle): string[] {
  if (measure(name, style) <= width * 1.15) return [name]
  const cuts = [...name].flatMap((char, index) => char === "." ? [index] : char === "-" ? [index + 1] : []).filter((cut) => cut > 0)
  const halves = cuts.map((cut) => [name.slice(0, cut), name.slice(cut)])
    .sort((a, b) => Math.max(...a.map((half) => measure(half, style))) - Math.max(...b.map((half) => measure(half, style))))[0]
  return halves && halves.every((half) => measure(half, style) <= width * 1.3) ? halves : measure(name, style) <= width * 1.35 ? [name] : []
}

function draw(room: Room, { x, y, width, height }: Box, id: number): { room: string; opening: string } {
  const yellow = room.mine === 0 ? 0 : Math.max(1.5, height * (room.mine / room.total)), edge = y + height - yellow
  // Floorboards, on my part of the floor only.
  const boards = Array.from({ length: Math.floor(yellow / 9) }, (_, index) => `M${n(x)} ${n(y + height - (index + 1) * 9)}h${n(width)}`).join("")
  const floor = yellow === 0 ? "" : rect(x, edge, width, yellow, "accent") + `<path d="${boards}" stroke="#000" stroke-opacity=".12" stroke-width="1"/>`

  const style: TextStyle = { size: Math.min(15, Math.max(11.5, width / 9)), bold: true }
  const available = width - 16
  const label = (over: boolean) => {
    let baseline = y + 9 + style.size * 0.8, svg = ""
    const names = height > 24 ? nameLines(room.name, available, style) : []
    for (const part of names) {
      svg += fitted(x + 9, baseline, available, part, { ...style, color: over ? "onaccent" : "ink" })
      baseline += style.size + 1
    }
    const share = `${thousandths(room)}/1000`
    if (names.length > 0 && room.mine > 0 && baseline + 6 < y + height && measure(share, { size: 12 }) <= available)
      svg += text(x + 9, baseline, share, { size: 12, color: over ? "onaccent" : "muted" })
    return { svg, bottom: baseline + 4 }
  }
  // Where the yellow floor reaches the label, that part of the text turns dark.
  const plain = label(false)
  const labels = plain.bottom < edge ? plain.svg
    : `<clipPath id="a${id}"><path d="M${n(x)} ${n(y)}h${n(width)}V${n(edge)}h${n(-width)}z"/></clipPath><clipPath id="b${id}"><path d="M${n(x)} ${n(edge)}h${n(width)}v${n(yellow)}h${n(-width)}z"/></clipPath>`
      + `<g clip-path="url(#a${id})">${plain.svg}</g><g clip-path="url(#b${id})">${label(true).svg}</g>`

  // The door opens into the room, the way architects draw it.
  const leaf = Math.min(22, width * 0.24, height * 0.24), hinge = x + width - 9
  const opening = leaf < 11 ? "" : rect(hinge - leaf, y + height - WALL / 2 - 0.3, leaf, WALL + 0.6, "soft")
    + `<path d="M${n(hinge)} ${n(y + height)}v${n(-leaf)}a${n(leaf)} ${n(leaf)} 0 0 0 ${n(-leaf)} ${n(leaf)}" fill="none" stroke="var(--${yellow > leaf / 2 ? "onaccent" : "muted"})" stroke-width="1.1"/>`
  return {
    room: rect(x, y, width, height, "soft") + floor
      + `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" fill="none" stroke="var(--muted)" stroke-width="${WALL}"/>` + labels,
    opening,
  }
}

export function drawPlan(data: Data, { width, phone }: Format, theme: Theme): string {
  const { mine, total } = lines(data)
  const sentence = `In an Italian block of flats every owner holds some thousandths and splits the bills by them. `
    + `This is the floor plan of the student network I help run, a room per repository, as big as its code. `
    + `Of ${thousands(total)} lines, git blame puts my name on ${thousands(mine)}: the yellow floor.`
  const block = intro(0, 4, phone ? width : 246, heading(data), sentence)
  const left = phone ? 0 : 290, top = phone ? block.bottom + 20 : 6
  const box: Box = { x: left + WALL / 2, y: top + WALL / 2, width: width - left - WALL, height: phone ? 330 : Math.max(300, block.bottom - 10) }
  const drawn = [...layout(rooms(data, phone ? 0.027 : 0.018), box)].map(([room, place], index) => draw(room, place, index))
  const plan = drawn.map(({ room }) => room).join("") + drawn.map(({ opening }) => opening).join("")
  return document({ width, height: Math.max(block.bottom, box.y + box.height + WALL / 2 + 1), theme, title: heading(data), body: block.svg + plan })
}

export function describePlan(data: Data): string {
  const { mine, total } = lines(data)
  return escape(`${heading(data)}: ${thousands(mine)} of ${thousands(total)} lines in its active public repositories. In thousandths of each: `
    + `${data.rooms.filter((room) => room.mine > 0).sort((a, b) => b.mine / b.total - a.mine / a.total).map((room) => `${room.name} ${thousandths(room)}`).join(", ")}.`)
}
