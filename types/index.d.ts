export type Worker = {
  id: string
  name: string
  task: string
  state: 'working' | 'break'
  /** Desk number, or -1 when every desk was taken. */
  desk: number
  since: number
  /** When the break ends; 0 while working. */
  until: number
}

declare module 'claude-code' {
  interface PluginState {
    'pixel-office': {
      workers: Shaped<Worker[]>
      isMainBusy: boolean
      selected: string
    }
  }
}
