import type { ScreenState } from '../types'
export const STATES: readonly ScreenState[]
export function lcdScene(state: ScreenState, prev?: ScreenState | null, hue?: number | null, t?: number, e?: number, snow?: boolean, pair?: { g: string | null; a: string | null } | null): string
export function sceneAlt(state: ScreenState): string
