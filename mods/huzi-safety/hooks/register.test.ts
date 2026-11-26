import { expect, test } from 'claude-code/testing'

import { CONFIG, riskOf } from './register'

test('risky commands are caught, everyday ones are not', () => {
  for (const cmd of [
    'rm -rf dist',
    'Remove-Item -Recurse -Force .\\old',
    'git push --force origin main',
    'git push -f',
    'git reset --hard HEAD~1',
    'git add .env',
    'npx wrangler pages deploy . --project-name my-site',
    'npx wrangler pages deploy',
  ]) expect(riskOf(cmd)).toBeDefined()

  for (const cmd of [
    'rm notes.txt',
    'git push origin main',
    'git add src/app.js',
    'npx wrangler pages deploy public --project-name my-site',
    'Remove-Item .\\tmp.txt',
    'git status',
  ]) expect(riskOf(cmd)).toBeUndefined()
})

test('config files are caught by name', () => {
  for (const p of ['C:/x/.claude/launch.json', 'C:\\x\\settings.local.json', '/x/.env', '/x/.env.production', '/x/wrangler.toml'])
    expect(CONFIG.test(p)).toBe(true)
  for (const p of ['/x/package.json', '/x/env.js', '/x/my-settings.json.bak'])
    expect(CONFIG.test(p)).toBe(false)
})

test('the mod asks before a risky command and passes a safe one', async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' }))

  expect((await $.tool.check({ tool: 'Bash', input: { command: 'git push --force' } })).decision).toBe('ask')
  expect((await $.tool.check({ tool: 'Bash', input: { command: 'git status' } })).decision).toBe('allow')
  expect((await $.tool.check({ tool: 'Write', input: { file_path: 'C:/p/.claude/launch.json', content: '{}' } })).decision).toBe('ask')
})
