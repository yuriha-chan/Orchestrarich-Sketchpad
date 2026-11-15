# GREEN-only: dialogue authoring

Read `docs/dialogue-authoring-red.md`, accepted test suite and TDD GREEN.md.
Lead read all tests and the delegate's 16 functional failures. Lead corrected an
inconsistent assertion: stored phaseLengths are fitted lengths [3,3,2], not equal
weights [1,1,1]. Added a rejection witness where ripple actually would occur but
the resulting phases violate a loop: the entire transaction must roll back.
Do not reproduce RED. Implement only this authoring unit.

Allowed production: block-definition.ts, dialogue.ts, a dialogue-owned authoring
helper under src/blocks/ if useful, editor/store.ts. Add generic minimumLength
contract, enforce it before span edits, and normalize data edits for participating
definitions via onLengthChange. Work on an isolated Immer candidate to validate
before committing ripple/data/pruning together; do not mutate the original draft
then attempt partial rollback. Reuse private rippleState. Other definitions must
retain existing edit behavior. No dialogue-kind store branches.

Dialogue may store last-valid marker identities as phaseMarkers so invalid text
does not destroy its authored phase layout, and correcting back to the same
markers preserves timing. Create defaults valid for any positive placement length.
Fit phase lengths once in authored data; phases() projects those lengths, not a
second competing fit algorithm. Positive integer proportional fitting with
earliest remainders, preserving exact same-length layouts. No impossible-state
fallbacks for missing argument values or invalid trusted authored structures.

Runtime reader work is next. Minimal transitional runtime adjustment is allowed:
resolve template argument declarations at construction, instantiate/flatten plain
message for the existing reveal mechanism. Do NOT implement new phase runtime,
reader timers or stage rendering here. Do not migrate existing runtime fixtures
or whole-message-binding tests yet; report known compatibility failures separately.
No test edits other than necessary removal of temporary API scaffolds (none
expected), notes, commit, UI or unrelated changes. Run the authoring suite and
pnpm typecheck; report fixture typing needs and stop before REFACTOR.
