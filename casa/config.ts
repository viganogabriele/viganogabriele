/** What you may want to change without touching the drawings. */

export const LOGIN = "viganogabriele"
export const ORG = "PoliNetworkOrg"
export const TIME_ZONE = "Europe/Rome"

/** Matches the author name of a commit, so no e-mail address is stored here. */
export const AUTHOR = /gabriele\s+vigan[oò]/i

/** The repository that lives in the cellar instead of behind a window. */
export const CELLAR = "homelab"
/** Never a window. */
export const HIDDEN = new Set([LOGIN])
/** Names that are too long for a window, or that the project no longer goes by. */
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

/** At most this many windows. The projects with the fewest commits leave first. */
export const MAX_WINDOWS = 30
/** The light is on for this many days after a commit. */
export const LIGHT_DAYS = 7
/** After this many days without a commit the shutters close. */
export const SHUTTER_DAYS = 90
/** One flower pot on the railing for this many commits, up to four. */
export const COMMITS_PER_POT = 50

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
