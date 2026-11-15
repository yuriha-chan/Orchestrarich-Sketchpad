# GREEN-only assignment: global ripple insertion

Read `docs/dialogue-reader-plan.md` and
`/home/ai/.config/opencode/skills/TDD/GREEN.md`.

RED completed: 13 new tests failed with missing store rippleInsert API, 146 existing
tests passed. Lead personally audited all added tests, including actual endpoint
expectations (ending-at block has start 2, length 3 after insertion 2@3), nested
loops, typed slots/orphans, media phases and duration. Lead corrected a misleading
test name: inserting in body preserves fade lengths, but moves fade-out start.
Do not reproduce RED or weaken assertions.

Implement only the ripple unit in the plan. Allowed production files:
- src/editor/store.ts
- src/blocks/block-definition.ts
- src/blocks/media-data.ts
- src/blocks/animation.ts
- src/blocks/sound.ts

Add the public typed API and optional block-owned onSpaceInsert hook exactly as
specified. A private store helper for the atomic operation can be shared with
later authoring integration; avoid a second store or registry. Use checked Integer
conversion for computed coordinates where required by current types, without
duplicated fractional validation inside typed commands. Recurse loop trees once;
mutate initialization boundary numbers in place without unneeded slot-union casts.
Use existing duration-sync operation in media insertion. No per-kind store logic.

Test edit permitted only to replace the temporary missing-method helper with a
direct typed call; retain its wrapper if this minimizes churn. Do not edit other
tests or add new features, UI controls, markup/parser/reader code or notes files.
Run focused store suite and pnpm typecheck; report exact edits/results and STOP
for Lead personal refactor. No commit.
