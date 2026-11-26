import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'usage-limits',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10 },
} as const

test('the band shows the 5h bar, the week in the tooltip', async ($, on) => {
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('clock.now', () => ({ value: Date.parse('2029-12-31T20:00:00Z') }))
  on('store.set', () => ({ value: undefined }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.measure({
    context: { windowSize: 200000 } as never,
    rateLimits: [
      { kind: 'five_hour', percentUsed: 23, resetsAt: '2030-01-01T00:00:00Z' },
      { kind: 'seven_day', percentUsed: 41, resetsAt: '2030-01-03T00:00:00Z' },
    ],
    changed: ['rateLimits'],
  } as never)

  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface } as never)
    const pct = await ui.find({ type: 'Text', text: /23%/ })
    expect(pct?.text ?? '').toMatch(/23%/)
    if (surface === 'desktop') {
      const svg = await ui.find({ type: 'Svg' } as never)
      const alt = (svg?.props as { alt?: string } | undefined)?.alt ?? ''
      expect(alt).toMatch(/Неделя: 41%/)
    }
    await ui.unmount()
  }
})

test('a new chat with no reading yet shows the saved bar', async ($, on) => {
  on('clock.now', () => ({ value: Date.parse('2029-12-31T20:00:00Z') }))
  on('session.start', (_, e) => ({ cwd: (e as { cwd: string }).cwd }))
  on('ui.status', () => ({ value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 0 }, rateLimits: [] } as never }))
  on('store.get', () => ({
    value: {
      at: 0,
      limits: [
        { kind: 'five_hour', percentUsed: 37, resetsAt: '2030-01-01T00:00:00Z' },
        { kind: 'seven_day', percentUsed: 12, resetsAt: '2029-12-30T00:00:00Z' },
      ],
    },
  }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await ui.find({ type: 'Text', text: /37%/ }))?.text ?? '').toMatch(/37%/)
  const svg = await ui.find({ type: 'Svg' } as never)
  // the week's reset passed, so it reads as empty
  expect((svg?.props as { alt?: string } | undefined)?.alt ?? '').toMatch(/Неделя: 0%/)
  await ui.unmount()
})
