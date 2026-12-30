# Checks before pushing

1. No private strings: privacy grep (real name, email, local paths, private project names, personal links) finds nothing.
2. No secrets: secret-scan regex finds nothing; no `.env`, `node_modules/` or `ui-baselines/` in `git ls-files`.
3. `node tools/ui-check.mjs --self-test` prints SELF-TEST PASS.
4. `python -I tools/vault-check.py --self-test` and `python -I tools/unlinked-mentions.py --self-test` print `self-test ok`.
5. Every third-party item in CREDITS.md links to a real repo with its licence; nothing third-party is copied in.
6. Every file linked from README.md exists.
7. Plugin manifests are valid JSON and each marketplace `source` folder exists.
8. Git identity is the noreply address.
9. `claude plugin test mods/<name>` passes for all 4 mods, and `node mods/huzi-tips/hooks/work-log.test.cjs` prints `work-log: all pass`.
