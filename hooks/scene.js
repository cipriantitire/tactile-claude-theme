// The screen look's live ground: a real dot-matrix screen, animating with the session's state.
// The window is one dot-matrix panel. Each state has its own lit pattern and its own light, in the state's colours:
// idle drifts dim clouds with a few glints, working sweeps a green scan line with sparks, waiting sends yellow rings up
// from the reply box, a fault blinks a red checker at the top twice and holds. Every change redraws the panel cell by
// cell; a screen that comes on lights cell by cell in the session's colour. One framed drawing, rebuilt only when the
// state or colour changes; the motion is the drawing's own CSS, stepped like a real LCD. A moving scene costs about 1.5
// app cores while the window is open.

import { groundOf, tintOf } from './tint.js'

export const STATES = ['idle', 'working', 'waiting', 'error']

// Per state: dark [base, unlit cell, lit cell], then light [base, unlit cell, lit cell]. The bases match palettes.js.
const INK = {
  idle: { dark: ['#090b0d', '#12161a', '#6d7a86'], light: ['#c6c9cb', '#b6babd', '#3e464e'] },
  working: { dark: ['#03150b', '#082416', '#52d68e'], light: ['#b3d2ab', '#a2c29a', '#1d6538'] },
  waiting: { dark: ['#0e0d04', '#1d1b09', '#e6cf52'], light: ['#d2cb9f', '#c1ba8d', '#575010'] },
  error: { dark: ['#120606', '#241010', '#ec5d4f'], light: ['#d0bcb6', '#bfaaa4', '#8e2a1f'] },
}

// A fixed scatter for the glints, so a redraw never moves them: [x, y, phase], each 0 to 1.
const scatter = (n, seed) => {
  let v = seed
  const r = () => (v = (v * 16807) % 2147483647) / 2147483647
  return Array.from({ length: n }, () => [r(), r(), r()])
}
// Small stars that light on their own clock: glints at rest, sparks while working. Each is one cell at full with its four
// neighbours at half, on the 8 px grid, so it lights whole cells. Stars light in a few groups, each on its own clock and
// drawn as one shape (one blinking cell each cost a fifth of a core in the browser); they are spread over a 2400 by 1500
// window and a smaller window shows the ones that fall inside it.
const star = (x, y) => `M${x + 1} ${y + 1}h6v6h-6z`
const arms = (x, y) => `M${x + 9} ${y + 1}h6v6h-6zM${x - 7} ${y + 1}h6v6h-6zM${x + 1} ${y + 9}h6v6h-6zM${x + 1} ${y - 7}h6v6h-6z`
const sec = (v) => `${v.toFixed(2)}s`
// Every looping part changes only on a shared clock, so its repaints fall together: idle on half seconds, the working
// sparks and the waiting rings on tenths, snow on quarter seconds. A trace found 1.4.0 repainting idle 13 times
// a second from parts each on its own clock; aligned, it repaints a few times a second.
// A glint group: [class, flakes a group, seed, clock (s), durations (s), dark and light [lit, dim], lit for, dim for (s)]
const TW = ['tw', 8, 7, 0.5, [5, 6, 7, 8, 9], [[0.85, 0.4], [1, 0.6]], 0.5, 0.5]
const SP = ['spark', 8, 11, 0.1, [1.3, 1.6, 1.8, 2.1, 2.3, 2.6], [[1, 0.45], [1, 0.7]], 0.2, 0.2]
const glints = ([cls, per, seed, q, durs], t, star_ = 'fill="#fff"', arm_ = 'class="arm"') => {
  const pts = scatter(durs.length * per, seed).map(([x, y]) => [Math.floor(x * 300) * 8, Math.floor(y * 188) * 8])
  return durs.map((d, g) => {
    const mine = pts.slice(g * per, g * per + per), off = q * ((g * 7) % Math.round(d / q))
    return `<g class="${cls} ${cls}${g}" style="animation-delay:-${sec(t + off)}">` +
      `<path ${star_} d="${mine.map(([x, y]) => star(x, y)).join('')}"/><path ${arm_} d="${mine.map(([x, y]) => arms(x, y)).join('')}"/></g>`
  }).join('')
}
const pct = (v) => `${+(v * 100).toFixed(4)}%`
const glintMotion = ([cls, , , , durs, [dk, lt], lit, dim]) => durs.map((d, g) => {
  const at = (a, b) => `0%{opacity:0}${pct((d - lit - dim) / d)}{opacity:${a}}${pct((d - dim) / d)}{opacity:${b}}100%{opacity:0}`
  return `.${cls}${g}{animation:${cls}${g} ${d}s steps(1,end) infinite}@keyframes ${cls}${g}{${at(...dk)}}@keyframes ${cls}l${g}{${at(...lt)}}`
}).join('') + `.${cls}{opacity:0}@media (prefers-color-scheme: light){${durs.map((_, g) => `.${cls}${g}{animation-name:${cls}l${g}}`).join('')}}`

// Lit cells by state. Masks are luminance: white lights the cells, black leaves them dark. The fault band peaks low and
// stays short, so the red checker sits behind the words as the other states do, never competing with the text.
// Idle glints, working sparks, waiting sends rings up from the reply box, a fault blinks twice and holds. The rings are
// ten still ones that light in turn outward, each dimmer near the box and at the edge, so a wave rises and never pops: a
// ring that grew inside a mask nested in a mask was repainted only now and then, so it jumped.
// The waiting rings: radius (a share of the window) and how bright, near the box to the edge. Ten thin rings a tenth of
// a second apart, each leaving a dim afterglow, so the wave reads smooth.
const RIPPLE = [[12, 0.25], [16, 0.45], [20, 0.7], [24, 0.9], [28, 1], [32, 1], [36, 0.9], [40, 0.7], [44, 0.45], [48, 0.25]]
const masks = (t) => ({
  idle: `
<radialGradient id="gi"><stop offset="0" stop-color="#6a6a6a"/><stop offset="1" stop-color="#000"/></radialGradient>
<ellipse class="c1" cx="22%" cy="24%" rx="34%" ry="20%" fill="url(#gi)"/>
<ellipse class="c2" cx="78%" cy="58%" rx="40%" ry="24%" fill="url(#gi)"/>
<ellipse class="c3" cx="36%" cy="86%" rx="30%" ry="16%" fill="url(#gi)"/>
${glints(TW, t)}`,
  working: `
<linearGradient id="gw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".7" stop-color="#404040"/><stop offset=".93" stop-color="#e0e0e0"/><stop offset="1" stop-color="#000"/></linearGradient>
<rect class="band" width="100%" height="38%" fill="url(#gw)"/>
${glints(SP, t)}`,
  waiting: `
<radialGradient id="gq"><stop offset="0" stop-color="#ececec"/><stop offset=".55" stop-color="#505050"/><stop offset="1" stop-color="#000"/></radialGradient>
<ellipse class="pool" cx="50%" cy="100%" rx="70%" ry="34%" fill="url(#gq)"/>
<radialGradient id="gr"><stop offset=".86" stop-color="#000"/><stop offset=".93" stop-color="#c8c8c8"/><stop offset="1" stop-color="#000"/></radialGradient>
${RIPPLE.map(([r, a], k) => `<ellipse class="rp" cx="50%" cy="100%" rx="${r}%" ry="${r}%" fill="url(#gr)" fill-opacity="${a}" style="animation-delay:${(k * 0.1 - t).toFixed(2)}s"/>`).join('')}`,
  error: `
<linearGradient id="ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a7a7a"/><stop offset="1" stop-color="#000"/></linearGradient>
<rect class="fault" width="100%" height="30%" fill="url(#ge)"/>`,
})

// December snow: slow snowfall of near-white cells, 1 Dec to 6 Jan. As the
// dot-matrix rain effects do it, every flake sits on a whole cell and falls one row at a time, in groups that each
// keep their own pace, so the fall never moves as one sheet: far flakes dim and slow, near ones bright and quicker, with
// a dim cell above them; some groups sway a cell sideways now and then. Every group steps on one shared quarter
// second, so the snow adds at most four repaints a second however many groups fall. Snow is weather, not a state: it
// is drawn above the redraw, so a state change never blinks it out.
// [seconds per row, brightness, flakes on a 2400 by 2000 tile, seed, trail, sway period or 0]
const SNOW = [[0.75, 0.3, 50, 41, 0, 0], [1, 0.38, 50, 42, 0, 0], [0.5, 0.55, 34, 43, 0, 3], [0.75, 0.62, 34, 44, 0, 2.5], [0.25, 0.9, 18, 45, 1, 3.5], [0.5, 0.95, 14, 46, 1, 0]]
// A flake is a cell drawn straight, not lit through a mask: a full-window mask for the snow doubled the cost of every
// repaint. Each depth's flakes are one path, drawn again a pixel down and right as its shadow in light mode.
const cell = (x, y) => `M${x} ${y}h6v6h-6zM${x} ${y - 2000}h6v6h-6z`
const snowLayer = () => '<defs>' + SNOW.map(([, , n, seed, trail], k) => {
  const f = scatter(n, seed).map(([x, y]) => [Math.floor(x * 300) * 8 + 1, Math.floor(y * 250) * 8 + 1])
  return `<path id="f${k}" d="${f.map(([x, y]) => cell(x, y)).join('')}"/>` + (trail ? `<path id="r${k}" d="${f.map(([x, y]) => cell(x, y - 8)).join('')}"/>` : '')
}).join('') + '</defs>' + SNOW.map(([, a, , , trail, sway], k) => {
  const body = `<use href="#f${k}" class="snowsh" transform="translate(1 1)"/><use href="#f${k}" class="snow" fill-opacity="${a}"/>` +
    (trail ? `<use href="#r${k}" class="snow" fill-opacity="${+(a * 0.42).toFixed(2)}"/>` : '')
  return `<g class="sn sn${k}">${sway ? `<g class="sw sw${k}">${body}</g>` : body}</g>`
}).join('')
const snowMotion = (t) => SNOW.map(([step, , , , , sway], k) =>
  `.sn${k}{animation:fall ${sec(step * 250)} steps(250) -${sec(t)} infinite}` +
  (sway ? `.sw${k}{animation:sway ${sec(sway)} steps(1,end) -${sec(t)} infinite}` : '')).join('') +
  '@keyframes fall{from{transform:translateY(0)}to{transform:translateY(2000px)}}@keyframes sway{0%{transform:translateX(0)}50%{transform:translateX(8px)}}'

// The redraw (a slanted bar reads as a slide wipe; on a dot matrix every change lands in whole cells): the
// cells switch from the old picture to the new in eight scattered groups, as dot-matrix loaders scramble between
// states. Each group is a pattern of whole 8 px cells on a 128 px tile, so its cells sit exactly on the panel's grid.
const GROUPS = 8
const OUT = [5, 2, 7, 0, 3, 6, 1, 4]
const QUADS = (() => {
  const order = scatter(256, 29).map(([r], i) => [r, i]).sort((x, y) => x[0] - y[0]).map(([, i]) => i)
  return Array.from({ length: GROUPS }, (_, g) => order.filter((_, k) => k % GROUPS === g)
    .map((i) => `<rect x="${(i % 16) * 8}" y="${Math.floor(i / 16) * 8}" width="8" height="8"/>`).join(''))
})()
const quads = QUADS.map((r, g) => `<pattern id="q${g}" width="128" height="128" patternUnits="userSpaceOnUse"><g fill="#fff">${r}</g></pattern>`).join('')

// A change comes tens of times a day, so its redraw is no slower than the 0.7 s fade it replaced; a screen that comes on
// (a new session, a new colour) lights more slowly. Every looping part keeps time with the wall clock (`t`, the moment
// the state changed), so the old picture under the redraw goes on from where the last drawing left it. Stepped like an
// LCD; nothing flashes faster than twice a second; a reader who asks for less motion gets each state still, at rest.
const motion = (boot, t, e, snow) => {
  const dt = boot ? 0.1 : 0.08, end = boot ? 2 * GROUPS * dt : GROUPS * dt
  // A drawing made `e` s after the change (the app drew it again: a reattach, a switch back) starts its one-shot parts
  // that far along, so a redraw or a power-on plays once, when it happens, and never again.
  const lag = e ? ` -${sec(e)}` : ''
  return `
${Array.from({ length: GROUPS }, (_, g) => `.g${g}{animation:gone ${sec((g + 1) * dt)} steps(1,end)${lag} both}`).join('\n')}
@keyframes gone{to{visibility:hidden}}
${boot ? Array.from({ length: GROUPS }, (_, g) => `.h${g}{animation:gone ${sec((GROUPS + OUT[g] + 1) * dt)} steps(1,end)${lag} both}`).join('\n') : ''}
.done{display:none;animation:done ${sec(end)} step-end${lag} both}
@keyframes done{from{display:inline}to{display:none}}
.c1{animation:d1 29s steps(58) -${sec(t)} infinite alternate}
.c2{animation:d2 37s steps(74) -${sec(t)} infinite alternate}
.c3{animation:d3 33s steps(66) -${sec(t)} infinite alternate}
@keyframes d1{to{transform:translate(30%,12%)}}
@keyframes d2{to{transform:translate(-34%,-18%)}}
@keyframes d3{to{transform:translate(28%,-10%)}}
.arm{fill:#7a7a7a}.flood{fill-opacity:var(--floodA)}
${glintMotion(TW)}
.band{transform:translateY(44%);animation:sweep 2.8s steps(56) -${sec(t)} infinite}
@keyframes sweep{from{transform:translateY(-38%)}to{transform:translateY(100%)}}
${glintMotion(SP)}
.pool{transform-origin:50% 100%;animation:breathe 3.6s steps(18) -${sec(t)} infinite alternate}
@keyframes breathe{from{transform:scale(.82);opacity:.55}to{transform:scale(1.08);opacity:1}}
.rp{opacity:0;animation:rp 1.4s steps(1,end) infinite}
@keyframes rp{0%{opacity:1}7.142857%{opacity:.4}14.285714%{opacity:0}100%{opacity:0}}
.fault{animation:fault 1.3s steps(1,end) ${sec(end * 0.8 - e)} both}
@keyframes fault{0%{opacity:0}25%{opacity:1}50%{opacity:0}75%{opacity:1}100%{opacity:1}}
@media (prefers-color-scheme: light){.arm{fill:#fff}}
${snow ? snowMotion(t) : ''}
@media (prefers-reduced-motion: reduce){*{animation:none!important}.sn{display:none}}`
}

// A session colour lights the idle panel in that colour; the bases match palettes.js through the same tintOf.
const inkOf = (s, hue, pair = null) => {
  if (s !== 'idle' || (pair ? !pair.g : hue === null)) return INK[s]
  const t = pair ? groundOf(pair.g) : tintOf(hue)
  return { dark: [t.dark.idle[0], t.dark.ghost, t.dark.lit], light: [t.light.idle[0], t.light.ghost, t.light.lit] }
}

// The new state's inks, and the old one's (p-prefixed) while it is redrawn.
// A pair's second colour lights the glints at rest, in the brand's own colour: gold on plum, lime on grey-black.
const glint = (a) => (a ? `;--gl:${a}` : '')
const vars = (s, p, hue, pair = null) => {
  const now = inkOf(s, hue, pair), was = p ? inkOf(p, hue, pair) : null
  const set = (m, sheen) => `--base:${now[m][0]};--ghost:${now[m][1]};--lit:${now[m][2]}` +
    (was ? `;--pbase:${was[m][0]};--pghost:${was[m][1]};--plit:${was[m][2]}` : '') + glint(s === 'idle' && pair ? pair.a : null) + `;--sheenA:${sheen};--floodA:${sheen === '.06' ? '.75' : '.6'};--snow:${m === 'dark' ? '#e4ebf2' : '#ffffff'};--snowsh:${m === 'dark' ? 'transparent' : '#3c4652'}`
  return `svg{${set('dark', '.06')}}@media (prefers-color-scheme: light){svg{${set('light', '.28')}}}`
}

const CELL = (cls) => `<rect class="${cls}" x="1" y="1" width="6" height="6" rx="1.2"/>`
// A cell every 8 px: a 6 px square with softened corners, as on a dot-matrix panel. A fault's lit cells sit on a
// checker, so it reads by its pattern as well as its colour.
const cells = (id, cls, checker = false) => checker
  ? `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse">${CELL(cls)}<rect class="${cls}" x="9" y="9" width="6" height="6" rx="1.2"/></pattern>`
  : `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse">${CELL(cls)}</pattern>`
const fullSize = 'width="100%" height="100%"'
const mask = (id, body) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" ${fullSize}>${body}</mask>`
const lit = (k, fillId) => `<g mask="url(#m-${k})"><rect ${fullSize} fill="url(#${fillId})"/></g>`

/** The whole ground for one state; `prev` is redrawn into it. `hue` is the session's colour, if it has one; `t` is the
 * moment the state changed, in seconds on the wall clock, so looping parts keep time from one drawing to the next; `e` is
 * how long ago that was when this drawing is made, so a drawing made again later does not replay the change; `snow` lets
 * December snow fall on the panel. */
export function lcdScene(state, prev = null, hue = null, t = 0, e = 0, snow = false, pair = null) {
  const s = STATES.includes(state) ? state : 'idle'
  const p = prev && prev !== s && STATES.includes(prev) ? prev : null
  const m = masks(t + e)
  if (p === 'error') m.error = m.error.replace('class="fault"', 'class="held"')
  const defs = [s, p].filter(Boolean).map((k) => mask(`m-${k}`, m[k])).join('') +
    cells('p-ghost', 'ghost') + cells('p-lit', 'lit', s === 'error') +
    (p ? cells('p-pghost', 'pghost') + cells('p-plit', 'plit', p === 'error') : '') + quads +
    // The cells still to be redrawn: each group drops out of the cover at its own step.
    mask('m-out', Array.from({ length: GROUPS }, (_, g) => `<rect class="g${g}" ${fullSize} fill="url(#q${g})"/>`).join('')) +
    (p ? '' : mask('m-in', Array.from({ length: GROUPS }, (_, g) => `<rect class="h${g}" ${fullSize} fill="url(#q${g})"/>`).join(''))) +
    // The words sit in the middle of the window: the cells there light at two thirds, the margins at full.
    `<linearGradient id="g-read"><stop offset=".12" stop-color="#fff"/><stop offset=".3" stop-color="#a8a8a8"/><stop offset=".7" stop-color="#a8a8a8"/><stop offset=".88" stop-color="#fff"/></linearGradient>` +
    mask('m-read', `<rect ${fullSize} fill="url(#g-read)"/>`) + '' +
    // The panel's glass catches the room's light at the top left.
    `<radialGradient id="g-sheen" cx="0" cy="0" r="1.1"><stop offset="0" class="sheen"/><stop offset="1" class="sheen0"/></radialGradient>`
  const ground = (pre) => `<rect class="${pre}base" ${fullSize}/><rect ${fullSize} fill="url(#p-${pre}ghost)"/>`
  const read = (body) => `<g mask="url(#m-read)">${body}</g>`
  // The new state draws as it will stay; the old state (or, for a screen coming on, the unlit panel) covers the cells not
  // yet redrawn. Once the redraw is over the cover is hidden, so nothing is left nested over the motion.
  const cover = p ? ground('p') + read(lit(p, 'p-plit')) : ground('')
  // With a second colour, the glints at rest are drawn again on top in it, on the same cells and clock.
  const two = s === 'idle' && !!pair?.a
  return `<svg xmlns="http://www.w3.org/2000/svg" ${fullSize}><style>${vars(s, p, hue, pair)}` +
    `.base{fill:var(--base)}.ghost{fill:var(--ghost)}.lit{fill:var(--lit)}.snow{fill:var(--snow)}.snowsh{fill:var(--snowsh);fill-opacity:.4}.pbase{fill:var(--pbase)}.pghost{fill:var(--pghost)}.plit{fill:var(--plit)}.gl{fill:var(--gl)}.gla{fill:var(--gl);fill-opacity:.5}` +
    `.sheen{stop-color:#fff;stop-opacity:var(--sheenA)}.sheen0{stop-color:#fff;stop-opacity:0}${motion(!p, t + e, e, snow)}</style><defs>${defs}</defs>` +
    ground('') + read(lit(s, 'p-lit')) + (two ? glints(TW, t + e, 'class="gl"', 'class="gla"') : '') +
    (p ? '' : `<g class="done" mask="url(#m-in)">${read(`<rect class="flood" ${fullSize} fill="url(#p-lit)"/>`)}</g>`) +
    `<g class="done" mask="url(#m-out)">${cover}</g>` + (snow ? snowLayer() : '') +
    `<rect ${fullSize} fill="url(#g-sheen)"/></svg>`
}

/** What the ground says for a reader that cannot see it. */
export function sceneAlt(state) {
  return state === 'working' ? 'Screen: working' : state === 'waiting' ? 'Screen: waiting for you' : state === 'error' ? 'Screen: the last turn failed' : 'Screen: idle'
}
