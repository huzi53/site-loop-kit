export type Busy = boolean
export type Original = string | null

declare module 'claude-code' {
  interface PluginState {
    'huzi-boost': { isBusy: Busy; original: Original }
  }
}
