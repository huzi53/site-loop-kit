import { atom, read, update } from 'claude-code'
import type { Register, SessionMeasureInput } from 'claude-code'

const NAMES: Record<string, string> = { five_hour: '5h plan', seven_day: 'week plan' }

// "context 42% · 5h plan 30% · week plan 12%", from the engine's own figures.
export const chip = (m: Pick<SessionMeasureInput, 'context' | 'rateLimits'>) =>
  [
    m.context.percent === undefined ? undefined : `context ${m.context.percent}%`,
    ...m.rateLimits.map(r => `${NAMES[r.kind] ?? r.kind} ${Math.round(r.percentUsed)}%`),
  ].filter(Boolean).join(' · ') || null

const last = atom({ plugin: 'huzi-status', key: 'chip' } as const, null)

// The desktop app doesn't draw $.ui.status, so the chip joins the dim hint line under the message box.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const usage = await $.session.usage()
    await update($, last, () => chip(usage))
    return result
  })

  on('session.measure', async ($, e, next) => {
    await update($, last, () => chip(e))
    return next(e)
  })

  // SessionMode labels draw in the band above the box on desktop, so the chip rides the hint line under it instead
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const text = await read($, last)
    if (text === null) return next(e)
    return next({ ...e, props: { ...e.props, hint: e.props.hint ? `${e.props.hint} · ${text}` : text } })
  })
}
