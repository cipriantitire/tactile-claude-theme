export const NAMED: Readonly<Record<'mint' | 'ice' | 'lilac', number>>
export function oklch(L: number, C: number, h: number): `#${string}`
export function hueOf(r: number, g: number, b: number): number | null
export function hueOfValue(value: string): number | null
export function projectColour(text: string): { hue: number; token: string; hex: string | null } | null
export const BRAND_HEX: Record<'plum' | 'gold' | 'lime', string>
export function hexOfValue(value: string): string | null
export function lchOf(hex: string): [number, number, number]
export function projectHue(text: string): number | null
