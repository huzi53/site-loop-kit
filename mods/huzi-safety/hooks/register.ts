import type { Register } from 'claude-code'

// `git` plus any options before its subcommand, such as -C <folder> or --no-pager.
// Each option can match in one way only: an ambiguous pattern here froze for minutes on a long command.
const WORD = String.raw`(?:"[^"]*"|'[^']*'|[^\s"'])+`
const TAKES_VALUE = '(?:c|-(?:git-dir|work-tree|namespace|exec-path|super-prefix|config-env))'
const GIT = String.raw`\bgit(?:\.exe)?["']?(?:\s+-(?:${TAKES_VALUE}\s+${WORD}|(?!${TAKES_VALUE}\s)${WORD}))*\s+`
const git = (rest: string) => new RegExp(GIT + rest, 'i')

// Shell commands that get a "are you sure?" pop-up, with the reason shown in it.
export const RISKY: [RegExp, string][] = [
  [/\brm\s+-[a-z]*[rR]/, 'deletes a folder and everything in it'],
  [/\bRemove-Item\b.*-Recurse|\b(rmdir|rd|del)\s+\/s/i, 'deletes a folder and everything in it'],
  [git(String.raw`push\b.*\s(--force(-with-lease)?|-f)\b`), 'force-pushes and can overwrite work on GitHub'],
  [git(String.raw`(reset\s+--hard|clean\s+-[a-z]*f|checkout\s+--\s)`), 'throws away changes that are not committed'],
  [git(String.raw`(add|commit)\b.*\.env\b`), 'puts a .env file (secret keys) into git'],
  [/\bwrangler\s+pages\s+deploy(\s+\.[\\/]?)?(\s+-|\s*(&&|;|\||$))/, 'deploys the project root instead of the build/public folder'],
  // Last on purpose: a command that also does something worse shows that reason instead.
  [git(String.raw`((subtree|lfs)\s+)?push\b`), 'sends your work to GitHub'],
  [/\bgh\s+repo\s+create\b[\s\S]*\s--push\b/, 'sends your work to GitHub'],
]

// Config files that should never be overwritten whole (Edit merges, so only Write is checked).
export const CONFIG = /(^|[\\/])(launch\.json|settings(\.local)?\.json|\.env(\.[\w.-]+)?|wrangler\.toml)$/i

// A reminder, not a lock: aliases, scripts and odd spellings get past it. Commands split over lines (\ or `) are joined first.
export const riskOf = (command: string) => {
  const line = command.replace(/[\\`]\r?\n/g, ' ')
  return RISKY.find(([test]) => test.test(line))?.[1]
}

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
