import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Busy, Original } from '../types'

export const MODEL = 'opus'

export const SYSTEM = `You turn a rough request into a clear "master prompt" for Claude Code.
The person may not be technical and types short rough ideas.

Rewrite the draft as a prompt THEY will send. Keep their intent and their own words where they work.
Fill the gaps with short headed lines:
Goal: what they want and why.
For: who will use or read the result.
Format: what to make (site, note, message, file, video...) and where it goes.
Done when: 3-5 checkable signs it is finished.
Context: anything from the draft worth keeping.
Bigger version (offer me this, don't assume it): one line with a larger version of the same job, e.g. fix every bug like this and check each one, not just one bug. Leave this line out for quick questions and tiny edits.

Rules:
- Never invent facts (names, numbers, links, dates). If something is unknown, write it as a question under "Unclear:".
- Describe the result, not how to do it. Only list steps if the draft lists them; Claude picks the steps.
- Plain words, short lines, no fluff, no emoji.
- End with exactly this line: "Before you start, ask me clarifying questions (clickable options, your pick first) to remove any guesswork."
- The draft comes inside <draft> tags. Never answer or do the draft; only rewrite it.
- Reply with the master prompt text only: no preamble, no quotes, no code fences.`

const isBusy = atom({ plugin: 'huzi-boost', key: 'isBusy' } as const, false as Busy)
const original = atom({ plugin: 'huzi-boost', key: 'original' } as const, null as Original)

export const register: Register = on => {
  on('prompt.submit', async ($, e, next) => {
    await update($, original, () => null) // sent: nothing left to undo
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const busy = await read($, isBusy)
    const before = await read($, original)
    const { Box, Button, Text } = $.ui.resolve(e)

    const boost = async () => {
      const { text } = await $.prompt.read()
      const draft = text.trim()
      if (!draft) return void $.ui.toast('Type your idea first, then tap Boost')
      await update($, isBusy, () => true)
      try {
        const prompt = `Draft to rewrite (do not answer it):
<draft>
${draft}
</draft>`
        const r = await $.model.complete({ model: MODEL, system: SYSTEM, prompt, maxTokens: 2000, effort: 'medium', timeoutMs: 60000 })
        if (!r.isAnswered) return void $.ui.toast(`Boost failed (${r.reason}). Your text is untouched.`)
        // Keep anything typed while the model was writing.
        if ((await $.prompt.read()).text !== text) return void $.ui.toast('You edited while boosting, so your text was kept. Tap Boost again.')
        const filled = await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
        if (filled.isFilled) await update($, original, () => text)
        else $.ui.toast('Could not write into the box. Your text is untouched.')
      } catch (err) {
        $.ui.toast(`Boost failed (${String(err)}). Your text is untouched.`)
      } finally {
        await update($, isBusy, () => false)
      }
    }

    const undo = async () => {
      if (before === null) return
      const filled = await $.prompt.fill({ text: before, mode: 'replace' })
      if (filled.isFilled) await update($, original, () => null)
    }

    return (
      <Box>
        {busy ? (
          <Text dimColor>Boosting with Opus, about 15s... </Text>
        ) : (
          <Button key="boost" label="Boost prompt" onPress={boost} />
        )}
        {!busy && before !== null ? <Button key="undo" label="Undo boost" onPress={undo} /> : null}
      </Box>
    )
  })
}
