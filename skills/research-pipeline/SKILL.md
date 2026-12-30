---
name: research-pipeline
description: Deep research with the tools the user names (built-in web search included, if named), parallel angles, an optional NotebookLM source base, a verifier, a vault save and an optional share page. Use for /research-pipeline, deep research, or researching a market, problem or idea.
---

# Research pipeline

The topic is whatever the user typed after `research-pipeline`. Follow the steps in order. `AGENTS.md` rules still apply.

## 1. Confirm first
Ask in one go:
- **Output:** webpage / PDF / webpage + 2-page PDF / vault note only.
- **Audience:** just me / friends / a pitch.
- **Depth:** deep (default: rounds repeat until two come back empty) or light (3 angles, one round).
Then say back in one line what you'll make, for whom, in what format. Wait for OK.

After the OK, keep a short list of the steps still owed (verifier, second opinion, vault, share page if chosen) and don't report "finished" while any is left. If the user stops the run, say which steps were skipped.

## 2. Check the vault
Search the vault for the topic. Read the hub and its `Research` note. Tell every agent what is already known so they don't redo it.

## 3. Tool check before launching
- Test each tool the user named with one tiny request (run one web search, open the browser, open NotebookLM). A tool that keeps failing gets dropped, not retried mid-run.
- If a site needs sign-in to work properly, tell the user; they sign in themselves.
- If a search site shows a bot check or CAPTCHA, never bypass it: drop that lane and tell the user. DuckDuckGo works in a real browser but blocks plain web-fetch requests.
- Show a short table: which tools work, which lanes are dropped. Then launch.

## 4. Research agents (parallel if your tool supports it, otherwise one after another)
Run at most 2 at a time on an 8 GB computer (start the next only with 1.2 GB of memory free). One job per agent: an agent given three jobs tends to finish one.

Angles (light run = first three):
1. Competitors and existing solutions
2. User pain points, in users' own words (forums, Threads and other social posts)
3. Laws and rules in the user's country (from your rules file: `AGENTS.md` or `CLAUDE.md`)
4. Market size and pricing
5. Technical feasibility on the user's limits

Also add, every deep run:
- **Social search** in the languages the users actually speak.
- **Reviews and footprints:** app store pages, business directory entries, first Wayback Machine capture.
- **The last 30 days (optional):** if the [last30days](https://github.com/mvanhorn/last30days-skill) plugin is installed, run it once in the background on a short topic phrase, in words people use in post titles. A source it marks as failed or partial means "not checked", never "nobody talks about it".
- After each round, a critic lists what is still missing; the next round chases it.

**NotebookLM as the source base (optional).** NotebookLM doesn't search the web; it answers from sources you load. One owner (you or one agent, never every agent) adds the best source URLs from each round to one notebook for the run (50-source cap: primary sources first), then asks it grounded questions to cross-check key claims. It can't read image-only PDFs, and its own AI-written report is not a primary source. Where it disagrees with an eye-read of the page, the eye-read wins.

Paste this block into **every** agent prompt:

> Tools: use only `<the tools the user named>` (built-in web search and web fetch only if they are on that list). If a tool fails, stop and report the exact error. Do not switch tools yourself. If parallel agents share one browser, never close another agent's tab.
> A search snippet, AI answer or NotebookLM answer only finds sources; it is not proof. Open the page it cites and read the claim there.
> Every claim needs the URL of the page you actually opened. Mark anything you couldn't open as "not checked".
> Return: findings as bullets with URLs, then "what I could not find", then your 5-10 best source URLs (for the NotebookLM notebook, if used).

If an agent reports a tool failure: stop, tell the user which tool failed and why, and ask before switching.

## 5. Verifier
One agent gets all findings and cross-checks the key claims (numbers, laws, prices, competitor facts), against the NotebookLM notebook too if there is one. It gets the same tools block as the others. A claim with only one source is marked **unverified**.

## 6. Verdict
- A **go / no-go / needs-more** verdict per idea, in bold.
- A top 5, each item 2-3 sentences: what it is, why it matters, the next step. Never bare titles.

## 7. Second opinion
Before saving, have a fresh reviewer check the verdict, top 5 and claim table: a sub-agent if your tool has them, otherwise give the user a copy-paste prompt for a new chat (or another AI). Fix weak claims and wrong numbers, and run another round if it finds a gap only new research can fill. Say in one line what changed. If no second reviewer was available, say so in the report.

## 8. Save to the vault
- Topic belongs to a project: raw findings with URLs go into `Projects/<Project>/<Project> Research.md`, linked from the hub. Log the verdict in `Decisions` and gaps in `Open Questions`.
- Not a project yet: one note `Reference/<Topic> <Month YYYY>.md` (verdict, top 5, claim table, raw findings, sources, open questions) plus a line in `00 Index.md`.

## 9. Share page (only if step 1 chose one)
- One self-contained HTML file, phone-first. Check it at 390px wide before showing it.
- PDF: a 2-page summary printed from its own HTML. Open it and check nothing is cut off.
- Show the user the local file first. **Ask before publishing.**

## 10. Report
Verdict first, then the top 5, then one next action under 2 minutes. List any `AGENTS.md` rule you couldn't follow.
