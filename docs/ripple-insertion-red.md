# RED-only assignment: global ripple insertion

Read `docs/dialogue-reader-plan.md` (ripple unit contract) and
`/home/ai/.config/opencode/skills/TDD/RED.md`.

Write functional tests only in existing `src/editor/store.test.ts`. No production
edits, no GREEN, no skeleton needed because the store module exists. Where the
new method is missing, a temporary typed helper may throw an explicit missing-API
error; no duplicated insertion implementation in tests.

Test public store behavior:
- Multiple tracks: before, ending-at, crossing, starting-at and following blocks;
  insert two cells at 3; assert actual start/length and preserved identity/data.
- Nested/touching loops map endpoints recursively without changing tree or IDs.
- Shared/local numeric/string initializations shift at and after insertion;
  values, path identities and bindings remain; include an orphan initialization
  seeded through setState, since ripple must preserve authored data.
- Existing media fade geometry: insert inside fade-in/body/fade-out and at shared
  boundary, observe compiled phase endpoints and synced duration through real
  sound/animation definitions. Fade absence stays absent. Use representative
  boundary fixtures rather than imposing incidental callback counts.
- Non-phased synced and unsynced duration behavior uses existing length-change
  contract. Verify no unrelated data, BPM, geometry or selection edits.
- Position zero, insertion beyond all content, zero amount, negative inputs;
  invalid input returns false with state unchanged, no duplicated integer tests.

Run `pnpm exec vitest run src/editor/store.test.ts`, report meaningful failure
output, changed test descriptions and assumptions, then STOP. No implementation
notes file, commit, further delegation or production implementation.
