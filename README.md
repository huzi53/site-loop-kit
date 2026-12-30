# Site Loop Kit

**Claude Code skills that check your website before you share it, and remember your work so you don't have to.**

Five separate critics score your site, a browser check finds what is broken on a phone, the fixes go in, and it repeats until every score is 8 or higher, or 6 rounds are up. I use this kit every day.

![ui-check finds the script error, sideways scroll, tiny button and covered checkboxes on a page that was broken on purpose](assets/ui-check.png)

*Real output from `ui-check`, run on the test page in this repo. The last line, a folder path, is left out.*

## Install

**1. Skills and mods** (inside Claude Code):

```
/plugin marketplace add huzi53/site-loop-kit
/plugin install toolkit@site-loop-kit
/plugin install huzi-safety@site-loop-kit
```

Install `huzi-boost`, `huzi-status` and `huzi-tips` the same way if you want them. Or copy any `skills/<name>/` folder into `~/.claude/skills/` by hand.

**2. Tools** (needs [Node.js](https://nodejs.org) 20+, Python 3 and Google Chrome). The skills look for the tools in `~/site-loop-kit`, so clone it there from your home folder:

```
cd ~
git clone https://github.com/huzi53/site-loop-kit
cd site-loop-kit/tools
npm install
node ui-check.mjs --self-test
```

It should print `SELF-TEST PASS`. Cloned somewhere else? Add one line to your `CLAUDE.md` or `AGENTS.md`: `Toolkit clone: <your path>`. Using a different Chromium browser? Set `CHROME_PATH` to its .exe/app path.

**3. Recommended: unslop.** `site-loop`'s AI-slop critic works best with [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky. Install it from his repo (see its README). It isn't copied here.

## How site-loop works

```mermaid
flowchart LR
    A[Site folder + local URL] --> B[ui-check baseline]
    B --> C[5 critics score it<br/>each sees only the site]
    C --> D[ui-check + screenshots<br/>phone and desktop]
    D --> E[Fix in small batches<br/>re-test, revert if it breaks]
    E --> F{All 8.0+?}
    F -- no, under 6 rounds --> C
    F -- yes --> G[Report]
    G -- with ship --> H[deploy skill]
```

Usage: `/site-loop my-site` or `/site-loop my-site ship`. Installed as a plugin? The full name is `/toolkit:site-loop`.

## What's inside

### Skills (`skills/`)

Several of these use a **vault**: a folder of Obsidian notes the AI keeps as its memory. The rules file (`AGENTS.md`) and starter vault they expect are in [obsidian-ai-workflow](https://github.com/huzi53/obsidian-ai-workflow).

| Skill | What it does |
|---|---|
| [`site-loop`](skills/site-loop/SKILL.md) | **The main one.** Five independent critics (visual, mobile, legal, copy, AI slop) score a site, `ui-check` and screenshots test phone + desktop, fixes go in small batches, repeat until every score is 8.0+ or 6 rounds. Add `ship` to deploy when it passes. |
| [`deploy`](skills/deploy/SKILL.md) | Tests, secret-scans, deploys only the build/public folder, checks it live at phone width, commits locally. |
| [`prove-test`](skills/prove-test/SKILL.md) | Tests a tool or idea from a social post against your own pass/fail checks before you spend time on it. |
| [`research-pipeline`](skills/research-pipeline/SKILL.md) | Parallel research agents, a verifier and a save into the vault. |
| [`whiteboard`](skills/whiteboard/SKILL.md) | Plans a big project in phases, each marked solo or team. |
| [`where`](skills/where/SKILL.md) | After a break: where we are, what's done, the next 2-minute step. In a new chat it reads the project's `NEXT.md`. |
| [`save-note`](skills/save-note/SKILL.md) | Files a note or decision into the right page of the vault. |
| [`missed-links`](skills/missed-links/SKILL.md) | Lists vault notes that name another note without linking it. Read-only. |
| [`vault-check`](skills/vault-check/SKILL.md) | Health check of the vault: broken links, missing frontmatter, stale notes. Read-only. |

### Tools (`tools/`)

| Tool | What it does | Self-test |
|---|---|---|
| [`ui-check.mjs`](tools/ui-check.mjs) | 20-second pass/fail check at 375px and 1440px in headless Chrome: script errors, sideways scroll, tap targets under 44px, buttons hidden under something, blank page, and a big drop against the saved baseline. | `node ui-check.mjs --self-test` |
| [`vault-check.py`](tools/vault-check.py) | Vault lint behind the `vault-check` skill. | `python -I vault-check.py --self-test` |
| [`unlinked-mentions.py`](tools/unlinked-mentions.py) | Unlinked-mention scan behind `missed-links`. | `python -I unlinked-mentions.py --self-test` |

### Mods (`mods/`)

Small Claude Code mods (hook modules). They need a Claude Code version with mod support (`claude plugin test` exists). Run each mod's tests with `claude plugin test mods/<name>`. `huzi-tips` lists the toolkit's commands, so install it together with `toolkit`.

| Mod | What it does |
|---|---|
| [`huzi-safety`](mods/huzi-safety) | Asks before `rm -rf`, every `git push`, hard resets, committing `.env`, deploying the project root, or overwriting a config file whole. A reminder, not a lock: aliases and scripts get past it. |
| [`huzi-status`](mods/huzi-status) | Shows context used and plan usage (5-hour and weekly) under the message box. |
| [`huzi-boost`](mods/huzi-boost) | Adds a **Boost prompt** button above the message box. It rewrites your rough idea into a clear prompt (goal, who for, format, done when, a bigger version if it fits), and never sends it for you. Undo brings your words back. Each press makes one Opus call on your plan. |
| [`huzi-tips`](mods/huzi-tips) | Reminds you of the shortcut commands each session, with a Hide button. In the Claude desktop app it can also log every finished task to your vault: under `env` in `~/.claude/settings.json`, set `WORK_LOG_ROOT` to the full path of your vault's `Reference` folder. |

Made by **Huzi**. I have ADHD, so everything here is built to do the remembering and checking for me, and to answer first with one small next step.

## Credits

The skills and plugins by other people that I use alongside this are listed, with links and licences, in [CREDITS.md](CREDITS.md).

## Licence

My own work here is [MIT](LICENSE). Third-party projects keep their own licences.
