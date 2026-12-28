// Who sits where. Pure functions on the list of workers.

import type { Worker } from '../types'
import { DESKS, lookOf, REST_SPOTS } from './art'
import type { Scene, Seat } from './art'

export const BREAK_MS = 2 * 60_000

const GENERIC = new Set(['general-purpose', 'claude', 'fork', 'teammate', ''])

/** The agent's own type, or the first words of its task when the type says nothing. */
export function nameOf(type: string, description: string): string {
  const id = type.split(':').pop() ?? ''
  if (!GENERIC.has(id)) return id
  return description.trim().split(/\s+/).slice(0, 2).join(' ') || 'agent'
}

/** Seats an agent at the first free desk. An agent already at work stays where it is. */
export function arrive(list: Worker[], one: { id: string; name: string; task: string }, now: number): Worker[] {
  if (list.some(w => w.id === one.id && w.state === 'working')) return list
  const rest = list.filter(w => w.id !== one.id)
  const taken = new Set(rest.filter(w => w.state === 'working').map(w => w.desk))
  const desk = Array.from({ length: DESKS }, (_, i) => i).find(i => !taken.has(i)) ?? -1
  return [...rest, { ...one, state: 'working', desk, since: now, until: 0 }]
}

/** Sends an agent to the break room and gives its desk to one who had none. */
export function finish(list: Worker[], id: string, now: number): Worker[] {
  const done = list.find(w => w.id === id && w.state === 'working')
  if (!done) return list
  const next = list.find(w => w.state === 'working' && w.desk === -1 && w.id !== id)
  return list.map(w =>
    w === done ? { ...w, state: 'break' as const, desk: -1, since: now, until: now + BREAK_MS }
      : w === next ? { ...w, desk: done.desk }
        : w,
  )
}

/** Those whose break is over leave the building. */
export function leave(list: Worker[], now: number): Worker[] {
  const kept = list.filter(w => w.state === 'working' || w.until > now)
  return kept.length === list.length ? list : kept
}

export function since(from: number, now: number): string {
  const minutes = Math.floor((now - from) / 60_000)
  return minutes < 1 ? 'just now' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

const seatOf = (w: Worker, now: number): Seat => ({
  name: w.name,
  look: lookOf(w.id),
  tip: `${w.name}: ${w.task || 'at work'} (${since(w.since, now)})`,
})

export function sceneOf(all: Worker[], isMainBusy: boolean, now: number): Scene {
  const list = leave(all, now)
  const desks: Scene['desks'] = Array.from({ length: DESKS }, () => undefined)
  for (const w of list) if (w.state === 'working' && w.desk >= 0) desks[w.desk] = seatOf(w, now)
  return {
    isMainBusy,
    mainTip: isMainBusy ? 'Main session: working on your request' : 'Main session: waiting for you',
    desks,
    resting: list.filter(w => w.state === 'break').slice(-REST_SPOTS).map(w => seatOf(w, now)),
    waiting: list.filter(w => w.state === 'working' && w.desk < 0).length,
  }
}
