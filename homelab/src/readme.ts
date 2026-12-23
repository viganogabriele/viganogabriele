import { LOGIN, ORG, PORTS } from "../config.ts"
import type { Data } from "./collect.ts"
import { describeDisk } from "./disk.ts"
import { describeDrive, DRIVES_HEADING, DRIVES_SENTENCE, drivesOf } from "./drives.ts"
import { describeLatency } from "./latency.ts"
import { describePower } from "./power.ts"
import { describeUnit, rackHeading, rackSentence, unitsOf } from "./rack.ts"
import { escape } from "./svg.ts"

const HOW = `https://github.com/${LOGIN}/${LOGIN}/tree/main/homelab#readme`

/**
 * The phone picture comes first and follows the colour scheme by itself. When a reader forces a GitHub theme, GitHub
 * rewrites every source that mentions prefers-color-scheme and would lose the width condition next to it.
 * Small pictures keep their size and flow like words, so they swap earlier: the column of a profile is narrower than
 * two big drives until the window reaches 1280 pixels.
 */
const picture = (name: string, alt: string, href: string, small = false) => `<a href="${href}"><picture>`
  + `<source media="(max-width: ${small ? 1279 : 640}px)" srcset="./homelab/out/${name}-phone.svg">`
  + `<source media="(prefers-color-scheme: dark)" srcset="./homelab/out/${name}-dark.svg">`
  + `<img src="./homelab/out/${name}-light.svg"${small ? "" : ` width="100%"`} align="top" alt="${alt}"></picture></a>`

const section = (...pictures: string[]) => `<p>\n${pictures.join("\n")}\n</p>`

export function writeReadme(data: Data): string {
  return `<!-- Written by homelab/main.ts. Edit homelab/src/readme.ts instead, changes made here are lost. -->

${section(picture("disk", describeDisk(data), HOW))}

I study Computer Engineering at Politecnico di Milano and I come at software from the product side. I write the specs, coding agents open most of the pull requests, and I click through the result until it holds up. I run [PoliNetwork](https://github.com/${ORG}), 500+ group chats for Politecnico students, and a [homelab](https://homelab.vigab.cc) that six people would miss within the hour.

${section(...PORTS.map(({ file, label, href }) => picture(`port-${file}`, label, href, true)))}

<br>

${section(picture("drives", escape(`${DRIVES_HEADING}. ${DRIVES_SENTENCE}`), `https://github.com/${LOGIN}?tab=repositories`),
    ...drivesOf(data).map((drive) => picture(`drive-${drive.repo}`, describeDrive(drive), `https://github.com/${LOGIN}/${drive.repo}`, true)))}

<br>

${section(picture("rack", escape(`${rackHeading(data)}. ${rackSentence(data)}`), `https://github.com/${ORG}`),
    ...unitsOf(data).map((unit, index) => picture(`unit-${index + 1}`, describeUnit(unit), unit.rest ? `https://github.com/orgs/${ORG}/repositories` : `https://github.com/${ORG}/${unit.name}`)))}

<br>

${section(picture("power", describePower(data), HOW))}

<br>

${section(picture("latency", describeLatency(data), `https://github.com/pulls?q=is%3Apr+author%3A${LOGIN}+is%3Amerged+is%3Apublic`))}
`
}
