/** What you may want to change without touching the drawings. */

export const LOGIN = "viganogabriele"
export const ORG = "PoliNetworkOrg"
export const TIME_ZONE = "Europe/Rome"

/** Matches the author name of a commit, so no e-mail address is stored here. */
export const AUTHOR = /gabriele\s+vigan[oò]/i

/** Never counted: the robot writes here, and counting it would wake the robot up again. */
export const HIDDEN = new Set([LOGIN])
/** Names that are too long for a track, or that the project no longer goes by. */
export const NAMES: Record<string, string> = {
  "personal-finance-manager": "Quadra",
  "fastweb-ai-hack": "Tesseract",
  "ai-service-desk-agent": "TicketBuddy",
  "gdg2026": "StudyQuest",
  "Learning-JavaScript-TypeScript": "learning-js",
  "Learning-HTML-CSS": "learning-html",
  "learning-web-dev": "learning-web",
  "telegram-proxmox-vpn": "vpn-bot",
  "progetto-fhci": "fhci-project",
  "battery-dashboard": "battery-dash",
}

/** The drives on the page, in this order. The tag replaces the number of commits. */
export const DRIVES: { repo: string; about: string; tag?: string }[] = [
  { repo: "personal-finance-manager", about: "Personal finance for iPhone and the web, with no subscription." },
  { repo: "brain-app", about: "My second brain in a browser, on top of Markdown files." },
  { repo: "vigab.cc", about: "URL shortener and link-in-bio in one, self-hosted." },
  { repo: "agent-usage-plus", about: "Omarchy widget for what coding agents use and cost." },
  { repo: "FindHackEU", about: "Hackathons across Europe, gathered in one place." },
  { repo: "fastweb-ai-hack", about: "Turns store emails and voice notes into stock decisions.", tag: "FastwebAI 2026, 2nd place" },
  { repo: "ai-service-desk-agent", about: "Jira triage where the model reads, code decides and a person approves.", tag: "Swiss AI Weeks 2026" },
  { repo: "gdg2026", about: "Study planner with spaced repetition, built in 24 hours.", tag: "GDG AI Hack 2026" },
]

/** The ports of the patch panel. */
export const PORTS = [
  { file: "website", label: "Website", address: "viganogabriele.com", href: "https://www.viganogabriele.com/" },
  { file: "linkedin", label: "LinkedIn", address: "in/viganogabriele", href: "https://www.linkedin.com/in/viganogabriele" },
  { file: "email", label: "Email", address: "info@viganogabriele.com", href: "mailto:info@viganogabriele.com" },
  { file: "homelab", label: "Homelab", address: "homelab.vigab.cc", href: "https://homelab.vigab.cc" },
]

/** The disk holds one year, in whole weeks. */
export const DISK_DAYS = 53 * 7
/** At most this many tracks. The projects with the fewest commits leave first. */
export const MAX_TRACKS = { desktop: 14, phone: 10 }
/** This recent is drawn in blue. */
export const RECENT_DAYS = 7
/** One light in the rack is this many lines of code. */
export const LINES_PER_LIGHT = 1000

const EXTENSIONS: Record<string, string> = {
  ts: "TypeScript", tsx: "TypeScript", mts: "TypeScript",
  js: "JavaScript", jsx: "JavaScript", mjs: "JavaScript", cjs: "JavaScript",
  py: "Python", rs: "Rust", cs: "C#", c: "C", h: "C", cpp: "C++", go: "Go", qml: "QML", java: "Java",
  dart: "Dart", kt: "Kotlin", swift: "Swift", php: "PHP", rb: "Ruby", lua: "Lua", sql: "SQL",
  html: "HTML", css: "CSS", scss: "CSS", astro: "Astro", svelte: "Svelte", vue: "Vue",
  sh: "Shell", bash: "Shell", zsh: "Shell", ps1: "Shell", tf: "HCL", tex: "TeX",
}
/** Generated, vendored or pasted in. Counting these would say nothing about who did what. */
const NOT_SOURCE =
  /(^|\/)(node_modules|vendor|dist|build|out|output|coverage|data|datasets?|fixtures|generated|__generated__|drizzle|migrations|public|skills|\.agents|\.claude|\.cursor)\/|(^|\/)(pnpm-lock|package-lock|yarn|bun)\.|\.(min|gen|generated|g)\.|routeTree|\.d\.ts$/i
const TOOL_CONFIG = /(^|\/)[^/]*(\.config|rc)\.[cm]?[jt]s$/i

export function languageOf(path: string): string | undefined {
  if (NOT_SOURCE.test(path) || TOOL_CONFIG.test(path)) return undefined
  const file = path.split("/").pop()!.toLowerCase()
  return file.includes(".") ? EXTENSIONS[file.split(".").pop()!] : undefined
}
