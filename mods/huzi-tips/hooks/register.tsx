import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

export const TIP = 'Shortcuts: /brief · /where · /save-note · /whiteboard · /site-loop · /deploy · /prove-test'

// Per session: Hide lasts until the next session, so the reminder comes back every time.
const isHidden = atom({ plugin: 'huzi-tips', key: 'isHidden' } as const, false)

export const register: Register = on => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isHidden))) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    return (
      <Box>
        <Text dimColor>{TIP} </Text>
        <Button key="hide" label="Hide" onPress={() => update($, isHidden, () => true)} />
      </Box>
    )
  })
}
