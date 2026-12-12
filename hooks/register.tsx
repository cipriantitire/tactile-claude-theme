import type { EngineInterface, Register, ThemeColors, ThemeSetArgs, ThemeStyle } from 'claude-code'
import type { Look, ScreenState } from '../types'
import { makeColors } from './make-colors.js'
import { ROLES, screenPalette } from './palettes.js'
import { lcdScene, sceneAlt } from './scene.js'
import { hexOfValue, hueOfValue, projectColour } from './tint.js'
import { glassFill } from './glass.js'
import { inSeason, snowCap } from './snow.js'

// Sleek, rounded at Claude's own radius, on an LCD whose backlight reacts to what the session is doing. The look is data
// the app draws itself: no message, prompt or tool row is drawn by this mod, so your own rows (pictures included) stay
// the app's, and nothing is rebuilt per row.

// Bubbles: the kit's two finishes. Aluminium is light, Graphite dark; ink is the accent, as in the kit.
const finishes = makeColors({
  label: 'Tactile',
  roles: ROLES,
  light: {
    roles: { accent: { seed: '#1b1c1e', stops: { 800: '#1b1c1e' }, fillShade: 800 }, success: { seed: '#3fa34d', fillShade: 600 }, pro: { seed: '#c6f3ea', stops: { 600: '#00544a' }, fillShade: 600 } },
    gray: { anchors: { 'surface-0': '#cbcac4', 'surface-1': '#f1f1ee', 'surface-2': '#f8f8f6', 'text-primary': '#1b1c1e', 'text-secondary': '#3c3e42', 'text-muted': '#505256' } },
  },
  dark: {
    roles: { accent: { seed: '#a6a7a9', stops: { 50: '#efede8' }, fillShade: 50 }, success: { seed: '#3fa34d', stops: { 400: '#62c46f' } }, danger: { seed: '#d93a2b', stops: { 400: '#ec6356', 450: '#e24b3d' } } },
    gray: { anchors: { 'surface-0': '#0f1012', 'surface-1': '#2c2d30', 'surface-2': '#303134', 'surface-3': '#303134', 'text-primary': '#f7f5f0', 'text-secondary': '#cbcac6', 'text-muted': '#a6a7a9' } },
  },
})

type Plates = { light: Record<string, `#${string}`>; dark: Record<string, `#${string}`> }
const withPlates = (c: ThemeColors, b: Plates): ThemeColors => ({
  ...c, inputs: { light: { ...c.inputs.light, ...b.light }, dark: { ...c.inputs.dark, ...b.dark } },
})

// Your words sit on the other finish: an Aluminium key in the Graphite window, a Graphite key in the Aluminium one.
// Replies are a plate one step above the page (#2c2d30 dark, #f1f1ee light, sampled from the app): raised, never a well.
const BUBBLES: Plates = {
  light: { 'bg-user-message': '#2a2b2e', 'text-user-message': '#f4f3ef', 'bg-assistant-message': '#fcfcfa', 'text-assistant-message': '#1b1c1e' },
  dark: { 'bg-user-message': '#d3d2cc', 'text-user-message': '#1b1c1e', 'bg-assistant-message': '#38393d', 'text-assistant-message': '#f4f2ed' },
}

// Claude's own corner, 12 points (the message box and cards); the kit's panel radius too.
const R = 12
// One lamp above left: every shadow falls down and to the right.
const DROP = { x: 1, y: 2, blur: 6, color: '#00000038' } as const
const STYLE: ThemeStyle = {
  UserMessage: { backgroundColor: 'bg-user-message', color: 'text-user-message', radius: R, paddingX: 14, paddingY: 10, shadow: DROP },
  AssistantMessage: { backgroundColor: 'bg-assistant-message', color: 'text-assistant-message', radius: R, paddingX: 16, paddingY: 12, borderColor: 'border', borderWidth: 1, shadow: DROP },
  ToolUse: { color: 'text-secondary' },
}
// On the screen, glass plates: yours a lit plate with the lamp's light on its rim, Claude's clear glass
// over the frosted dots. The app paints a plate's backgroundColor under its words when they fall under 3:1 on any colour of
// the drawing, and the white rim always trips that for light words: your plate names its own body colour, so that paint
// never shows; Claude's clear plate names a black too faint to see (the word transparent drops the whole plate), since
// its words sit on the frosted panel as the app's own text
// does (a solid colour there draws a square grey box inside the glass).
const GLASS: ThemeStyle = {
  UserMessage: { fill: glassFill('bg-user-message'), backgroundColor: 'bg-user-message', color: 'text-user-message', radius: R, paddingX: 14, paddingY: 10, shadow: DROP },
  AssistantMessage: { fill: glassFill(null), backgroundColor: 'rgba(0,0,0,0.01)', color: 'text-assistant-message', radius: R, paddingX: 16, paddingY: 12, shadow: 'none' },
  ToolUse: { color: 'text-secondary' },
}

// Glass plates are built and tested but off by default: the screen keeps its flat plates.
const GLASS_ON = false

const LOOKS: readonly Look[] = ['bubbles', 'screen', 'both', 'off']
const isLook = (v: unknown): v is Look => LOOKS.includes(v as Look)
type Shown = Exclude<Look, 'off'>
// Each session keeps its own look with its conversation; a session with none takes the default new sessions start with.
const HERE = { plugin: 'tactile-themes', key: 'look' } as const
const DEFAULT = 'look-v1'
let look: Look = 'screen'
const shows = () => look === 'screen' || look === 'both'
// One colour per session, so sessions tell apart at a glance: your own pick (mint, ice, lilac or a hex),
// else the project's own accent, brand or primary CSS colour, else none (the neutral screen). Two colours make a pair, the
// screen's and its accents' (/look plum gold, /look dark lime): "dark" leaves the screen untinted, "project" borrows.
const COLOR = { plugin: 'tactile-themes', key: 'color' } as const
const PROJECT_FILE = '.claude/tactile-look.json'
// The project's style sheets and design notes, read only for a colour value; nothing leaves the machine.
const STYLE_FILES = ['src/styles/design-tokens.css', 'src/styles/tokens.css', 'src/app/globals.css', 'app/globals.css', 'src/styles/globals.css', 'styles/globals.css', 'src/index.css', 'tokens.css', 'DESIGN.md']
let colour: string | null = null
// December snow is on in season unless a session turns it off (/look snow off).
const SNOWKEY = { plugin: 'tactile-themes', key: 'snow' } as const
let snowOff = false
let projHue: number | null = null
let projHex: string | null = null
// Where the project colour came from, said back by /look so a session shows which file and CSS variable it borrowed.
let projFrom = ''
const words = () => (colour ?? 'project').split(' ') as [string, string?]
const hue = () => { const w = words()[0]; return w === 'project' ? projHue : w === 'dark' ? null : hueOfValue(w) }
// A pair carries each colour exactly as the brand writes it (#rrggbb), "dark" for an untinted screen.
type Pair = { g: string | null; a: string | null }
const hexOfWord = (w: string) => (w === 'project' ? projHex : w === 'dark' ? null : hexOfValue(w))
const pair = (): Pair | null => { const [g, a] = words(); return a === undefined ? null : { g: hexOfWord(g), a: hexOfWord(a) } }
const nameOf = (w: string) => (w !== 'project' ? w : projHue === null ? 'no colour' : `the project colour (${projFrom})`)
const colourName = () => { const [g, a] = words(); return a === undefined ? nameOf(g) : `${nameOf(g)} with ${nameOf(a)} accents` }
const isColour = (w: string) => w === 'project' || w === 'dark' || hueOfValue(w) !== null
// What the session is doing, as the screen look shows it. A main-loop turn that died on an error holds the fault
// until the session is busy again.
let state: ScreenState = 'idle'
let prev: ScreenState | null = null
let failed = false
// When the screen last changed, in centiseconds (wrapping every 11 days): a resend keeps it, so a reattached window
// gets the same drawing back and does not redraw.
let stamp = 0
const restamp = async ($: EngineInterface) => { stamp = Math.round((await $.clock.now().catch(() => 0)) / 10) % 1e8 }

/** The whole look. The screen's colours are the state's backlight, and its live dot-matrix panel lights in the state's pattern. */
export function lookOf(l: Shown, s: ScreenState, from: ScreenState | null = null, gh: number | null = null, glass = true, t = 0, ns = false, pr: Pair | null = null): ThemeSetArgs {
  if (l === 'bubbles') return { colors: withPlates(finishes.theme, BUBBLES), style: STYLE }
  const p = screenPalette(s, gh, pr)
  const tint = pr ? (pr.g ? `-g${pr.g.slice(1)}` : '') + (pr.a ? `-a${pr.a.slice(1)}` : '') : gh === null ? '' : `-h${gh}`
  // The scene's name carries the state, so the app asks for a new drawing on each change. The panels are frosted glass over
  // the screen, light enough that the dots still read through it (at blur 14 they don't).
  // The name also carries the moment it changed (centiseconds), so the drawing keeps its loops in time with the last one.
  const scene = (from && from !== s ? `lcd-${s}-from-${from}` : `lcd-${s}`) + tint + (t ? `-t${t}` : '') + (ns ? '-ns' : '')
  return { colors: withPlates(p.theme, l === 'both' ? BUBBLES : p.plates), style: glass ? GLASS : STYLE, backdrop: { scene, glass: { blur: 2, opacity: 0.45 } } }
}

async function paint($: EngineInterface) {
  if (look === 'off') return
  const problems = look === 'bubbles' ? finishes.problems : screenPalette(state, hue(), pair()).problems
  const unpainted = problems.find((line) => line.startsWith("Desktop won't paint"))
  if (unpainted !== undefined) $.ui.toast(unpainted)
  // A build that refuses the glass still gets flat plates on the screen, and one that refuses style or a ground the colours.
  const args = lookOf(look, state, prev, hue(), GLASS_ON, stamp, snowOff, pair())
  const r = await $.theme.set(args)
    .then((x) => (x.isDrawn ? x : Promise.reject(x)))
    .catch(() => $.theme.set(lookOf(look as Shown, state, prev, hue(), false, stamp, snowOff, pair())))
    .catch(() => $.theme.set({ colors: args.colors! }))
  $.ui.status(r.isDrawn ? undefined : r.reason)
}

/** A new state repaints only the looks that show it, and only when it changed. */
async function show($: EngineInterface, s: ScreenState) {
  if (s === state) return
  prev = state
  state = s
  if (!shows()) return
  await restamp($)
  await paint($)
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const own = (await $.state.get(HERE).catch(() => undefined))?.value
    const kept = await $.store.get(DEFAULT).catch(() => undefined)
    // The default: the screen look's own plates on the frosted dot-matrix screen.
    look = isLook(own) ? own : isLook(kept) ? kept : 'screen'
    snowOff = (await $.state.get(SNOWKEY).catch(() => undefined))?.value === false
    const mine = (await $.state.get(COLOR).catch(() => undefined))?.value
    const pairWords = typeof mine === 'string' ? mine.split(' ') : []
    colour = pairWords.length > 0 && pairWords.length <= 2 && pairWords.every(isColour) && mine !== 'project' ? (mine as string) : null
    // A project names its colour in .claude/tactile-look.json ({ "color": "#hex" }); else the first style file that holds
    // a colour wins; a missing file is no colour.
    const ownColour = await $.fs.read(PROJECT_FILE).then((t) => String(JSON.parse(String(t))?.color ?? '')).catch(() => '')
    const named = hueOfValue(ownColour)
    const texts = named === null ? await Promise.all(STYLE_FILES.map((f) => $.fs.read(f).catch(() => ''))) : []
    const found = texts.map((t, i) => ({ c: projectColour(String(t)), f: STYLE_FILES[i] })).find((x) => x.c !== null)
    projHue = named ?? found?.c?.hue ?? null
    projHex = named !== null ? hexOfValue(ownColour) : found?.c?.hex ?? null
    projFrom = named !== null ? PROJECT_FILE : found ? `${found.c!.name} in ${found.f}` : ''
    // An off session sends nothing: a clear here would wipe another mod's theme on every start.
    await restamp($)
    await paint($)
    await $.command.register({ name: 'look', description: 'The Tactile look for this session: screen, bubbles, both or off, and its colour', argumentHint: 'screen|bubbles|both|off, mint|ice|lilac|plum|gold|lime|project|#hex (two for a screen and its accents, dark for none), snow on|off, or default <look>' })
    return next(e)
  })

  // The app's window joined after the look was sent (a resume, a phone): send it again for that window.
  on('session.attach', async ($, e, next) => {
    if (e.surface === 'desktop' || e.surface === 'mobile') await paint($)
    return next(e)
  })

  // Answers this mod's own /look (the matcher narrows the hook to it): it sets this mod's look and colour and nothing
  // else, no permission, mode or Remote Control setting.
  on('command.run', { command: 'look' }, async ($, e) => {
    const words = (e.args ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean)
    const [first, second] = words
    const kept = await $.store.get(DEFAULT).catch(() => undefined)
    const def: Look = isLook(kept) ? kept : 'screen'
    if (first === 'default') {
      if (!isLook(second)) return { text: `New sessions start with ${def}. Type /look default screen, bubbles, both or off.` }
      await $.store.set(DEFAULT, second)
      return { text: `New sessions start with ${second}. This one stays ${look}.` }
    }
    if (first === 'snow') {
      if (second !== 'on' && second !== 'off') return { text: `Snow: ${snowOff ? 'off' : 'on'} for this session, 1 Dec to 6 Jan. Type /look snow off or /look snow on.` }
      snowOff = second === 'off'
      await $.state.set(SNOWKEY, !snowOff, { lasts: 'transcript' }).catch(() => undefined)
      if (shows()) { await restamp($); await paint($) }
      return { text: `Snow: ${second} for this session.` }
    }
    const want = words.find(isLook)
    const pair = words.filter(isColour).slice(0, 2)
    const tint = pair.length ? pair.join(' ') : undefined
    if (!want && !tint) return { text: `This session: ${look}, ${colourName()}. New sessions: ${def}. Type /look off, /look lilac, /look project or /look default off.` }
    if (tint) {
      colour = tint === 'project' ? null : tint
      await $.state.set(COLOR, tint, { lasts: 'transcript' }).catch(() => undefined)
    }
    // A colour lives on the screen, so picking one turns the screen on where it was off or bubbles.
    const chosen = want ?? (shows() ? look : 'screen')
    look = chosen
    // A new look or colour comes on as a screen does, not as a redraw from the last state.
    prev = null
    await $.state.set(HERE, chosen, { lasts: 'transcript' }).catch(() => undefined)
    if (chosen === 'off') {
      await $.theme.clear()
      $.ui.status(undefined)
      return { text: 'This session: off.' }
    }
    await restamp($)
    await paint($)
    return { text: chosen === 'bubbles' ? 'This session: bubbles.' : `This session: ${chosen}, ${colourName()}.` }
  })

  // The screen follows what the engine says the session is doing: busy, waiting on you (a permission, a question,
  // a dialog) or idle. Observe only: a failed repaint never stands in the session's way.
  on('turn.complete', async ($, e, next) => {
    if (!e.agentId) failed = e.reason === 'error'
    if (failed) await show($, 'error').catch(() => undefined)
    return next(e)
  })
  on('session.state', async ($, e, next) => {
    if (e.status === 'busy') failed = false
    await show($, e.status === 'busy' ? 'working' : e.status === 'waiting' ? 'waiting' : failed ? 'error' : 'idle').catch(() => undefined)
    return next(e)
  })

  // The ground: the dot-matrix panel in the state its scene names. Redrawn only when the state changes.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const m = /^lcd-(idle|working|waiting|error)(?:-from-(idle|working|waiting|error))?(?:-h(\d{1,3}))?(?:-g([0-9a-f]{6}))?(?:-a([0-9a-f]{6}))?(?:-t(\d{1,8}))?(-ns)?$/.exec(String(e.props.scene ?? ''))
    if (e.props.plugin !== 'tactile-themes' || !m || (e.surface !== 'desktop' && e.surface !== 'mobile')) return next(e)
    const { Svg } = $.ui.resolve(e)
    const s = m[1] as ScreenState
    // How long ago the change was (centiseconds, wrapping as the stamp does): a window drawing this scene again later, as
    // when you switch back to the session, gets it settled, not the power-on or the redraw a second time.
    const at = Number(m[6] ?? 0)
    const now = await $.clock.now().catch(() => null)
    const late = now === null || !at ? 0 : ((((Math.round(now / 10) - at) % 1e8) + 1e8) % 1e8) / 100
    const snow = !m[7] && now !== null && inSeason(now)
    const gh = m[3] === undefined ? null : Number(m[3]) % 360
    return <Svg isInteractive source={lcdScene(s, (m[2] as ScreenState | undefined) ?? null, gh, at / 100, late, snow, m[4] || m[5] ? { g: m[4] ? `#${m[4]}` : null, a: m[5] ? `#${m[5]}` : null } : null)} alt={sceneAlt(s)} />
  })

  // December: a cap of snow at the foot of the band above the reply box, on the desktop app. It yields to a survey and
  // leaves the band to the app when the look is off. The app draws the band as a card with its own padding and clips a
  // row to it, so the row takes one cell and the drawing hangs past it into that padding, its foot on the card's edge
  // (a 30 px row left the padding under the cap and it floated).
  // shortcut: one cell is a guess at the padding in pixels, which the types don't give; recheck if the app's band changes.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.plugin !== 'tactile-themes' || e.surface !== 'desktop' || look === 'off' || snowOff || e.props.hasSurvey) return next(e)
    const now = await $.clock.now().catch(() => null)
    if (now === null || !inSeason(now)) return next(e)
    const { Box, Svg } = $.ui.resolve(e)
    return (
      <Box width="100%" height={1}>
        <Box position="absolute" top={0} left={0} right={0}><Svg source={snowCap()} alt="Snow on the reply box" height={30} /></Box>
      </Box>
    )
  })

  // The cap hangs into the card's foot, so its row goes last in the band, under any other plugin's.
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    const rows = e.props.rows
    if (!rows.some((r) => r.plugin === 'tactile-themes')) return next(e)
    return next({ ...e, props: { ...e.props, rows: [...rows.filter((r) => r.plugin !== 'tactile-themes'), ...rows.filter((r) => r.plugin === 'tactile-themes')] } })
  })
}