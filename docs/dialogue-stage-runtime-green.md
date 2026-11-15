# Dialogue reader lifecycle and stage GREEN assignment

Read `/home/ai/.config/opencode/skills/TDD/GREEN.md` and
`docs/dialogue-stage-runtime-red.md`. GREEN ONLY, then stop for Lead personal
review/refactor. No commits, implementation notes, browser/UI testing, supplied
JS changes, or unrelated edits.

## Accepted RED and personal audit

Reported focused RED: 33 failed, 310 passed across six files. Missing structured
document, confirmation action, renderer support and phase completion are real
functional failures. Lead read all changed assertions and new stage tests.
Lead directly corrected UTF-16 test expectations (cursor2 splits surrogate in
`A😀B`, cursor3 shows A😀, cursor4 shows all), removed impossible partial-reveal
confirmation fixture, migrated Format fixtures through actual definition
createData/message.commit instead of incomplete objects, and made execution
fixture arguments derive from real message commit. Timer-presence assertions
flush initial async reader microtasks without asserting notification counts.
No RED reproduction required or claimed.

## Production scope and design

Edit only `src/blocks/dialogue.ts`, `src/core/blocks/presentation.ts`,
`src/editor/stage-state.ts`, `src/editor/stage-primitives.tsx`, and CSS only if
needed for structured content. Keep existing authoring/phase geometry code.
Do not change runner/session contracts, pure reader/parser algorithm, other
block kinds, or introduce per-kind editor branches.

- Replace obsolete dialogue interval/flat text with one `startReader` invocation
  per execution container. Parse/instantiate in constructor as already done,
  capturing argument values once at first logical start. Retain instantiated
  root and ordered marker occurrences, not a redundant flattened message.
- One ordered phase-record array owns completion promises (resolve/reject) and
  start gates. Every startPhase returns the corresponding completion promise;
  first start adds one stage dialogue and starts reader, later starts release
  gates. Reader phase.reach advances by occurrence, not marker-name lookup:
  complete preceding phase then await next phase start. Positive phase lengths
  and ordering are established contracts, not reasons for silent fallbacks.
- Final reader completion enables confirmation; only final OK fulfills final
  execution promise. No skip handler. Intermediate terminatePhase retains reader
  and presentation. Whole terminate cancels owned frame timer, revokes subsequent
  writes/continuations and removes stage. Confirmation may remove immediately
  as existing behavior; actual session finalization still owns termination.
- Private nextFrame adapter uses one owned setTimeout(16), resolves Date.now;
  clock.now uses Date.now. Pure reader stays unchanged and DOM-free. No secondary
  playback algorithm. On disposal clear timeout and leave its promise pending;
  do not manufacture cancellation failure or empty catch. Waiting phase gates
  likewise must not restart after disposal. Guard queued reader success/target
  callbacks against finalized lifetime. Unexpected reader rejection must reject
  the active phase so existing runner failure cleanup applies, not be swallowed.
- StageDialogueCard replaces text:string with document:TagNode and nullable
  confirm capability `(() => void) | null`; revealed remains UTF-16 cursor.
  Add StageActions.enableDialogueConfirmation(id,confirm) using the existing
  action/update style; no new presentation registry. Target setDocument publishes
  one initial stage item; setReveal updates its reveal. Renderer calls shared
  revealStyledNode and recursively renders text and span color props (no raw
  HTML, arbitrary prop spreading or arbitrary dynamic HTML tag execution).
  Retain geometry/label/scrolling styles. Render OK iff confirm is nonnull.

## Permitted test cleanup

Remove temporary PlannedDialogueCard interfaces and RED casts only in the six
assigned test files, using real StageDialogueCard types/type-narrowing. Remove
temporary stage action cast. Do not alter behavioral assertions or weaken tests.
If a test problem emerges, report to Lead instead of adjusting its contract.

Run focused six-file command from RED plan and `pnpm typecheck`. Report exact
results, production changes, temporary cleanup and any blockers. Stop before
REFACTOR; Lead personally owns that phase.
