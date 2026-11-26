import type { Register } from 'claude-code'

// Shell commands that get a "are you sure?" pop-up, with the reason shown in it.
export const RISKY: [RegExp, string][] = [
  [/\brm\s+-[a-z]*[rR]/, 'deletes a folder and everything in it'],
  [/\bRemove-Item\b.*-Recurse|\b(rmdir|rd|del)\s+\/s/i, 'deletes a folder and everything in it'],
  [/\bgit\s+push\b.*\s(--force(-with-lease)?|-f)\b/, 'force-pushes and can overwrite work on GitHub'],
  [/\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f|checkout\s+--\s)/, 'throws away changes that are not committed'],
  [/\bgit\s+(add|commit)\b.*\.env\b/, 'puts a .env file (secret keys) into git'],
  [/\bwrangler\s+pages\s+deploy(\s+\.[\\/]?)?(\s+-|\s*(&&|;|\||$))/, 'deploys the project root instead of the build/public folder'],
]

// Config files that should never be overwritten whole (Edit merges, so only Write is checked).
export const CONFIG = /(^|[\\/])(launch\.json|settings(\.local)?\.json|\.env(\.[\w.-]+)?|wrangler\.toml)$/i

export const riskOf = (command: string) => RISKY.find(([test]) => test.test(command))?.[1]

export const register: Register = on => {
  for (const tool of ['Bash', 'PowerShell']) {
    on('tool.check', { tool }, async ($, e, next) => {
      const verdict = await next(e)
      // Never loosen: a call the rules already refuse stays refused.
      if (verdict.decision === 'deny') return verdict
      const reason = riskOf(String((e.input as { command?: unknown }).command ?? ''))
      return reason ? { decision: 'ask', reason: `Safety mod: this ${reason}.` } : verdict
    })
  }

  on('tool.check', { tool: 'Write' }, async ($, e, next) => {
    const verdict = await next(e)
    if (verdict.decision === 'deny') return verdict
    const path = String((e.input as { file_path?: unknown }).file_path ?? '')
    return CONFIG.test(path)
      ? { decision: 'ask', reason: `Safety mod: this writes over ${path} whole. Merge into it with Edit instead?` }
      : verdict
  })
}
