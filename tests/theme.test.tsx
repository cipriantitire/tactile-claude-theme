import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'
import { lookOf } from '../hooks/register.tsx'
type On = Parameters<TestBody>[1]
type Engine = Parameters<TestBody>[0]

type Set = { colors?: { inputs: { light?: Record<string, string>; dark?: Record<string, string> } }; style?: Record<string, { radius?: unknown }>; backdrop?: { vector?: unknown; scene?: unknown } }

// `here` is the session's own look and colour, kept with its conversation; `stored` is what every session shares (the
// default); `files` is the project's folder (a missing file rejects, as on disk).
type Here = { look?: unknown; color?: unknown; snow?: unknown; clears?: number; files?: Record<string, string>; now?: number }
const engine = (on: On, sets: Set[], toasts: string[], stored: Record<string, unknown> = {}, here: Here = {}) => {
  on('theme.set', (_, e) => { sets.push(e as Set); return { value: { isDrawn: true, requestId: 'theme' } } })
  on('theme.clear', () => { here.clears = (here.clears ?? 0) + 1; return { value: { isDrawn: false, reason: 'cleared' } } })
  const key = (e: unknown) => (e as { key: 'look' | 'color' | 'snow' }).key
  on('state.get', (_, e) => ({ value: here[key(e)] === undefined ? {} : { value: here[key(e)], version: 1 } }) as never)
  on('state.set', (_, e) => { here[key(e)] = (e as { value: unknown }).value; return { value: { version: 2 } } as never })
  on('fs.read', (_, e) => {
    const path = String(e.path).replaceAll('\\', '/')
    const text = Object.entries(here.files ?? {}).find(([f]) => path.endsWith(f))?.[1]
    if (text === undefined) throw new Error('ENOENT: ' + e.path)
    return { value: text }
  })
  on('ui.toast', (_, e) => { toasts.push(String((e as { text?: unknown }).text ?? e)); return { value: undefined } })
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: here.now ?? 0 }))
  on('store.get', (_, e) => ({ value: stored[(e as { key: string }).key] }))
  on('store.set', (_, e) => { stored[(e as { key: string }).key] = (e as { value: unknown }).value; return { value: undefined } })
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('session.attach', (_, e) => ({ clientId: e.clientId }) as never)
}
const start = ($: Engine) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const blocking = (toasts: string[]) => toasts.filter((t) => t.startsWith("Desktop won't paint"))
const reply = (s: Set | undefined) => s?.colors?.inputs.dark?.['bg-assistant-message']

test('bubbles: both messages take Claude\'s 12 point corner, the colours paint, and no ground is sent', async ($, on) => {
  const sets: Set[] = [], toasts: string[] = []
  engine(on, sets, toasts, { 'look-v1': 'bubbles' })
  await start($)
  const s = sets.at(-1)!
  expect(s.style?.UserMessage?.radius).toBe(12)
  expect(s.style?.AssistantMessage?.radius).toBe(12)
  expect(s.backdrop).toBeUndefined()
  expect(s.colors?.inputs.dark?.['bg-user-message']).toBe('#d3d2cc')
  expect(blocking(toasts)).toEqual([])
})

test('the default: the screen look on the live dot-matrix scene named by its state; the choice is kept', async ($, on) => {
  const sets: Set[] = [], toasts: string[] = [], stored: Record<string, unknown> = {}
  engine(on, sets, toasts, stored)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle')
  expect(sets.at(-1)?.colors?.inputs.dark?.['bg-user-message']).toBe('#a9e6d6')
  for (const look of ['screen', 'both'] as const) {
    const r = await $.command.run({ command: 'look', args: look } as never)
    expect(String((r as { text?: unknown }).text)).toBe(`This session: ${look}, no colour.`)
    expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle')
  }
  expect(blocking(toasts)).toEqual([])
})

test('a look typed in one session stays in that session: other sessions keep the default', async ($, on) => {
  const sets: Set[] = [], stored: Record<string, unknown> = { 'look-v1': 'screen' }, here: { look?: unknown } = {}
  engine(on, sets, [], stored, here)
  await start($)
  await $.command.run({ command: 'look', args: 'bubbles' } as never)
  expect(here.look).toBe('bubbles')
  expect(stored['look-v1']).toBe('screen')
  const r = await $.command.run({ command: 'look', args: 'default off' } as never)
  expect(String((r as { text?: unknown }).text)).toBe('New sessions start with off. This one stays bubbles.')
  expect(stored['look-v1']).toBe('off')
  expect(here.look).toBe('bubbles')
})

test('a session kept as bubbles starts as bubbles whatever the default', async ($, on) => {
  const sets: Set[] = []
  engine(on, sets, [], { 'look-v1': 'off' }, { look: 'bubbles' })
  await start($)
  expect(sets.at(-1)?.colors?.inputs.dark?.['bg-user-message']).toBe('#d3d2cc')
})

test('off: a session kept off sends nothing at start, and /look off clears once and then stays quiet', async ($, on) => {
  const sets: Set[] = [], here: { look?: unknown; clears?: number } = { look: 'off' }
  engine(on, sets, [], {}, here)
  await start($)
  expect(sets.length).toBe(0)
  expect(here.clears ?? 0).toBe(0)
  await $.command.run({ command: 'look', args: 'screen' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle')
  const before = sets.length
  await $.command.run({ command: 'look', args: 'off' } as never)
  expect(here.clears).toBe(1)
  await $.session.state({ status: 'busy' } as never)
  await $.session.state({ status: 'idle' } as never)
  await $.session.attach({ surface: 'desktop', clientId: 'desktop:default' } as never)
  expect(sets.length).toBe(before)
})

test('the screen look takes each state\'s light: working, waiting on you, idle, and a failed turn until the next one', async ($, on) => {
  const sets: Set[] = [], toasts: string[] = []
  engine(on, sets, toasts, { 'look-v1': 'screen' })
  const state = (status: 'busy' | 'waiting' | 'idle', waitingFor?: string) => $.session.state({ status, ...(waitingFor ? { waitingFor } : {}) } as never)
  await start($)
  expect(reply(sets.at(-1))).toBe('#181c20')
  await state('busy')
  expect(reply(sets.at(-1))).toBe('#0d331e')
  await state('waiting', 'permission prompt')
  expect(reply(sets.at(-1))).toBe('#24220e')
  await state('busy')
  await $.turn.complete({ turnId: 't1', reason: 'answer', answer: '', durationMs: 1, isAborted: false } as never)
  await state('idle')
  expect(reply(sets.at(-1))).toBe('#181c20')
  await state('busy')
  await $.turn.complete({ turnId: 't2', reason: 'error', answer: '', durationMs: 1, isAborted: false } as never)
  await state('idle')
  expect(reply(sets.at(-1))).toBe('#2c1414')
  const before = sets.length
  await state('idle')
  expect(sets.length).toBe(before)
  expect(blocking(toasts)).toEqual([])
})

test('bubbles never repaints for a state change', async ($, on) => {
  const sets: Set[] = []
  engine(on, sets, [], { 'look-v1': 'bubbles' })
  await start($)
  const before = sets.length
  await $.session.state({ status: 'busy' } as never)
  await $.session.state({ status: 'idle' } as never)
  expect(sets.length).toBe(before)
})

test('the mod draws no message, prompt or tool row: those stay the app\'s own, pictures and all', async ($, on) => {
  on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return <Text>app</Text> })
  for (const component of ['UserMessage', 'AssistantMessage', 'ToolUse', 'ToolGroup'] as const) {
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component, requestId: component, surface: 'desktop', props: {} } as never)
    expect((await ui.find({ type: 'Text', text: /app/ }))?.text).toBe('app')
    expect(await ui.findAll({ type: 'Svg' })).toEqual([])
    await ui.unmount()
  }
})

test('the scene draws the state its name carries, and the state change names the one it came from', async ($, on) => {
  const sets: Set[] = []
  engine(on, sets, [], { 'look-v1': 'both' })
  await start($)
  await $.session.state({ status: 'busy' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-working-from-idle')
  const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-working-from-idle', plugin: 'tactile-themes', glass: { blur: 0, opacity: 0.45 } } } as never)
  const svg = (await ui.findAll({ type: 'Svg' }))[0]?.props as { alt?: string; source?: string } | undefined
  expect(svg?.alt).toBe('Screen: working')
  expect(svg?.source).toContain('class="band"')
  await ui.unmount()
})

test('a colour lights this session: the idle panel, the words and your plate take it, and it is kept with the session', async ($, on) => {
  const sets: Set[] = [], toasts: string[] = [], here: Here = {}
  engine(on, sets, toasts, {}, here)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle')
  const r = await $.command.run({ command: 'look', args: 'lilac' } as never)
  expect(String((r as { text?: unknown }).text)).toBe('This session: screen, lilac.')
  expect(here.color).toBe('lilac')
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h305')
  expect(sets.at(-1)?.colors?.inputs.dark?.['bg-user-message']).toBe('#dfc8fd')
  await $.session.state({ status: 'busy' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-working-from-idle-h305')
  expect(reply(sets.at(-1))).toBe('#0d331e')
  expect(blocking(toasts)).toEqual([])
})

test('a session with no colour of its own takes its project\'s accent colour; /look project goes back to it', async ($, on) => {
  const sets: Set[] = [], here: Here = { files: { 'src/styles/design-tokens.css': ':root {\n  --site-violet-rgb: 60 40 62;\n  --site-accent-rgb: 176 126 168;\n}' } }
  engine(on, sets, [], {}, here)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h332')
  await $.command.run({ command: 'look', args: 'ice' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h235')
  const r = await $.command.run({ command: 'look', args: 'project' } as never)
  expect(String((r as { text?: unknown }).text)).toBe('This session: screen, the project colour (--site-accent-rgb in src/styles/design-tokens.css).')
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h332')
})

test('two colours make a pair: the screen takes the first, your plate and the glints at rest the second, and the pair is kept', async ($, on) => {
  const sets: Set[] = [], here: Here = { files: { 'app/globals.css': ':root {\n  --live: #b8ff00;\n  --brand: var(--live);\n}' } }
  engine(on, sets, [], {}, here)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h127')
  // A grey-black screen with the project's lime on the accents.
  const r = await $.command.run({ command: 'look', args: 'dark project' } as never)
  expect(String((r as { text?: unknown }).text)).toMatch(/^This session: screen, dark with the project colour \(--brand in [\w/]*globals\.css\) accents\.$/)
  expect(here.color).toBe('dark project')
  expect(sets.at(-1)?.backdrop?.scene).toMatch(/^lcd-idle-ab8ff00(-t\d+)?$/)
  expect(sets.at(-1)?.colors?.inputs.dark?.['bg-user-message']).toBe('#b8ff00')
  // A plum screen with gold accents: the scene names both, and the plate turns gold.
  await $.command.run({ command: 'look', args: 'plum gold' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toMatch(/^lcd-idle-g3c283e-af4b625(-t\d+)?$/)
  expect(sets.at(-1)?.colors?.inputs.dark?.['bg-user-message']).toBe('#f4b625')
  expect(sets.at(-1)?.colors?.inputs.dark?.['surface-0'] ?? '#3c283e').toBe('#3c283e')
  // A resumed session keeps its pair.
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toMatch(/^lcd-idle-g3c283e-af4b625/)
})

test('the scene draws a pair: the glints at rest are drawn again in the accent, and a lone colour draws none', async ($, on) => {
  const draw = async (scene: string) => {
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene, plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
    const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
    await ui.unmount()
    return src
  }
  const pair = await draw('lcd-idle-g3c283e-af4b625')
  expect(pair).toContain('class="gl"')
  expect(pair).toContain('--gl:#f4b625')
  expect(pair).toContain('--base:#0c090c')
  expect(await draw('lcd-idle-ab8ff00')).toContain('--gl:#b8ff00')
  expect(await draw('lcd-idle-h305')).not.toContain('class="gl"')
  expect(await draw('lcd-working-g3c283e-af4b625')).not.toContain('class="gl"')
})

test('a colour turns the screen on where the session was on bubbles; a grey or unknown word changes nothing', async ($, on) => {
  const sets: Set[] = [], here: Here = { look: 'bubbles' }
  engine(on, sets, [], {}, here)
  await start($)
  const before = sets.length
  const r = await $.command.run({ command: 'look', args: '#d8d7d2' } as never)
  expect(String((r as { text?: unknown }).text)).toContain('This session: bubbles, no colour')
  expect(sets.length).toBe(before)
  await $.command.run({ command: 'look', args: 'mint' } as never)
  expect(here.look).toBe('screen')
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h170')
})

test('the scene draws the session colour its name carries', async ($, on) => {
  const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-idle-h305', plugin: 'tactile-themes', glass: { blur: 14, opacity: 0.5 } } } as never)
  const svg = (await ui.findAll({ type: 'Svg' }))[0]?.props as { alt?: string; source?: string } | undefined
  expect(svg?.alt).toBe('Screen: idle')
  expect(svg?.source).toContain('--lit:#8b75a5')
  await ui.unmount()
})

test('a project\'s brand colour wins over role colours and side accents, and its var() is followed to the colour', async ($, on) => {
  // A real-world shape: the brand sits behind var(--live), with coloured role and side variables ahead of it.
  const css = ':root {\n  --text-primary: #5b4bd6;\n  --bg-accent: #d6334b;\n  --accent-soft: #2f86eb;\n  --live: #b8ff00;\n  --brand: var(--live);\n  --accent: var(--step-3, #222222);\n}'
  const sets: Set[] = [], here: Here = { files: { 'app/globals.css': css } }
  engine(on, sets, [], {}, here)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-h127')
  const r = await $.command.run({ command: 'look' } as never)
  // The test's folder answers app/globals.css for src/app/globals.css too, which the list reads first.
  expect(String((r as { text?: unknown }).text)).toMatch(/screen, the project colour \(--brand in (src\/)?app\/globals\.css\)/)
})

test('a screen that comes on lights cell by cell, slowly; a change redraws cell by cell; loops keep the wall clock; less motion stills it', async ($, on) => {
  const mount = async (scene: string) => {
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene, plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
    const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
    await ui.unmount()
    return src
  }
  const boot = await mount('lcd-idle-h324')
  // Coming on: the cells flood on into the session's lit colour in 0.8 s, then go out to the resting picture by 1.6 s.
  expect(boot).toContain('.g7{animation:gone 0.80s steps(1,end) both}')
  expect(boot).toContain('id="m-in"')
  expect(boot).toContain('.h2{animation:gone 1.60s steps(1,end) both}')
  expect(boot).toContain('.done{display:none;animation:done 1.60s step-end both}')
  expect(boot).toContain('class="arm"')
  expect(boot).toContain('class="tw tw0"')
  const change = await mount('lcd-waiting-from-working-h324-t123456')
  expect(change).toContain('.g7{animation:gone 0.64s steps(1,end) both}')
  expect(change).not.toContain('id="m-in"')
  expect(change).toContain('--plit:#52d68e')
  // Ten still rings light in turn, outward from the reply box, on the wall clock.
  expect([...change.matchAll(/class="rp"/g)].length).toBe(10)
  expect(change).toContain('style="animation-delay:-1234.56s"')
  expect(change).toContain('.c1{animation:d1 29s steps(58) -1234.56s infinite alternate}')
  expect(change).toContain('prefers-reduced-motion: reduce')
  expect(change).not.toMatch(/skewX|wipe/)
  // Every redraw group and every glint lights whole cells of the 8 px grid.
  for (const m of change.matchAll(/<rect x="(\d+)" y="(\d+)" width="8" height="8"\/>/g)) expect([Number(m[1]) % 8, Number(m[2]) % 8]).toEqual([0, 0])
  for (const m of boot.matchAll(/M(-?\d+) (-?\d+)h6v6h-6z/g)) expect([Number(m[1]) % 8, Number(m[2]) % 8].map((v) => (v + 8) % 8)).toEqual([1, 1])
  // Each of the 256 cells of a tile is in exactly one group.
  const cells = [...change.matchAll(/<pattern id="q\d"[^>]*><g fill="#fff">(.*?)<\/g>/g)].flatMap((m) => [...m[1].matchAll(/x="(\d+)" y="(\d+)"/g)].map((c) => c[1] + ',' + c[2]))
  expect(cells.length).toBe(256)
  expect(new Set(cells).size).toBe(256)
})

test('leaving a fault, the old picture keeps its red band until the cells redraw; a new colour after a state change comes on fresh', async ($, on) => {
  const sets: Set[] = [], here: Here = {}
  engine(on, sets, [], {}, here)
  const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-idle-from-error-t5', plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
  const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
  await ui.unmount()
  expect(src).toContain('class="held"')
  expect(src).not.toContain('class="fault"')
  await start($)
  await $.session.state({ status: 'busy' } as never)
  await $.command.run({ command: 'look', args: 'mint' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-working-h170')
})

test('a scene drawn again later comes up settled: no second power-on or redraw, its loops on the wall clock', async ($, on) => {
  const sets: Set[] = [], here: Here = { now: 1012345 }
  engine(on, sets, [], {}, here)
  // Stamped at 1000.00 s; drawn at 1012.35 s, 12.35 s later.
  const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-idle-h324-t100000', plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
  const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
  await ui.unmount()
  expect(src).toContain('.done{display:none;animation:done 1.60s step-end -12.35s both}')
  expect(src).toContain('.h0{animation:gone 1.40s steps(1,end) -12.35s both}')
  expect(src).toContain('.c1{animation:d1 29s steps(58) -1012.35s infinite alternate}')
})

test('December: snow falls on the screen and a cap settles on the reply box, 1 Dec to 6 Jan only, off with the look', async ($, on) => {
  const sets: Set[] = [], here: Here = {}
  engine(on, sets, [], {}, here)
  const ground = async (now: number) => {
    here.now = now
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-idle', plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
    const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
    await ui.unmount()
    return src
  }
  const band = async (now: number) => {
    here.now = now
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 8, bodyColumns: 80, scroll: { offset: 0, bodyRows: 8 }, view: {} } } as never)
    const svg = (await ui.findAll({ type: 'Svg' }))[0]?.props as { alt?: string; source?: string } | undefined
    await ui.unmount()
    return svg
  }
  const dec = Date.UTC(2026, 11, 9), jan6 = Date.UTC(2027, 0, 6, 22), jan7 = Date.UTC(2027, 0, 7, 1), jun = Date.UTC(2026, 5, 15)
  expect(await ground(dec)).toContain('class="sn sn0"')
  expect(await ground(jan6)).toContain('class="sn sn2"')
  expect(await ground(jan7)).not.toContain('class="sn ')
  expect(await ground(jun)).not.toContain('class="sn ')
  expect((await band(dec))?.alt).toBe('Snow on the reply box')
  expect(await band(jun)).toBeUndefined()
  // The row takes one cell and the drawing hangs past it into the card's padding; the cap's row goes last in the band.
  here.now = dec
  const row = await $.ui.mount({ plugin: 'tactile-themes', component: 'AbovePrompt', requestId: 'band', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 8, bodyColumns: 80, scroll: { offset: 0, bodyRows: 8 }, view: {} } } as never)
  const boxes = (await row.findAll({ type: 'Box' })).map((b) => b.props as { height?: unknown; position?: unknown })
  await row.unmount()
  expect(boxes[0]?.height).toBe(1)
  expect(boxes[1]?.position).toBe('absolute')
  const tree = (k: string) => ({ type: 'Text', props: {}, children: [k] })
  const list = await $.ui.mount({ plugin: 'tactile-themes', component: 'AbovePromptList', requestId: 'list', surface: 'desktop', props: { rows: [{ plugin: 'tactile-themes', tree: tree('cap') }, { plugin: 'other', tree: tree('panel') }], hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 8, bodyColumns: 80, scroll: { offset: 0, bodyRows: 8 }, view: {} } } as never)
  const texts = (await list.findAll({ type: 'Text' })).map((n) => JSON.stringify(n))
  await list.unmount()
  expect(texts.findIndex((s) => s.includes('panel'))).toBeLessThan(texts.findIndex((s) => s.includes('cap')))
  // Snow falls in whole cells: every flake starts 1 px into a cell, and less motion hides the snowfall.
  const snowy = await ground(dec)
  const field = snowy.slice(snowy.indexOf('<path id="f0"'), snowy.indexOf('class="sn sn0"'))
  const flakes = [...field.matchAll(/M(-?\d+) (-?\d+)h6v6h-6z/g)]
  expect(flakes.length).toBeGreaterThan(300)
  for (const m of flakes) expect([Number(m[1]) % 8, ((Number(m[2]) % 8) + 8) % 8]).toEqual([1, 1])
  expect(snowy).toContain('.sn{display:none}')
  // Snow is weather: drawn above the redraw's cover, so a state change never blinks it out; every group steps on the
  // same quarter of a second, so the snow adds at most four repaints a second.
  const change = await (async () => {
    here.now = dec
    const ui = await $.ui.mount({ plugin: 'tactile-themes', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'lcd-working-from-idle-t100000', plugin: 'tactile-themes', glass: { blur: 2, opacity: 0.45 } } } as never)
    const src = String(((await ui.findAll({ type: 'Svg' }))[0]?.props as { source?: string } | undefined)?.source)
    await ui.unmount()
    return src
  })()
  expect(change.indexOf('class="sn sn0"')).toBeGreaterThan(change.indexOf('class="done" mask="url(#m-out)"'))
  for (const m of change.matchAll(/animation:fall ([\d.]+)s steps\(250\)/g)) expect(Math.round((Number(m[1]) / 250) * 100) % 25).toBe(0)
  here.now = 0
  await start($)
  // A session turns its snow off and on: the scene name says so, the ground and the band follow, and it is kept.
  const off = await $.command.run({ command: 'look', args: 'snow off' } as never)
  expect(String((off as { text?: unknown }).text)).toBe('Snow: off for this session.')
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-ns')
  expect(here.snow).toBe(false)
  expect(await band(dec)).toBeUndefined()
  here.now = 0
  await $.command.run({ command: 'look', args: 'snow on' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle')
  expect((await band(dec))?.alt).toBe('Snow on the reply box')
  here.now = 0
  await $.command.run({ command: 'look', args: 'off' } as never)
  expect(await band(dec)).toBeUndefined()
})

test('the scene name carries when the screen changed; a reattached window gets the same name back', async ($, on) => {
  const sets: Set[] = [], here: Here = { now: 1234567 }
  engine(on, sets, [], {}, here)
  await start($)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-idle-t123457')
  here.now = 2000000
  await $.session.state({ status: 'busy' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-working-from-idle-t200000')
  here.now = 3000000
  await $.session.attach({ surface: 'desktop', clientId: 'c' } as never)
  expect(sets.at(-1)?.backdrop?.scene).toBe('lcd-working-from-idle-t200000')
})

test('a project that names its colour in .claude/tactile-look.json gets that colour over its style sheets', async ($, on) => {
  const sets: Set[] = [], here: Here = { files: { '.claude/tactile-look.json': '{ "color": "#2f86eb" }', 'src/styles/design-tokens.css': '--site-accent-rgb: 176 126 168;' } }
  engine(on, sets, [], {}, here)
  await start($)
  expect(String(sets.at(-1)?.backdrop?.scene)).toMatch(/^lcd-idle-h2[4-6]\d$/)
  const r = await $.command.run({ command: 'look' } as never)
  expect(String((r as { text?: unknown }).text)).toContain('the project colour (.claude/tactile-look.json)')
})

test('the screen keeps flat plates until glass is turned on; the glass plates still build, yours lit and Claude\'s clear', async ($, on) => {
  type Glass = { fill?: { vector?: { slice?: unknown; paths?: { color?: string }[] } }; backgroundColor?: string; shadow?: unknown }
  const sets: Set[] = [], here: Here = {}
  engine(on, sets, [], {}, here)
  await start($)
  expect((sets.at(-1)?.style?.UserMessage as Glass).fill).toBeUndefined()
  const g = lookOf('screen', 'idle', null, null, true).style as Record<string, Glass>
  expect(g.UserMessage.fill?.vector?.slice).toBe(16)
  expect(g.UserMessage.fill?.vector?.paths?.[0]?.color).toBe('bg-user-message')
  expect(g.AssistantMessage.backgroundColor).toBe('rgba(0,0,0,0.01)')
})
