import { expect, test } from 'claude-code/testing'

import type { Worker } from '../types'
import { buildSvg, lookOf } from './art'
import { arrive, BREAK_MS, finish, leave, nameOf, sceneOf } from './office'

const PANE = {
  plugin: 'pixel-office',
  component: 'Pane',
  requestId: 'pixel-office',
  props: { title: 'Pixel office', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const spawn = (description: string, subagentType: string) =>
  ({ prompt: 'x', description, subagentType, provider: { plugin: 'engine', tier: 'core' }, parentModel: 'opus', background: true, fork: false, tool_use_id: 't' }) as any

function engine(on: any) {
  on('command.register', () => ({ value: { command: 'office' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('turn.complete', () => ({ text: '' }))
}

const fill = (n: number) => Array.from({ length: n }, (_, i) => i).reduce<Worker[]>((l, i) => arrive(l, { id: `a${i}`, name: `n${i}`, task: '' }, 0), [])

test('desks fill in order, extra agents wait, and a free desk is passed on', async () => {
  const list = fill(9)
  expect(list.map(w => w.desk).join()).toBe('0,1,2,3,4,5,6,7,-1')
  expect(sceneOf(list, false, 0).waiting).toBe(1)
  const after = finish(list, 'a2', 10)
  expect(after.find(w => w.id === 'a8')?.desk).toBe(2)
  expect(after.find(w => w.id === 'a2')?.state).toBe('break')
  expect(sceneOf(after, false, 10).waiting).toBe(0)
})

test('a break ends, and arriving or finishing twice changes nothing', async () => {
  const list = finish(fill(2), 'a0', 0)
  expect(leave(list, BREAK_MS - 1).length).toBe(2)
  expect(leave(list, BREAK_MS).length).toBe(1)
  expect(finish(list, 'a0', 5)).toBe(list)
  expect(arrive(list, { id: 'a1', name: 'z', task: '' }, 5)).toBe(list)
})

test('names come from the type, or from the task', async () => {
  expect(nameOf('Explore', 'Find it')).toBe('Explore')
  expect(nameOf('team:qa', 'Check')).toBe('qa')
  expect(nameOf('general-purpose', 'Compare three fonts')).toBe('Compare three')
  expect(nameOf('fork', '')).toBe('agent')
})

test('the drawing is stable and escapes what agents are called', async () => {
  expect(JSON.stringify(lookOf('abc'))).toBe(JSON.stringify(lookOf('abc')))
  const svg = buildSvg(sceneOf(arrive([], { id: 'x', name: '<b>&"', task: '</svg>' }, 0), true, 0))
  expect(svg.includes('<b>')).toBe(false)
  expect(svg.match(/<\/svg>/g)?.length).toBe(1)
})

test('an agent sits down, then takes a break', async ($, on) => {
  engine(on)
  on('agent.spawn', () => ({ model: 'opus', agentId: 'a1' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.agent.spawn(spawn('Find the login code', 'Explore'))
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /1 working · 0 on a break/ })).toBeDefined()
    await ui.unmount()
  }
  const open = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await open.press({ key: 'w-a1' })
  expect(await open.find({ type: 'Text', text: /Find the login code/ })).toBeDefined()
  await open.unmount()
  await $.turn.complete({ agentId: 'a1', answer: 'ok', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /0 working · 1 on a break/ })).toBeDefined()
  await ui.unmount()
})

test('a refused agent gets no desk', async ($, on) => {
  engine(on)
  on('agent.spawn', () => ({ deny: 'no' }))
  await $.agent.spawn(spawn('Nothing', 'Explore'))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /0 working/ })).toBeDefined()
  await ui.unmount()
})

test('/office seats the agents already running', async ($, on) => {
  engine(on)
  on('agent.list', () => ({ value: [
    { id: 'r1', description: 'Write the tests', type: 'qa', status: 'running' },
    { id: 'r2', description: 'Old one', type: 'qa', status: 'completed' },
  ] as any }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'office', args: '' } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /1 working · 0 on a break/ })).toBeDefined()
  await ui.unmount()
})
