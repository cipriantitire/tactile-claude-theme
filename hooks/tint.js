// A session's own colour, picked or borrowed from the project's colour tokens. Only the hue is taken: the lightness and strength of every tinted part are fixed here, matched to the
// untinted screen, so any hue keeps the same contrast. Working, waiting and failed keep their own backlight.

export const NAMED = { mint: 170, ice: 235, lilac: 305 }

const rad = (h) => (h * Math.PI) / 180

/** OKLCH to sRGB hex, clamped into sRGB (Björn Ottosson's OKLab). */
export function oklch(L, C, h) {
  const a = C * Math.cos(rad(h)), b = C * Math.sin(rad(h))
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
  return '#' + lin.map((x) => {
    const c = Math.min(1, Math.max(0, x))
    return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, '0')
  }).join('')
}

/** The hue of an sRGB colour (0 to 255 each), or null when it is too grey to read as a colour. */
export function hueOf(r, g, b) {
  const lin = [r, g, b].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  const l = Math.cbrt(0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2])
  const m = Math.cbrt(0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2])
  const s = Math.cbrt(0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2])
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  if (Math.hypot(a, bb) < 0.03) return null
  return Math.round(((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360)
}

/** A colour as a person or a token file writes it (#hex, rgb(), "r g b", oklch(), a name on the list) to a hue, or null. */
export function hueOfValue(value) {
  const v = String(value).trim().toLowerCase()
  if (v in NAMED) return NAMED[v]
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)
  if (hex) {
    const x = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1]
    return hueOf(parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16))
  }
  const ok = /^oklch\(\s*[\d.]+%?\s+([\d.]+)\s+([\d.]+)/.exec(v)
  if (ok) return Number(ok[1]) < 0.03 ? null : Math.round(Number(ok[2])) % 360
  const rgb = /^(?:rgba?\()?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/][^)]*)?\)?$/.exec(v)
  if (rgb) return hueOf(Number(rgb[1]), Number(rgb[2]), Number(rgb[3]))
  return null
}

// The plain names win over the rest; a role token (--text-primary, --bg-accent) names where a colour goes, not the brand.
const EXACT = ['brand', 'accent', 'primary', 'color-brand', 'color-accent', 'color-primary']
const ROLE = /(?:^|-)(?:text|bg|background|border|surface|foreground)(?:-|$)/

/** A project's colour and the token it came from: its brand, accent or primary token in its CSS or design notes, following var() to a real colour. */
export function projectColour(text) {
  const decl = new Map()
  for (const m of String(text).matchAll(/--([\w-]+)\s*:\s*([^;}\n]+)/g)) {
    const name = m[1].toLowerCase()
    if (!decl.has(name)) decl.set(name, m[2].trim())
  }
  const valueOf = (v, depth = 0) => {
    const ref = /^var\(\s*--([\w-]+)\s*(?:,\s*([^)]+))?\)/i.exec(v)
    return ref && depth < 5 ? valueOf(decl.get(ref[1].toLowerCase()) ?? ref[2] ?? '', depth + 1) : v
  }
  const rank = (n) => (EXACT.includes(n) ? EXACT.indexOf(n) : EXACT.length)
  const names = [...decl.keys()].filter((n) => /accent|brand|primary/.test(n) && !ROLE.test(n)).sort((a, b) => rank(a) - rank(b))
  for (const n of names) {
    const hue = hueOfValue(valueOf(decl.get(n)))
    if (hue !== null) return { hue, token: `--${n}` }
  }
  return null
}

/** A project's colour as a hue, or null. */
export const projectHue = (text) => projectColour(text)?.hue ?? null

/** Every tinted part for one hue, both modes. The untinted screen's own values set each lightness. */
export function tintOf(h) {
  return {
    dark: {
      idle: [oklch(0.15, 0.012, h), oklch(0.19, 0.018, h), oklch(0.22, 0.02, h)],
      ghost: oklch(0.2, 0.018, h),
      lit: oklch(0.6, 0.075, h),
      text: [oklch(0.925, 0.045, h), oklch(0.83, 0.04, h), oklch(0.74, 0.035, h)],
      accent: oklch(0.85, 0.09, h),
      plate: [oklch(0.87, 0.075, h), oklch(0.22, 0.04, h)],
    },
    light: {
      idle: [oklch(0.83, 0.02, h), oklch(0.875, 0.016, h), oklch(0.91, 0.012, h)],
      ghost: oklch(0.79, 0.014, h),
      lit: oklch(0.38, 0.05, h),
      text: [oklch(0.22, 0.02, h), oklch(0.32, 0.02, h), oklch(0.38, 0.02, h)],
      plate: [oklch(0.3, 0.07, h), oklch(0.95, 0.025, h)],
    },
  }
}
