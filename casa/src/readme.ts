import { LOGIN, ORG, TIME_ZONE } from "../config.ts"
import type { Data } from "./collect.ts"
import { describeHouse } from "./house.ts"
import { describeMeter } from "./meter.ts"
import { describePlan } from "./plan.ts"
import { PLATES } from "./plates.ts"
import { describeStairs } from "./stairs.ts"

/**
 * The phone picture comes first and follows the colour scheme by itself. When a reader forces a GitHub theme, GitHub
 * rewrites every source that mentions prefers-color-scheme and would lose the width condition next to it.
 */
const picture = (name: string, alt: string, href: string) => `<p><a href="${href}"><picture>
  <source media="(max-width: 640px)" srcset="./casa/out/${name}-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./casa/out/${name}-dark.svg">
  <img src="./casa/out/${name}-light.svg" width="100%" alt="${alt}">
</picture></a></p>`

export function writeReadme(data: Data): string {
  const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: TIME_ZONE }).format(new Date(data.at))
  return `<!-- Written by casa/main.ts, twice a day. Edit casa/src/readme.ts instead, changes made here are lost. -->

${picture("house", describeHouse(data), `https://github.com/${LOGIN}?tab=repositories`)}

<p align="center">
${PLATES.map(({ file, label, href }) => `  <a href="${href}"><img src="./casa/out/plate-${file}.svg" height="40" alt="${label}"></a>`).join("\n")}
</p>

I'm Gabriele, I study Computer Engineering at Politecnico di Milano and I come at software from the product side. I write the specs, coding agents open most of the pull requests, and I click through what comes out until it holds up. I help run [PoliNetwork](https://github.com/${ORG}), a network of 500+ group chats for Politecnico students, and I keep a [homelab](https://homelab.vigab.cc) alive for six people who would notice within the hour if it stopped.

Three hackathons so far: [Tesseract](https://github.com/${LOGIN}/fastweb-ai-hack) (FastwebAI 2026, 2nd place), [TicketBuddy](https://github.com/${LOGIN}/ai-service-desk-agent) (Swiss AI Weeks 2026) and [StudyQuest](https://github.com/${LOGIN}/gdg2026) (GDG AI Hack 2026, built in 24 hours).

<br>

${picture("meter", describeMeter(data), `https://github.com/${LOGIN}/${LOGIN}/tree/main/casa#readme`)}

<br>

${picture("plan", describePlan(data), `https://github.com/${ORG}`)}

<br>

${picture("stairs", describeStairs(data), `https://github.com/pulls?q=is%3Apr+author%3A${LOGIN}+is%3Amerged+is%3Apublic`)}

<br>

<sub>Redrawn twice a day from public git history, moon included. Last time: ${day}. <a href="./casa#readme">How the house works</a></sub>
`
}
