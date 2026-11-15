# RED-only: dialogue template authoring and phase geometry

Read `docs/dialogue-reader-plan.md`, `docs/consultations.md` and TDD RED.md.
User resolves authoring cases: "1 existing rule apply\n2 reject the resize".
Preserve current loop/phase validity: reject edits creating boundaries inside a
contained loop. Reject manual resize below one cell per phase. Automatic ripple
is only for message edits introducing too many phases.

Bounded unit: definition-owned authoring and store integration, not runtime reader.
Use existing public store/definition/compilePlacement APIs. DialogueData will add
`arguments: Record<string,number|string>` and `phaseLengths: number[]`.
Message field becomes non-slottable TextPanelField, blur editing already generic.
`<% name %>` declares mixed `arg:<name>` fields like Format. Preserve remaining
argument values/bindings; remove absent ones, default new/reintroduced values to
empty text. Whole-message binding no longer a valid declared input. Geometry and
speed remain unchanged. Invalid authored templates retain text and recognized
arguments, report field/definition validation; retain last valid phase layout
until corrected. Do not implement reader behavior in this unit.

Valid commit with different marker sequence initializes equal-weight phase lengths
(markers+1). Store fits them to available cells: quotient plus one extra cell for
each earliest remainder phase. Same marker sequence preserves manual timing.
Definition owns fitting positive integer phase lengths. Generic optional
`minimumLength(data): number` hook returns phase count; store data edits invoke
onLengthChange for definitions declaring this contract after computing needed
length. Editing a too-short block ripples at its previous end, globally, by the
missing cells; then commit new data/fitted lengths/binding pruning atomically.
Validate candidate world before committing. No partial ripple if a phase/loop
conflict rejects the edit. No per-kind store branch.

Definition `phases` exposes phase spans, and `timelineGesture` handles boundary
targets via existing host. Drag a boundary relative to original offset, clamped
between adjacent boundaries+1/-1; existing store validation rejects loop-invalid
positions. No media fade behavior on dialogue edge right drag (no-op). Ordinary
resize to allowed length fits phase weights proportionally (positive cells),
same-length updates preserve exact boundaries; phase total always equals span.
`onSpaceInsert` moves internal endpoints at/after offset right, final endpoint is
new length (insertion at final end grows last phase), preserving phase identity.

Permitted tests: new `src/editor/dialogue-authoring.test.ts`; additions to existing
`store.test.ts` or `block-registry.test.ts` only if needed for generic contracts.
Do not rewrite existing runtime tests yet. Cover real field commits through
editBlockData, instance args/slot typing/pruning/unavailable bindings; even split
with remainder; phase handle drag; minimum rejection via resize AND setSpan;
atomic global expansion affecting following/crossing blocks, loop/init; rejection
inside contained loop with complete state unchanged; external ripple mapping
dialogue internal phases; invalid/corrected templates. Real production APIs only,
no duplicate edit algorithms, no mock registry necessary for dialogue.
Observe focused functional failures against existing dialogue, report and STOP.
No production changes, implementation notes, GREEN or commit.
