# Format block integration: Implementation Plan and RED-only assignment

## Requirements

User: `add format block. format string examle: "value of x: <% x %>, value of y: <% y %>" x: number or string, y: number or string`.
Clarifications: placeholders contain variable names only; the input accepts both
types; Calculate-style automatic arguments, blur commit, removal/disconnection
and syntax-error run blocking apply; malformed formats are errors.

The parser and generic mixed-input/string-output contracts are implemented.
This iteration connects them through a self-contained block definition and one
builtin registry entry. No per-kind editor branches.

## Design

- src/blocks/format.ts exports FormatData { format: string;
  arguments: Record<string, number|string> } and default BlockDefinitionSpec.
- Default format is empty and valid, with no arguments. Use generic TextPanelField
  labeled Format; its commit reconciles arguments from parseFormat.variables.
- Argument keys `arg:<identifier>` and output key `@out` follow Calculate's
  collision-free convention. Surviving inputs retain authored literal values;
  removed ones are dropped and reintroduced ones start as empty text. Existing
  editBlockData prunes removed-property bindings, including on invalid commits.
- Each argument is valueInput's generic value field. Use the same resolver for
  the field declaration and execution instead of hand-written slot access.
- One stringOutput emits the result. No duration or media phase; execution
  resolves immediately, existing runner assigns at end termination.
- validate and the text field error derive from parseFormat; invalid committed
  formats remain authored and block start before any effect/execution starts.
- Execution resolves arguments once at start into a null-prototype value map
  and uses the successful parse's render API. No eval or repeated interpolation.
  No fallback values at execution/read time: reconciliation owns defaults.

## RED-only assignment

Read /home/ai/.config/opencode/skills/TDD/RED.md. Permitted edits:
src/editor/format.test.ts (new feature suite) and existing
src/editor/block-registry.test.ts (registry expectations and capability checks).
No production edits, skeletons, commits or GREEN. Test via current exported
blockDefinition("format"), effectiveFields/effectiveSlotProperties, store and
TimelineSession. Because tests use existing registry APIs and no absent module
import, a missing module skeleton is unnecessary. The initial functional failure
should be Unknown block kind "format" rather than module resolution failure.

Cover per-instance arguments/repeats/Unicode/reserved-like names including
out and __proto__, literal edits and numeric/string slot bindings, empty format
and empty values, removal/reintroduction and unavailable binding preservation,
incomplete commit with recognized names, visible validation metadata, session
syntax rejection before any start, corrected recovery, real output assignment
to a string slot consumed by dialogue, and wrong output type rejection.
For a timing test, let a gate hold logical time after Format settles before
starting an inside reader that must still see the old value; an end reader
sees the formatted result. Avoid order/count assertions unrelated to those
contracts. Use fake timers and public stage state, no browser/UI tests.

Assertions of parser internals and duplicate parser grammar tests are not
needed. Use declared generic field operations, not test-only reconciliation.
Run pnpm exec vitest run for these two files, record actual failures and
assumptions in docs/Implementation_Notes.FormatIntegration.md, and STOP for
Lead semantic audit. GREEN is a separate later assignment.
