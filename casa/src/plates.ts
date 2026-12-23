import { document, measure, rect, text } from "./svg.ts"

/** Enamel plates, like the house numbers in Milan. They read well on both GitHub themes, so there is only one of each. */
export const PLATES = [
  { file: "website", label: "Website", href: "https://www.viganogabriele.com/" },
  { file: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/viganogabriele" },
  { file: "email", label: "Email", href: "mailto:info@viganogabriele.com" },
  { file: "homelab", label: "Homelab", href: "https://homelab.vigab.cc" },
]

export function drawPlate(label: string): string {
  const width = Math.round(measure(label, { size: 16, bold: true })) + 44, height = 40
  const screws = [9, width - 9].map((x) => `<circle cx="${x}" cy="20" r="2" fill="#c9d1d9"/>`).join("")
  return document({
    width, height, theme: "light", title: label,
    body: rect(1, 1, width - 2, height - 2, "blue", 6) + `<rect x="3.5" y="3.5" width="${width - 7}" height="${height - 7}" rx="4" fill="none" stroke="#fff" stroke-width="1.3"/>`
      + screws + text(width / 2, 25.5, label, { size: 16, bold: true, color: "marble", anchor: "middle" }),
  })
}
