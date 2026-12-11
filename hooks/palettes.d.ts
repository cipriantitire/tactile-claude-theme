import type { ThemeColors } from 'claude-code'
import type { ScreenState } from '../types'
export const ROLES: Parameters<typeof import('./make-colors.js').makeColors>[0]['roles']
export function screenPalette(state: ScreenState, hue?: number | null, pair?: { g: string | null; a: string | null } | null): { theme: ThemeColors; problems: string[]; plates: { light: Record<string, `#${string}`>; dark: Record<string, `#${string}`> } }
