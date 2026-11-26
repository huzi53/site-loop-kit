---
name: vault-check
description: Read-only health check of an Obsidian vault used as an AI's memory - broken links, missing frontmatter, stale notes. Use for /vault-check or "is my vault healthy".
---

# Vault check

1. Find `<toolkit>/tools/vault-check.py` (`<toolkit>` = the clone path in your rules file, else `~/claude-code-toolkit`; ask if missing) and the vault path (from your rules file; if unknown, ask). Optional: Claude Code's memory folder for this project (`~/.claude/projects/<project>/memory/`, the one with `MEMORY.md`) to check it too.
2. Run `python -I <script> <vault> <memory folder>`. It only reads.
3. Reply with the problems grouped by type, worst first, at most 5 per group, and one next action under 2 minutes. Fix nothing until the user says which ones.
