# Dialogue reader lifecycle and stage RED assignment

## Process and scope

Read `/home/ai/.config/opencode/skills/TDD/RED.md`,
`docs/dialogue-reader-plan.md`, and the implemented dialogue authoring/parser and
pure reader contracts. RED ONLY: migrate authorized obsolete dialogue tests and
add lifecycle/stage assertions. Return failure evidence, then stop. No production
edits, GREEN, notes files, commits, UI/browser tests, or supplied JS changes.

Permitted files: `src/editor/execution.test.ts`, `format.test.ts`,
`block-registry.test.ts`, `slot-wires.test.ts`, `store.test.ts`, and a new
`src/editor/stage-primitives.test.tsx` for server-rendered markup only. Do not
create parallel runtime suites when execution.test.ts already owns the behavior.

## Established semantics and planned public contracts

The User requests fixed markup messages with plain number/string interpolation:
color tags become styled spans; markers divide phases. The reader waits at a
marker under existing end-time barriers, then resumes at the next phase start.
Whole message slot binding is intentionally removed. Instead `<% message %>`
declares mixed `arg:message`, which can bind either concrete slot type. Existing
geometry, default speed30, ignored skip, final OK completion, and owned cleanup
are preserved. Typed data must include arguments, phaseLengths, phaseMarkers;
use actual createData(length) plus message-field commit or valid explicit data.
Do not add legacy production fallbacks.

StageDialogueCard planned contract replaces `text` with `document: TagNode`,
retains UTF-16 `revealed`, geometry/id/label, and changes `confirm` to
`(() => void) | null`. Null means confirmation is not available yet. Reader
completion (not just cursor equaling text length) enables it: a terminal marker
may still be waiting for the last phase start. StageActions adds
`enableDialogueConfirmation(id, confirm): void`. `updateDialogueReveal` remains.
The renderer uses structured reveal, nested color spans and React text escaping,
not raw HTML. It renders OK only for a nonnull confirm capability. No duplicate
flat text is stored; tests inspect flattenText(card.document) as needed.

One container owns one reader and one stage primitive. Marker occurrence i
fulfills phase i's execution and waits for start of phase i+1. Duplicate names
are distinct occurrences. Intermediate phase termination must not reset/readd
the stage or reveal. Last phase waits for OK after all reveal/marker waits;
empty last segment enables OK only after that last phase starts. All marker
waits obey ordinary barriers, including other-track blockers. Phase snapshot IDs
use existing phaseBlockId (single dialogue phase is now ~0). Do not change
runner semantics to accommodate fixtures.

Dialogue uses a private owned 16ms setTimeout frame adapter with Date.now for
the pure reader clock. Therefore avoid exact wall-clock assumptions inherited
from setInterval; use fake timers and enough frames to reach observable reveal
states. Do not replace pacing tests here: pure virtual-reader.test.ts already
tests exact injected-clock pacing. No browser frame API in pure core.

## Required tests and migrations

- Migrate old whole-message bindings to declared `<% message %>` argument
  bindings, preserving accessible/uninitialized/later-only/foreign-track checks.
  Mixed dialogue arguments now accept numeric slots; migrate the former
  wrong-numeric-message-type test into a numeric interpolation success test.
  Retain unrelated numeric-only input/output mismatch restrictions.
- Migrate valid data fixtures/default expectations and compiled phase IDs only
  where dialogue phases() requires it. Preserve same-time partial orders,
  output end-assignment witnesses, failure/disposal cleanup, loop re-entry,
  instance identity, geometry, speed, and skip assertions. Do not weaken whole
  tests or silently remove their scenarios. Format output must flow through a
  string slot to a dialogue template argument; retain inside-span old-value gate.
- Add a real two/three-phase markup dialogue with independent other-track wait
  that holds a barrier after marker reach: cursor and styled document stay put,
  same presentation id persists; next phase resumes only after gate completion.
  Final reveal alone does not complete timeline; final OK does.
- Beginning/end/adjacent/duplicate markers with positive authored phase spans
  must advance one phase per occurrence, not collapse by ID or hang. Include a
  held barrier before final empty segment proving no early OK.
- Interpolated markup-like string remains a text node; actual tags are styled;
  arguments capture at first start, do not reread across phases. Preserve loop
  fresh instances and independent concurrent dialogues.
- Dispose/fail while a frame is scheduled and while waiting at a phase barrier;
  advancing timers/microtasks does not republish stage or resume; no timers left
  owned by that execution. Existing session disposal snapshot stays frozen.
- Static DialogueStage render tests cover partial nested color tree, UTF-16
  reveal, empty unrevealed descendants, literal unsafe-looking values escaped,
  nullable OK availability, span/pixel geometry. These are not UI interaction
  tests and must not be reported as visual verification.

No missing-export helpers needed: production modules already exist. For stage
contract typing use transparent temporary local test fixture types/casts only
if needed in RED; identify them for GREEN removal. Do not hide semantic failures
behind imports or mock away the reader. Preserve original comments.

Run `pnpm exec vitest run src/editor/execution.test.ts src/editor/format.test.ts src/editor/block-registry.test.ts src/editor/slot-wires.test.ts src/editor/store.test.ts src/editor/stage-primitives.test.tsx`.
Report tests changed/deleted and why, failures, assumptions and temporary typing.
Then STOP for personal Lead semantic audit.
