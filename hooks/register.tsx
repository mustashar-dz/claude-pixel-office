import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { buildSvg } from './art'
import { arrive, finish, leave, nameOf, sceneOf, since } from './office'

const PANE = 'pixel-office'
const TITLE = 'Pixel office'

const workers = atom({ plugin: 'pixel-office', key: 'workers' } as const, [], { shape: 'workers-1' })
const isMainBusy = atom({ plugin: 'pixel-office', key: 'isMainBusy' } as const, false)
const selected = atom({ plugin: 'pixel-office', key: 'selected' } as const, '')

const clip = (s: string) => (s.length > 90 ? `${s.slice(0, 88)}…` : s)

// Seats agents that were running before the pane opened, and frees the desk of
// any that ended without a turn of its own. Also ends breaks that are over.
async function sync($: EngineInterface): Promise<void> {
  const list = await $.agent.list().catch(() => [])
  const now = Date.now()
  await update($, workers, current => {
    let next = leave(current, now)
    for (const a of list) {
      if (a.status === 'pending' || a.status === 'running' || a.status === 'waiting')
        next = arrive(next, { id: a.id, name: nameOf(a.type, a.description), task: clip(a.description) }, now)
      else next = finish(next, a.id, now)
    }
    return next
  })
}

let isClockOn = false

// The clock runs only once the office was opened: until then the mod costs nothing.
function startClock($: EngineInterface): void {
  if (isClockOn) return
  isClockOn = true
  try {
    $.clock.every(20_000, () => void sync($))
  } catch {
    isClockOn = false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'office', description: 'Open the pixel office: your agents at their desks' })
    return next(e)
  })

  on('command.run', { command: 'office' }, async $ => {
    startClock($)
    await sync($)
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'The office is open.' }
  })

  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    const id = 'agentId' in result ? result.agentId : undefined
    if (id !== undefined && !('deny' in result && result.deny)) {
      const one = { id, name: nameOf(e.subagentType, e.description), task: clip(e.description) }
      await update($, workers, list => arrive(leave(list, Date.now()), one, Date.now()))
    }
    return result
  }).catch(($, e, next) => next(e))

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) await update($, isMainBusy, () => true)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    const { agentId } = e
    if (agentId === undefined) await update($, isMainBusy, () => false)
    else await update($, workers, list => finish(list, agentId, Date.now()))
    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const [list, isBusy, picked] = await Promise.all([read($, workers), read($, isMainBusy), read($, selected)])
    const now = Date.now()
    const here = leave(list, now)
    const working = here.filter(w => w.state === 'working')
    const resting = here.length - working.length
    const summary = `${working.length} working · ${resting} on a break · main session ${isBusy ? 'busy' : 'waiting for you'}`

    if (e.surface === 'terminal') {
      const { Box, Text } = $.ui.resolve(e)
      return (
        <Box flexDirection="column">
          <Text bold>{TITLE}</Text>
          <Text dimColor>{summary}</Text>
          {here.map(w => (
            <Text>{w.state === 'working' ? '●' : '○'} {w.name}: {w.task} ({since(w.since, now)})</Text>
          ))}
        </Box>
      )
    }

    const { Box, Text, Button, Svg } = $.ui.resolve(e)
    const one = here.find(w => w.id === picked)
    const alt = `Pixel-art office. ${summary}. ${working.map(w => `${w.name}: ${w.task}`).join('. ')}`
    return (
      <Box flexDirection="column" gap={1}>
        <Svg source={buildSvg(sceneOf(here, isBusy, now))} alt={alt} isInteractive />
        <Text dimColor>{summary}</Text>
        {here.length > 0 && (
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            {here.map(w => (
              <Button key={`w-${w.id}`} variant={w.id === picked ? 'primary' : 'secondary'} onPress={() => update($, selected, s => (s === w.id ? '' : w.id))}>
                {w.name}
              </Button>
            ))}
          </Box>
        )}
        {one && (
          <Box flexDirection="column" borderStyle="round" paddingX={1}>
            <Text bold>{one.name}</Text>
            <Text>{one.task || 'No description.'}</Text>
            <Text dimColor>{one.state === 'working' ? `Working, ${since(one.since, now)}` : `Finished, ${since(one.since, now)}`}</Text>
          </Box>
        )}
        {here.length === 0 && <Text dimColor>Agents appear here when Claude starts them.</Text>}
      </Box>
    )
  })
}
