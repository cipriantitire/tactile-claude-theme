// December on the Tactile Claude theme: from 1 Dec to 6 Jan snow falls on the
// screen and a cap of it settles on the reply box's top edge, heavier in drifts, as snow sits on a ledge.

/** Whether a moment (ms since the epoch) falls in the snow season, 1 Dec to 6 Jan inclusive. */
export function inSeason(ms) {
  const d = new Date(ms)
  return d.getUTCMonth() === 11 || (d.getUTCMonth() === 0 && d.getUTCDate() <= 6)
}

// The cap: snow reads as snow, not as a strip of hills, by three things. Its crest is ragged at the pixel, not a
// smooth swell. Its
// drifts are blown from the left, a long slope up and a short fall. And the lamp (above left) lights the slopes that face
// it: a white top, deep on a rising slope and on a tall drift, thin to nothing on the fall, softening into a pale front
// face. The foot sits straight on the box: no dark line between them, which read as a gap.
// Drawn on a 760 by 30 box, stretched to the reply box's width.
const W = 760, H = 30, R = 13
// [centre, height, width]; the wind is from the left, so each drift rises slowly and falls short.
const DRIFTS = [[40, 5, 22], [84, 9, 30], [132, 4, 20], [186, 7, 28], [240, 3, 22], [306, 12, 44], [358, 6, 24], [424, 8, 30], [476, 3, 22], [534, 9, 34], [590, 5, 24], [648, 14, 40], [700, 8, 24], [732, 4, 14]]
// A fixed ragged edge: knots every 3 px from the cap's left end at a random height, joined straight; the edge is
// sampled every 1.5 px, so every knot is a corner. Sparkles are gone: on the lit top they could not be seen.
const KNOTS = (() => { let v = 9; return Array.from({ length: (W - 2 * R) / 3 + 2 }, () => (v = (v * 16807) % 2147483647) / 2147483647 - 0.5) })()
const rag = (x) => { const u = (x - R) / 3, i = Math.floor(u), f = u - i; return KNOTS[i] * (1 - f) + KNOTS[i + 1] * f }
const top = (x) => {
  if (x <= R || x >= W - R) return H
  const drift = (x) => DRIFTS.reduce((h, [c, a, w]) => h + a * Math.exp(-(((x - c) / (x < c ? w * 1.6 : w * 0.55)) ** 2)), 0)
  const bumps = drift(x), falling = drift(x + 1) < bumps - 0.05 // the short fall of a drift: rounder, half the rag
  const swell = 0.4 * Math.sin(x * 0.19) + 0.3 * Math.sin(x * 0.43 + 1.7)
  const d = Math.min(x - R, W - R - x)
  const end = d >= 9 ? 1 : Math.sqrt(1 - ((9 - d) / 9) ** 2)
  return H - (6 + bumps + swell + (falling ? 0.8 : 1.6) * rag(x)) * end
}
const N = (W - 2 * R) / 1.5 // 489.33: the last sample is clamped onto the right end
const EDGE = Array.from({ length: Math.ceil(N) + 1 }, (_, i) => { const x = Math.min(W - R, R + i * 1.5); return [x, +top(x).toFixed(1)] })
const line = EDGE.map(([x, y]) => `${x} ${y}`).join(' L')
// How deep the lamp lights the top at each sample: more on a rising slope and a tall drift, little on the fall.
const lit = EDGE.map(([x, y], i) => {
  const rise = (EDGE[Math.min(i + 2, EDGE.length - 1)][1] - EDGE[Math.max(i - 2, 0)][1]) / -6 // > 0 where the crest climbs
  return Math.max(0.3, Math.min(4.5, 0.8 + 0.16 * (H - y - 6) + 2 * rise))
})
const band = (k) => EDGE.map(([x, y], i) => `${x} ${Math.min(H, y + lit[i] * k).toFixed(1)}`).reverse().join(' L')
// The front face: where the snow meets the box, a little higher in some places than others.
const face = EDGE.filter((_, i) => i % 2 === 0).map(([x]) => `${x} ${(H - 2.2 - 1.1 * Math.sin(x * 0.07) - 0.6 * Math.sin(x * 0.23 + 2)).toFixed(1)}`).join(' L')

/** The cap: a still drawing, the full width of the reply box and 30 px tall, its foot on the box's top edge. */
export function snowCap() {
  const body = `M${R} ${H} L${line} L${W - R} ${H} Z`
  // The app draws it as an image whose box "takes the markup's own width up to the slot" (a width of
  // "100%" comes out as an image's default 300 px), so the markup asks for more than any band is wide and the band clamps it.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">` +
    // The front face: pale under the top, cool blue-grey only near the foot.
    `<defs><linearGradient id="sc-s" gradientUnits="userSpaceOnUse" x1="0" y1="${H - 22}" x2="0" y2="${H}"><stop offset="0" stop-color="#f2f6fa"/><stop offset=".55" stop-color="#e3e9f0"/><stop offset=".85" stop-color="#cbd5e0"/><stop offset="1" stop-color="#bcc6d2"/></linearGradient>` +
    `<filter id="sc-g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="n"/>` +
    `<feColorMatrix in="n" type="matrix" values="0 0 0 0 .56 0 0 0 0 .63 0 0 0 0 .74 0 0 0 -3.2 1.25" result="d"/>` +
    `<feComposite in="d" in2="SourceGraphic" operator="in" result="m"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="m"/></feMerge></filter>` +
    `<path id="sc-b" d="${body}"/><path id="sc-e" d="M${line}" fill="none"/><clipPath id="sc-c"><use href="#sc-b"/></clipPath></defs>` +
    // The edge on a light ground: a cool line just outside the crest.
    `<use href="#sc-e" stroke="#8796a8" stroke-opacity=".55" stroke-width="2"/>` +
    `<use href="#sc-b" fill="url(#sc-s)" filter="url(#sc-g)"/>` +
    `<g clip-path="url(#sc-c)">` +
    // Its weight: the foot a shade darker where it presses on the box.
    `<path d="M${R} ${H} L${face} L${W - R} ${H} Z" fill="#8a98aa" fill-opacity=".22"/>` +
    // The lit top, and a softer band under it, so the light fades into the face.
    `<path d="M${line} L${band(1.7)} Z" fill="#ffffff" fill-opacity=".4"/>` +
    `<path d="M${line} L${band(1)} Z" fill="#ffffff" fill-opacity=".9"/></g>` +
    `<use href="#sc-e" stroke="#ffffff" stroke-width="1"/></svg>`
}
