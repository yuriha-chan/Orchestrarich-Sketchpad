# String output iteration

## Requirements and implementation

Format requires a string result. Output fields declare SlotType, with omission
retaining numeric behavior. numberOutput and stringOutput fix their own emitted
type; output property derivation and the existing store/session/wire machinery
consume that declaration. The output picker receives it from BlockPanel.
BlockOutputs carries number|string. Assignment remains owned by end termination.

## RED audit and GREEN

The RED delegate reported eight functional failures; the Lead read all four
test diffs and verified that declarations, picker filtering, output wire type,
and actual session output timing are covered. The timing witness observes a
settled producer while a gate holds progression, then checks the old value
inside its span and the produced value at its end. Existing numeric tests stay.

GREEN exposed a test-only partial-mock inconsistency: blockDefinition was mocked
but boundSlotProperties still used the real registry. The Lead rejected changing
production execution for this setup and registered the synthetic definition in
the real test registry, with cleanup. No session ownership changes were needed.
The foreign-slot rejection checks failure rather than incidental error wording.

## Lead refactor review and checks

The Lead reviewed the five production diffs. Output declarations remain the
single source of type; there is no parallel output registry or block-kind branch.
The numeric default is an explicit compatibility contract, not a fallback for
invalid runtime state. The two small typed emission helpers require no extra
abstraction. Lead corrected the test registry integration directly.

After review, the four focused files passed 155 tests and pnpm typecheck passed.
Full regression is required again after subsequent Format integration. Static
picker tests do not establish browser interaction or layout correctness.

The User clarified that the Lead need not reproduce RED: read implementation
notes and failure evidence, then perform semantic review. Future RED audits use
that procedure; GREEN and post-refactor verification still run.
