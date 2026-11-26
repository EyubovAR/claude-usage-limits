export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Snapshot = { limits: Limit[]; at: number }

declare module 'claude-code' {
  interface PluginState {
    'usage-limits': { snapshot: Snapshot | null }
  }
}
