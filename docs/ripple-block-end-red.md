# Ripple block ends — RED only

User correction: "inserting at block end => no block resize". This changes the
older end-inclusive rule for blocks only. Preserve crossing growth, starts at
insertion shifting, loop endpoint and initialization mapping. Preserve automatic
dialogue marker expansion by explicitly increasing its target length after ripple
at its old end; other blocks ending there must not grow.

Bounded implementation plan: rippleBlocks leaves end==position fixed (end>
position shifts); starts retain >= rule. Existing onSpaceInsert/onLengthChange
hooks run only for grown blocks. In editBlockData atomic candidate, ripple then
explicitly grow target by missing cells; fit new data to that length. Reuse current
transaction/pruning/validation; no flags or duplicate ripple algorithms.

Read /home/ai/.config/opencode/skills/TDD/RED.md. Edit existing tests ONLY:
src/editor/store.test.ts and src/editor/dialogue-authoring.test.ts. Change existing
ending-at expectation to unchanged span; add media ending-at witness proving fades
and synced duration unchanged. Change dialogue external final-end insertion test
to unchanged geometry/phases. Strengthen auto-marker-expansion test with another
track block ending at the same insertion: explicit dialogue grows, peer stays.
Preserve existing crossing/start/following, loop, init, atomic rollback and phase
assertions. Do not rewrite unrelated fixtures.

Run pnpm exec vitest run src/editor/store.test.ts src/editor/dialogue-authoring.test.ts.
Report failure counts and actual failures, assumptions and changed files. Stop
after RED for personal Lead audit. No production edits/GREEN/notes/commits/UI tests.
