# Dialogue reader integration plan

## Established behavior

- Use the supplied virtual reader pacing and structured reveal in dialogue.
- Fixed non-slottable message template supports color tags, named phase markers,
  and Format-style `<% name %>` plain number/string interpolation. Interpolated
  values cannot introduce markup or phases.
- Marker-delimited text segments are execution phases with existing timeline
  barriers and container ownership. Boundaries are draggable. New phase spans
  divide available cells evenly; short placements expand through global ripple.
- Ripple shifts following coordinates right, expands crossing spans, and shifts
  loop markers too. Preserve slot initialization context paths and identities.
- Preserve geometry, configurable reveal speed, final OK completion, ignored
  skip, and execution-owned cancellation/cleanup.

## Ordered bounded units

1. Global ripple store command and block-owned insertion data operations.
2. Markup parser yielding styled tree, interpolation declarations and phase
   boundaries; no interpretation of embedded values as markup.
3. Generic fixed-template authoring expansion/reconciliation and dialogue phase
   geometry/gestures, using existing definition-driven editor contracts.
4. Reader runtime and styled stage presentation, bridging phase promises to
   existing execution lifecycle without framework dependencies in core.
5. Regression checks and user-run visual verification.

Each unit has a RED-only assignment, personal Lead semantic test audit, separate
GREEN-only assignment and personal Lead refactor/checks. Do not recreate deleted
implementation-note documents. Delegation evidence is returned in the report.
No commits are authorized for this task yet.

## Ripple unit contract

Public store API: `rippleInsert(position: Integer, amount: Integer): boolean`.
Nonnegative position and positive amount insert space. Negative position/amount
returns false without edits; zero amount is a successful no-op. Fractional values
are excluded by the established Integer contract, not duplicate runtime guards.

For any timeline coordinate t, insertion maps t to t+amount when t >= position,
otherwise leaves it fixed. Apply this to block starts/ends, all recursive loop
starts/ends, and all slot initialization boundaries (including orphan entries).
Thus a block ending exactly at insertion grows, one starting there shifts, and
one strictly crossing grows. Keep IDs, track order, bindings, selections, loop
tree shape and initialization paths unchanged. No per-kind store branches.

Block data belongs to definitions. Introduce optional
`onSpaceInsert(data, offset, amount, length)` where offset is insertion relative
to block start and length is the original block length. Call only for grown
blocks, with offset in (0,length]. Definitions without it use existing
onLengthChange with the resulting length, or retain data if neither exists.
Media definitions own mapping fade boundaries by the same insertion rule and
duration-sync updates. Positive existing fades remain their phase identities;
absent fades remain absent. No UI entry point is added in this unit: subsequent
dialogue authoring invokes the command as part of an atomic edit.

Apply the operation as one store transaction. Monotonic coordinate mapping
preserves authored non-overlap and loop containment; block-owned phase geometry
must use the same mapping so existing loop/phase constraints remain true.
