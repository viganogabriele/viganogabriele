import { LOGIN, ORG, TIME_ZONE } from "../config.ts"
import type { Data } from "./collect.ts"
import { describeDisk } from "./disk.ts"
import { describeLatency } from "./latency.ts"
import { describePower } from "./power.ts"
import { describeRack } from "./rack.ts"

/**
 * The phone picture comes first and follows the colour scheme by itself. When a reader forces a GitHub theme, GitHub
 * rewrites every source that mentions prefers-color-scheme and would lose the width condition next to it.
 */
const picture = (name: string, alt: string, href: string) => `<p><a href="${href}"><picture>
  <source media="(max-width: 640px)" srcset="./homelab/out/${name}-phone.svg">
  <source media="(prefers-color-scheme: dark)" srcset="./homelab/out/${name}-dark.svg">
  <img src="./homelab/out/${name}-light.svg" width="100%" alt="${alt}">
</picture></a></p>`

export function writeReadme(data: Data): string {
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: TIME_ZONE }).format(new Date(data.at))
  return `<!-- Written by homelab/main.ts. Edit homelab/src/readme.ts instead, changes made here are lost. -->

${picture("disk", describeDisk(data), `https://github.com/${LOGIN}?tab=repositories`)}

<br>

I'm Gabriele, I study Computer Engineering at Politecnico di Milano and I come at software from the product side. I write the specs, coding agents open most of the pull requests, and I click through what comes out until it holds up. I help run [PoliNetwork](https://github.com/${ORG}), a network of 500+ group chats for Politecnico students, and I keep a [homelab](https://homelab.vigab.cc) alive for six people who would notice within the hour if it stopped.

Three hackathons so far: [Tesseract](https://github.com/${LOGIN}/fastweb-ai-hack) (FastwebAI 2026, 2nd place), [TicketBuddy](https://github.com/${LOGIN}/ai-service-desk-agent) (Swiss AI Weeks 2026) and [StudyQuest](https://github.com/${LOGIN}/gdg2026) (GDG AI Hack 2026, built in 24 hours).

[Website](https://www.viganogabriele.com/) · [LinkedIn](https://www.linkedin.com/in/viganogabriele) · [Email](mailto:info@viganogabriele.com)

<br>

${picture("rack", describeRack(data), `https://github.com/${ORG}`)}

<br>

${picture("power", describePower(data), `https://github.com/${LOGIN}/${LOGIN}/tree/main/homelab#readme`)}

<br>

${picture("latency", describeLatency(data), `https://github.com/pulls?q=is%3Apr+author%3A${LOGIN}+is%3Amerged+is%3Apublic`)}

<br>

<sub>Drawn from public git history. It checks for news every hour and redraws itself when there is some. Last write: ${when}, Milan. <a href="./homelab#readme">How it works</a></sub>
`
}
