---
name: save-note
description: File a note, decision or open question into the right page of the Obsidian vault. Use for /save-note or whenever something is worth remembering across sessions.
---

# Save note

Save into the vault (path in `AGENTS.md`; if it still says `FILL IN`, ask first) whatever the user typed after `save-note`.

1. **Find the project.** Search the vault's `summary:` and `aliases:` lines for its hub note. No matching project? Copy the 4 files in `vault-template/Projects/Example Project/` (from [obsidian-ai-workflow](https://github.com/huzi53/obsidian-ai-workflow)) into `<vault>/Projects/<New Name>/`, rename each file, and inside them replace `Example Project` with the new name, set `project:` to the new name in lower-case-with-dashes and `updated:` to today. Then add a line for it in `00 Index.md` and a card on `Projects Board.canvas` (if the vault has one). Any other new note: copy the matching one from `Reference/Templates/` in the vault.
2. **Pick one note by type:** a decision → `Decisions` (dated line, with the why); an open question → `Open Questions`; a finding with a source → `Research`; status or next step → the hub. Never leave a loose `.md` file.
3. **Edit** that note, don't rewrite it, and set `updated:` in its frontmatter to today's date. If the answer or status changed, update `summary:` too (and, for a hub, its line in `00 Index.md` and its card on `Projects Board.canvas`).
4. Reply in one line: which note changed.
