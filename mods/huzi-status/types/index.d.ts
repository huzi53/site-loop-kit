export type Chip = string | null

declare module 'claude-code' {
  interface PluginState {
    'huzi-status': { chip: Chip }
  }
}
