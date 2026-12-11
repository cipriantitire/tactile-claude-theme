import { makeColors } from './make-colors.js'
import { accentOf, groundOf, tintOf } from './tint.js'

// Amber stays a status colour only, kept just past orange (hue 46).
export const ROLES = { accent: '#2f86eb', danger: { seed: '#d93a2b', stops: { 400: '#b42e21' } }, success: '#3fa34d', warning: '#d4a60a', pro: '#c6f3ea' }

// The screen look's backlight: the whole window takes the state's light, so it reads in a second at any width, with no
// pattern under the words and nothing moving. Idle is the backlight off (a neutral blue-grey), working is it lit green,
// waiting for you is yellow, a fault red, so no two states differ only in strength.
// Dark is a backlit panel with phosphor-green words; light is a reflective panel with dark ink.
const LIGHT = {
  idle: ['#c6c9cb', '#d5d8da', '#e0e3e5'],
  working: ['#b3d2ab', '#c6e0bf', '#d4eacd'],
  waiting: ['#d2cb9f', '#dfd8b1', '#e8e2c3'],
  error: ['#d0bcb6', '#ddc9c3', '#e6d5d0'],
}
const DARK = {
  idle: ['#090b0d', '#121518', '#181c20'],
  working: ['#03150b', '#082a17', '#0d331e'],
  waiting: ['#0e0d04', '#1c1b0a', '#24220e'],
  error: ['#120606', '#230f0f', '#2c1414'],
}

/** The panel's colours for one state, both modes, with the message plates for the screen look. With a session colour
 * (a hue), the idle panel and the words take that colour; the other states keep their backlight. Your plate takes the
 * same colour, unless a session picks a pair ({ g, a }, each #rrggbb or null): the screen in the first brand colour, your
 * plate in the second (a plum ground with gold accents). */
export function screenPalette(state, hue = null, pair = null) {
  const t = pair ? (pair.g ? groundOf(pair.g) : null) : hue === null ? null : tintOf(hue)
  const ta = pair ? (pair.a ? accentOf(pair.a) : null) : t
  const l = t && (state === 'idle' || !LIGHT[state]) ? t.light.idle : LIGHT[state] ?? LIGHT.idle
  const d = t && (state === 'idle' || !DARK[state]) ? t.dark.idle : DARK[state] ?? DARK.idle
  const ink = t ? t.light.text : ['#141c18', '#2a3530', '#36433d']
  const lit = t ? t.dark.text : ['#c8f0e0', '#a6cdbf', '#8caea2']
  const made = makeColors({
    label: 'Tactile Screen',
    roles: ROLES,
    light: {
      roles: { accent: { seed: t ? ink[0] : '#17201c', stops: { 800: t ? ink[0] : '#17201c' }, fillShade: 800 } },
      gray: { anchors: { 'surface-0': l[0], 'surface-1': l[1], 'surface-2': l[2], 'text-primary': ink[0], 'text-secondary': ink[1], 'text-muted': ink[2] } },
    },
    dark: {
      roles: { accent: { seed: ta ? ta.dark.accent : '#8fe0c9', stops: { 50: lit[0] }, fillShade: 50 } },
      gray: { anchors: { 'surface-0': d[0], 'surface-1': d[1], 'surface-2': d[2], 'surface-3': d[2], 'text-primary': lit[0], 'text-secondary': lit[1], 'text-muted': lit[2] } },
    },
  })
  // Your words are lit cells: a lit plate by night, an inverse plate by day. Replies sit on the panel's own glass, a step up.
  const plates = {
    light: { 'bg-user-message': ta ? ta.light.plate[0] : '#1f2b26', 'text-user-message': ta ? ta.light.plate[1] : '#d7ece2', 'bg-assistant-message': l[2], 'text-assistant-message': ink[0] },
    dark: { 'bg-user-message': ta ? ta.dark.plate[0] : '#a9e6d6', 'text-user-message': ta ? ta.dark.plate[1] : '#0a1f1a', 'bg-assistant-message': d[2], 'text-assistant-message': lit[0] },
  }
  return { ...made, plates }
}
