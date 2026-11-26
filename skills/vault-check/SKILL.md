---
name: vault-check
description: Read-only health check of an Obsidian vault used as an AI's memory - broken links, missing frontmatter, stale notes. Use for /vault-check or "is my vault healthy".
---

# Vault check

1. Find `tools/vault-check.py` in this toolkit (search for `**/tools/vault-check.py` if needed), the vault path and, if there is one, your agent's memory folder (from your rules file; if unknown, ask).
2. Run `python -I <script> <vault> <memory folder>`. It only reads.
3. Reply with the problems grouped by type, worst first, at most 5 per group, and one next action under 2 minutes. Fix nothing until the user says which ones.
