import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'huzi-tips',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, scroll: { offset: 0, bodyRows: 10 } },
} as const

test('the reminder shows on desktop and goes when Hide is pressed', async ($, on) => {
  on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> }) // stands for the app's own band
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await ui.find({ type: 'Text', text: /Shortcuts:/ }))?.text).toContain('/save-note')
  await ui.press({ key: 'hide' } as never)
  expect(await ui.find({ type: 'Text', text: /Shortcuts:/ })).toBeUndefined()
  await ui.unmount()
})

test('a survey in the band takes priority', async ($, on) => {
  on('ui.render', ($, e) => { const { Text } = $.ui.resolve(e); return <Text>engine</Text> }) // stands for the app's own band
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface: 'desktop' } as never)
  expect(await ui.find({ type: 'Text', text: /Shortcuts:/ })).toBeUndefined()
  await ui.unmount()
})
