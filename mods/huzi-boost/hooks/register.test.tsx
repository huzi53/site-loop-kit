import { expect, test } from 'claude-code/testing'

import { SYSTEM } from './register'

const BAND = {
  plugin: 'huzi-boost',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, scroll: { offset: 0, bodyRows: 10 } },
  surface: 'desktop',
} as const

// Stands for the app: a prompt box the tests can type into.
const fakeApp = (on: any, box: { text: string }, log: { model: number; toasts: string[]; fills: string[] }, reply: any = { isAnswered: true, text: 'MASTER PROMPT', usage: {} }) => {
  on('ui.render', ($: any, e: any) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> })
  on('prompt.read', () => ({ value: { text: box.text, cursor: box.text.length } }))
  on('prompt.fill', (_: any, e: any) => { box.text = e.text; log.fills.push(e.text); return { isFilled: true } })
  on('ui.toast', (_: any, e: any) => { log.toasts.push(e.text ?? String(e)); return { value: undefined } })
  on('model.complete', () => { log.model += 1; return { value: reply } })
}

test('Boost rewrites the draft, Undo brings the original back, nothing is sent', async ($, on) => {
  const box = { text: 'make a site for my bakery' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  let sent = 0
  fakeApp(on, box, log)
  on('prompt.submit', () => { sent += 1; return {} })

  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  expect(log.model).toBe(1)
  expect(box.text).toBe('MASTER PROMPT')
  await ui.press({ key: 'undo' } as never)
  expect(box.text).toBe('make a site for my bakery')
  expect(sent).toBe(0)
  await ui.unmount()
})

test('an empty box never calls the model', async ($, on) => {
  const box = { text: '   ' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  fakeApp(on, box, log)
  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  expect(log.model).toBe(0)
  expect(log.fills.length).toBe(0)
  await ui.unmount()
})

test('a failed model call leaves the box alone', async ($, on) => {
  const box = { text: 'idea' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  fakeApp(on, box, log, { isAnswered: false, reason: 'api-error' })
  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  expect(box.text).toBe('idea')
  expect(log.fills.length).toBe(0)
  expect(log.model).toBe(1)
  await ui.unmount()
})

test('the master-prompt rules cover the gaps and end by asking questions', () => {
  for (const part of ['Goal:', 'For:', 'Format:', 'Done when:', 'ask me clarifying questions']) expect(SYSTEM).toContain(part)
  for (const part of ['Bigger version (offer me this', 'the result, not how']) expect(SYSTEM).toContain(part)
})

test('typing while Opus writes is kept, not overwritten', async ($, on) => {
  const box = { text: 'first idea' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  on('ui.render', ($: any, e: any) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> })
  on('prompt.read', () => ({ value: { text: box.text, cursor: 0 } }))
  on('prompt.fill', (_: any, e: any) => { box.text = e.text; log.fills.push(e.text); return { isFilled: true } })
  on('ui.toast', () => ({ value: undefined }))
  on('model.complete', () => { box.text = 'first idea plus more'; return { value: { isAnswered: true, text: 'MASTER', usage: {} } } })
  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  expect(box.text).toBe('first idea plus more')
  expect(log.fills.length).toBe(0)
  await ui.unmount()
})

test('Undo goes away once the message is sent', async ($, on) => {
  const box = { text: 'idea' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  fakeApp(on, box, log)
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  expect(await ui.find({ key: 'undo' } as never)).toBeDefined()
  await $.prompt.submit({ text: box.text } as never)
  expect(await ui.find({ key: 'undo' } as never)).toBeUndefined()
  await ui.unmount()
})

test('empty box and failed call each show a toast', async ($, on) => {
  const box = { text: '' }
  const log = { model: 0, toasts: [] as string[], fills: [] as string[] }
  fakeApp(on, box, log, { isAnswered: false, reason: 'api-error' })
  const ui = await $.ui.mount(BAND as never)
  await ui.press({ key: 'boost' } as never)
  box.text = 'idea'
  await ui.press({ key: 'boost' } as never)
  expect(log.toasts.join(' | ')).toContain('Type your idea first')
  expect(log.toasts.join(' | ')).toContain('Boost failed (api-error)')
  await ui.unmount()
})
