// Runs after the Claude desktop app's end-of-task recap and copies it into the vault's monthly Work Log. Costs no tokens.
// Off until you set WORK_LOG_ROOT to your vault's Reference folder.
const fs = require('fs')
const path = require('path')
// shortcut: new months are not linked from 00 Index and `updated` stays at the first day; fix if the vault check gets noisy.
const REFERENCE = process.env.WORK_LOG_ROOT || ''

try {
  const h = JSON.parse(fs.readFileSync(0, 'utf8').replace(/^\uFEFF/, ''))
  const recap = String(h.tool_input?.recap ?? '').replace(/\s+/g, ' ').trim()
  if (REFERENCE && !(path.isAbsolute(REFERENCE) && fs.existsSync(REFERENCE))) throw new Error(`WORK_LOG_ROOT must be the full path of an existing folder, not ${REFERENCE}`)
  if (recap && REFERENCE) {
    const now = new Date()
    const two = n => String(n).padStart(2, '0')
    const month = `${now.getFullYear()}-${two(now.getMonth() + 1)}`
    const day = `${month}-${two(now.getDate())}`
    const file = path.join(REFERENCE, 'Work Log', `Work Log ${month}.md`)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    try {
      fs.writeFileSync(file, `---\ntype: log\nproject: workspace\nstatus: current\nupdated: ${day}\nsummary: "One line per finished AI task in ${month}, added automatically."\n---\n\n# Work Log ${month}\n\nOne line per finished task, added automatically by the \`huzi-tips\` mod.\n\n`, { flag: 'wx' })
    } catch (e) { if (e.code !== 'EEXIST') throw e }
    fs.appendFileSync(file, `- ${day} ${two(now.getHours())}:${two(now.getMinutes())} · **${path.basename(h.cwd || '?')}** · ${recap} (chat ${String(h.session_id || '?').slice(0, 8)})\n`)
  }
} catch (e) { console.error(`work-log: ${e.message}`) } // exit 0: logging must never block Claude
