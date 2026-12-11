export type ScreenState = 'idle' | 'working' | 'waiting' | 'error'
export type Look = 'bubbles' | 'screen' | 'both' | 'off'

declare module 'claude-code' {
  interface PluginState {
    // This session's own look, colour and December snow, kept with its conversation (a resume brings them back).
    'tactile-themes': { look: Look; color: string; snow: boolean }
  }
}
