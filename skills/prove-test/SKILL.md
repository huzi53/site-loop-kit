---
name: prove-test
description: Test a tool, repo, plugin or workflow seen in a post before investing in it. Write the user's expectations as pass/fail checks first, claim-check it read-only, test hands-on only if it passes, then give 3 answers per link. Use for /prove-test, "is this worth it", or a post link with "try this".
---

# Prove test

The problem: an idea from a post sounds great, but the real result falls far short of what you expected. So write down what you expect **before** testing, and judge the idea against that, not against the post.

Target: the link(s) or idea typed after `prove-test`. Work in a `prove-tests/` folder (checks in `CHECKS.md`). Results go to a `Prove Tests` hub in the vault.

## Rules
- **No installs, account changes or paid API use without the user's OK.** Show what the tool can touch first.
- Install only inside the `prove-tests/` folder (local npm/venv), never globally.
- Never comment, DM or reply from the user's accounts (posts often say "comment X to get the link"). Say what's behind the gate instead.
- Private data, `.env` files and the vault stay on the computer.
- Test on your own test pages, not live sites that cost money.

## Big runs: many videos, links or agents
Learned the hard way on a ~100-video run (a crashed session, a missed link, missed videos):
1. **Preflight one item end to end first** (download → transcript → frames → read) before launching any agent. Tools break quietly: a Python flag can hide an installed package, a media library can fail to load audio (decode with ffmpeg first), and YouTube captions can hit HTTP 429 (fall back to audio + a local speech-to-text model).
2. **Inventory before work, no output caps.** Save every item ID per link to a file. Don't cut the list with `head` or filter it by keyword: read every title. Count it against the source page yourself. A "Courses" tab, a playlist and a profile grid are different things, so open the exact link.
3. **Every agent returns a coverage table** (item → transcript source → frames read n/n). Check it against the inventory before saying "done". "Watched" means transcript + frames; audio-only gets labelled "heard only".
4. **RAM gate:** check free RAM before every batch and say the number. On an 8 GB laptop: at most 2 agents at a time, the next only at ≥1.2 GB free, one speech-to-text job at a time (a lock file, a small model, few threads), and about 50 images max per agent.
5. **Temp files go in a temp/scratch folder, never inside a synced folder** (OneDrive, Dropbox): deleted files land in its cloud recycle bin and syncing uses RAM. Delete them and verify by ID search at the end.
6. **Every agent brief carries a "what the user already has" sheet**: their skills, hooks, safety rules, permission mode, past test results and project facts. Re-check every NEW / PARTLY label yourself before the report.
7. **Plain wording + early review.** Say "exists" (found in docs or the program), "tested" (ran once) or "works" (ran and met the bar); never "confirmed" for something not run. Call a reviewer once **before** fanning out, with the inventory and plan, not only at the end.

## Steps
1. **Read the post.** Check the media, not just the caption: every carousel slide and several video frames (say how far apart they were). Write in one line what the post **claims**, and find the actual repo or tool name.
2. **Write the checks, ask the user.** For each idea, 3-5 pass/fail checks from the user's side: does it run on their computer with their tools, is it better than what they use now (name that tool), what does it cost, does it work on their phone if that matters. Ask "Is this your bar?" and don't start until they say yes.
3. **Claim check (read-only).** README, stars, last update, open issues (search "windows", "broken", "doesn't work"), and what it can touch (files, browser, logins, network, background jobs). Table: idea | claim true? | met bar so far? | red flags | what it can touch. If it fails a must-have here, recommend dropping it and say "per its issues, not reproduced".
4. **Show access, get OK.** What gets installed where, its size, what it can reach, how to uninstall. Wait.
5. **Hands-on test.** Run the same tasks on the idea and on the current tool. Time them. Build a small local test page when a check needs one. For "learn from your history" ideas, try a one-off local script first, before installing anything.
6. **Verdict.** Two answers per idea: is the claim true, and did it meet the user's bar? Each check is ✅ pass, ❌ miss or ⚠️ not measured. Never round "not measured" up to pass. State the sample size ("1 run each").
7. **Review before reporting.** A fresh reviewer sees only the verdict table and the evidence, and flags overclaims (a "faster" that was never timed, a "broken" that came only from issue titles).
8. **Clean up and save.** Delete downloads and test files, close test servers. Hub note: a verdict row plus a "keep it installed?" line. Raw tables go in the `Research` note.
9. **Report.** Bold verdict first. Then **every link gets 3 answers**:
   1. **Legit?** The claim is true / partly / not, with the proof in one line.
   2. **What we can take:** something usable now.
   3. **Idea to take:** a new idea it sparks, even when the tool itself fails.
   Links you dropped early get the 3 answers too. Then say what wasn't checked and the disk space used, and end with a keep/uninstall choice as the 2-minute next action.

## Team or solo
Solo by default. Use a team only for 3+ ideas whose claim checks don't depend on each other: run `whiteboard` first and follow "Big runs" above.
