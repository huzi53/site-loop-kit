export type Hidden = boolean

declare module 'claude-code' {
  interface PluginState {
    'huzi-tips': { isHidden: Hidden }
  }
}
