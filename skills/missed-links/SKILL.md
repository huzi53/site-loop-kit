---
name: missed-links
description: List Obsidian vault notes that name another note in plain text without linking it. Read-only. Use for /missed-links or "which links am I missing".
---

# Missed links

1. Find `<toolkit>/tools/unlinked-mentions.py` (`<toolkit>` = the clone path in your rules file, else `~/claude-code-toolkit`; ask if missing) and the vault path (from your rules file; if unknown, ask).
2. Run `python -I <script> <vault> --never-linked --out <temp folder>/missed-links.txt`. It never edits the vault and skips `Archive/`. The output file holds vault text, so delete it when done.
3. Reply:
   - **Count:** how many missed links, across how many notes.
   - **Top 5:** the notes most often mentioned but not linked, each with one example line.
   - **Next (under 2 min):** ask whether to add the links to the top 5. Only add them after the user says yes.

If the script errors, say the error plainly and stop.
