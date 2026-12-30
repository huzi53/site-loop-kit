---
name: site-loop
description: Score-and-fix loop for a website. Independent critics score it, a browser checks phone and desktop, fixes are applied in small batches, repeat until every score is 8.0+ or 6 rounds. Add "ship" to deploy when it passes. Use for /site-loop or polishing a site before sharing.
---

# Site loop

The target is the folder typed after `site-loop`. If the word **`ship`** follows it, a passing loop also deploys (see "When done").

Stop when **every critic scores 8.0+, tests pass, `ui-check` passes and the browser check is clean**, or after **6 rounds**.

## ui-check
`node <toolkit>/tools/ui-check.mjs <url>` (about 20 s). `<toolkit>` is the user's clone of this repo: the path in their rules file (`CLAUDE.md`/`AGENTS.md`), else `~/site-loop-kit`. If it isn't there, ask for the path; if `playwright-core` is missing, run `npm install` in its `tools/` once. It checks 375px and 1440px in headless Chrome: script errors, sideways scroll, tap targets under 44px, buttons or inputs covered by something, a blank page, and a big drop in text or buttons against the saved baseline. Exit 1 = fail, and it prints why. Use the `http://localhost` URL, not `file://` (that gives false script errors). Self-test: `node <toolkit>/tools/ui-check.mjs --self-test`.

## Before round 1
- Start the site locally, note its local URL, then run `node <toolkit>/tools/ui-check.mjs <url> --baseline` once to save the starting state. Its failures go on round 1's fix list.
- Read the project's hub note for style decisions already made. Don't undo them.
- In a git repo, commit the starting state so every round has an undo point.
- Never overwrite config files (`.env`, deploy configs, `settings.json`); merge into them.
- Read `CHECKS.md` in the site folder. If there isn't one, write 5-10 pass/fail checks first.

## Each round
1. **Tests.** Write or extend small tests for any money or calculation logic (totals, splits, rounding). Run them.
2. **Critics.** Five reviewers, each seeing only the folder and the URL, never each other's opinion. Use parallel sub-agents if your tool has them, at most 2 at a time on an 8 GB computer (start the next only with 1.2 GB of memory free). If not, review one lens at a time yourself, judging only the files and screenshots (not your build notes), and say in the report the critics weren't independent. Each returns a score out of 10 and a ranked fix list with file and line:
   - Visual design
   - Mobile UX (390px wide)
   - Legal and privacy rules for the user's country (from your rules file: `AGENTS.md` or `CLAUDE.md`)
   - Copy clarity
   - AI slop (see "AI slop critic" below)
   The design and mobile critics also get the **design rules** below, and list every broken one as a fix.
3. **Browser check.** Run `ui-check` on every page. Screenshot every page at 390px and 1440px. Look for layout breaks, sideways scroll, tap targets under 44px, things covering buttons, and console errors. No browser tool? Ask the user before installing a local headless browser (for example Playwright in the project folder). If they say no, mark it **⚠️ browser not checked**: the loop can still finish, but `ship` won't deploy.
4. **Fix in small batches.** Targeted edits, never bulk find-and-replace. Search for a class name before adding it, to avoid clashes. After each batch, re-test the exact area, then rerun the tests, `ui-check` and `CHECKS.md`. A batch that breaks something that passed before gets reverted (from the round's commit) and tried another way, never patched on top. A fix never loosens, deletes or rewords an existing check in `CHECKS.md` to make it pass (agents that edit code and tests together tend to weaken the tests); a check that seems wrong goes to the user.
5. **Log.** Append the round to `ITERATIONS.md` in the site folder: scores before and after, what changed. Commit locally.

## Design rules
1. UI animations under 300ms, ease in-out, never linear. The more often something is used, the less it animates.
2. Every tap shows feedback within 400ms.
3. Tap targets at least 44px, even if the visible element is smaller.
4. Nested rounded corners: inner radius = outer radius minus padding.
5. Borders use alpha colours (`rgb(0 0 0 / 0.12)`), not solid hex.
6. Palettes in OKLCH; gradients `in oklch` so the middle doesn't go grey.
7. Full-height sections use `100dvh`, with `100vh` the line before it as a fallback.
8. Dark mode shows depth with lighter surfaces, not shadows.
9. Scroll reveals animate each item as it enters, not a whole group at once.
10. The page still reads correctly with JavaScript off and with reduced motion: nothing hidden, no text stacked on other text. Check it with a screenshot, not a count of hidden elements.
11. If the user gave a reference, pull its colours, fonts and spacing first and judge against them.

Don't undo a style decision in the hub note to satisfy a rule; report the clash instead.

## AI slop critic
- Works best with the [unslop](https://github.com/heydamir/unslop) skill by Damir Sokolovsky installed (see the README). Find its files with a search for `**/unslop/SKILL.md`, then give the critic `references/signs.md`, `references/tokens.md` and the SKILL.md "Checklist" section.
- Without unslop, the critic looks for the usual tells: purple gradients, glows, gradient text, emoji labels, "New ✨" badges, generic copy, uneven spacing.
- It lists every sign it finds (one line each, with file and line), scores 10 = no AI tells, and returns fixes in unslop's **polish mode** only: keep the existing palette, type, layout and brand; fix only the signs found. It never writes a new design direction and never stops to ask. A full redesign is a separate `/unslop` run the user starts.
- **Heavy slop = score below 6, or signs across 3+ of colour, type, icons and copy.** Tell the user straight away in one bold line ("⚠️ This site looks heavily AI-made: score X/10") with the top 3 signs, then keep looping. Repeat it as the first line of the final report, offering a full `/unslop` run, and log it in `ITERATIONS.md`.

## When done
- Report: any slop warning first, then a score table, what was fixed, and what is still below 8.0 and why.
- Save the score history and open weak spots to the project's `Decisions` note.
- **Without `ship`: don't deploy or push.** Ask first.
- **With `ship`:** deploy only if every critic is 8.0+, `ui-check` and all checks pass, and no heavy-slop warning is open, then follow the `deploy` skill. Never push to git without asking.
