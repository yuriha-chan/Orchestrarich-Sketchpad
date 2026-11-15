# Ripple block ends — GREEN only

Read docs/ripple-block-end-red.md and /home/ai/.config/opencode/skills/TDD/GREEN.md.
Lead read full two-file test diff; four meaningful failures accepted from report,
174 tests retained passing. No RED reproduction.

Only edit src/editor/store.ts. In rippleBlocks, block end moves only when strictly
greater than insertion position. Start still maps >=; grown block hooks remain.
Do not change mapInserted for loops, slot initialization or internal phase edges.

Preserve auto dialogue expansion in editBlockData's existing candidate: when
missing>0, ripple at old target end, then explicitly increase target.length by
missing (checked toInteger). That target is not shifted by insertion at its end.
Use resulting target length in existing onLengthChange/commit/loop validation.
No special kind check, flags, fallback, new transaction or second ripple algorithm.

No test edits, unrelated changes, notes, UI or commits. Run focused two test files
and pnpm typecheck; report actual results and stop for Lead personal REFACTOR.
