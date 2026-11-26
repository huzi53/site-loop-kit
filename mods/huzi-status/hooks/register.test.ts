import { expect, test } from 'claude-code/testing'

import { chip } from './register'

test('the chip shows context and plan use', () => {
  expect(chip({
    context: { window: 1_000_000, percent: 42 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 30.4 }, { kind: 'seven_day', percentUsed: 12 }],
  })).toBe('context 42% · 5h plan 30% · week plan 12%')
})

test('nothing known yet shows nothing', () => {
  expect(chip({ context: { window: 1_000_000 }, rateLimits: [] })).toBeNull()
})
