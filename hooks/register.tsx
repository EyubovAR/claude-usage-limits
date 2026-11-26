import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Snapshot } from '../types'

const snapshot = atom({ plugin: 'usage-limits', key: 'snapshot' } as const, null)

const BLUE = '#3b82f6'
const YELLOW = '#eab308'
const RED = '#ef4444'

function color(percent: number): string {
  if (percent >= 90) return RED
  if (percent >= 70) return YELLOW
  return BLUE
}

function untilReset(resetsAt: string | undefined, now: number): string {
  if (!resetsAt) return ''
  const ms = Date.parse(resetsAt) - now
  if (!(ms > 0)) return 'сброс скоро'
  const mins = Math.round(ms / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  const text = d > 0 ? `${d}д ${h}ч` : h > 0 ? `${h}ч ${m}м` : `${m}м`
  return `сброс через ${text}`
}

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const W = 220
const H = 4

// A thin rounded track with a filled part, as the app's own usage meter draws it.
function bar(percent: number, tooltip: string): string {
  const p = Math.max(0, Math.min(100, percent))
  const fill = p > 0 ? Math.max(H, (p / 100) * W) : 0
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 8}" viewBox="0 0 ${W} ${H + 8}">` +
    `<title>${escape(tooltip)}</title>` +
    `<rect x="0" y="0" width="${W}" height="${H + 8}" fill="transparent"/>` +
    `<rect x="0" y="4" width="${W}" height="${H}" rx="${H / 2}" fill="#8a8a8a" fill-opacity="0.28"/>` +
    (fill > 0
      ? `<rect x="0" y="4" width="${fill.toFixed(1)}" height="${H}" rx="${H / 2}" fill="${color(p)}"/>`
      : '') +
    `</svg>`
  )
}

function line(l: Limit | undefined, name: string, now: number): string {
  if (!l) return `${name}: нет данных`
  const reset = untilReset(l.resetsAt, now)
  return `${name}: ${l.percentUsed}%${reset ? `, ${reset}` : ''}`
}

async function save($: EngineInterface, limits: SessionRateLimit[]) {
  if (limits.length === 0) return
  const snap: Snapshot = {
    limits: limits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt })),
    at: await $.clock.now(),
  }
  await update($, snapshot, () => snap)
  // Kept across sessions, so a new chat shows the bar before its first reply.
  await $.store.set('last', snap)
}

async function restore($: EngineInterface) {
  const saved = (await $.store.get('last')) as Snapshot | undefined
  if (saved && Array.isArray(saved.limits) && saved.limits.length > 0) {
    await update($, snapshot, () => saved)
  }
}

// A window whose reset time has passed is empty again.
function current(l: Limit, now: number): Limit {
  if (l.resetsAt && Date.parse(l.resetsAt) <= now) {
    return { kind: l.kind, percentUsed: 0 }
  }
  return l
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    try {
      $.ui.status(undefined)
      const limits = (await $.session.usage()).rateLimits
      if (limits.length > 0) {
        await save($, limits)
      } else {
        await restore($)
      }
    } catch {}
    return result
  })

  on('session.measure', async ($, e, next) => {
    await save($, e.rateLimits)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const snap = await read($, snapshot)
    const now = await $.clock.now()
    const fiveRaw = snap?.limits.find(l => l.kind === 'five_hour')
    if (e.props.hasSurvey || !snap || !fiveRaw) {
      return next(e)
    }

    const five = current(fiveRaw, now)
    const weekRaw = snap.limits.find(l => l.kind === 'seven_day')
    const week = weekRaw ? current(weekRaw, now) : undefined
    const reset = untilReset(five.resetsAt, now)
    const tooltip = [line(five, 'Лимит на 5 часов', now), line(week, 'Неделя', now)].join('\n')

    const ui = $.ui.resolve(e)
    const { Box, Text } = ui

    if (!('Svg' in ui)) {
      const filled = Math.round(Math.max(0, Math.min(100, five.percentUsed)) / 10)
      return (
        <Box flexDirection="row" gap={1}>
          <Text dimColor>Лимит на 5 часов</Text>
          <Text color={color(five.percentUsed)}>{'━'.repeat(filled)}</Text>
          <Text dimColor>{'─'.repeat(10 - filled)}</Text>
          <Text dimColor>
            {five.percentUsed}%{week ? `  ·  Неделя ${week.percentUsed}%` : ''}
          </Text>
        </Box>
      )
    }

    const { Svg } = ui
    return (
      <Box flexDirection="row" gap={2} alignItems="center">
        <Text dimColor>Лимит на 5 часов</Text>
        <Svg source={bar(five.percentUsed, tooltip)} alt={tooltip} width={W} height={H + 8} isInteractive />
        <Text dimColor>
          {five.percentUsed}%{reset ? ` · ${reset}` : ''}
        </Text>
      </Box>
    )
  })
}
