import type { ThemeStyle } from 'claude-code'
type Fill = NonNullable<Extract<NonNullable<ThemeStyle['UserMessage']>, { fill?: unknown }>['fill']>
export function glassFill(body: 'bg-user-message' | 'bg-assistant-message' | null): Fill
