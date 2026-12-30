import { expect, test } from 'claude-code/testing'

import { CONFIG, riskOf } from './register'

test('risky commands are caught, everyday ones are not', () => {
  for (const cmd of [
    'rm -rf dist',
    'Remove-Item -Recurse -Force .\\old',
    'git push --force origin main',
    'git push -f',
    'git push',
    'git push origin main',
    'npm test && git push -u origin main',
    'git -C C:/x/my-site push',
    'git -C "C:/my folder/x" push origin main',
    'git --no-pager push',
    'git -P push',
    'git --git-dir=C:/x/.git push',
    'git --git-dir "C:/my folder/.git" --work-tree . push',
    'git.exe push',
    '& "C:\\Program Files\\Git\\cmd\\git.exe" push',
    'Git push',
    'git subtree push --prefix dist origin gh-pages',
    'gh repo create x --private --source . --push',
    'gh repo create x --private \\\n  --push',
    'git -C x reset --hard',
    'git \\\n  push',
    'git `\r\n  push origin main',
    'git reset --hard HEAD~1',
    'git add .env',
    'npx wrangler pages deploy . --project-name my-site',
    'npx wrangler pages deploy',
  ]) expect(riskOf(cmd)).toBeDefined()

  for (const cmd of [
    'rm notes.txt',
    'git pull',
    'git stash push',
    'git -C x stash push',
    'git --no-pager log --grep push',
    'git -c user.name=push status',
    'git commit -m "push button fixed"',
    'gh repo create x --private',
    'git add src/app.js',
    'npx wrangler pages deploy public --project-name my-site',
    'Remove-Item .\\tmp.txt',
    'git status',
  ]) expect(riskOf(cmd)).toBeUndefined()
})

test('a force-push is named as one, wherever the options sit', () => {
  expect(riskOf('git -C x push -f')).toMatch(/force-pushes/)
})

test('a push never hides a worse reason in the same command', () => {
  expect(riskOf('git add .env && git commit -m "x" && git push')).toMatch(/secret keys/)
  expect(riskOf('git reset --hard HEAD~1 && git push')).toMatch(/not committed/)
})

test('a long or odd command never freezes the check', () => {
  const start = Date.now()
  for (const cmd of ['git ' + '-c -c '.repeat(5000) + 'x', 'git -' + 'a'.repeat(50000) + ' x', 'git ' + '-c "-a -b" '.repeat(5000) + 'x', 'git ' + '-c -C '.repeat(5000) + '" x'])
    expect(riskOf(cmd)).toBeUndefined()
  expect(Date.now() - start).toBeLessThan(2000)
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
  expect((await $.tool.check({ tool: 'PowerShell', input: { command: 'git push' } })).decision).toBe('ask')
  expect((await $.tool.check({ tool: 'Bash', input: { command: 'git status' } })).decision).toBe('allow')
  expect((await $.tool.check({ tool: 'Write', input: { file_path: 'C:/p/.claude/launch.json', content: '{}' } })).decision).toBe('ask')
})
