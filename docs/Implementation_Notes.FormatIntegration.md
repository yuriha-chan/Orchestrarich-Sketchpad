# Format block integration: RED notes and failure evidence

## Scope

RED-only work for `docs/format-integration-red.md`. Only the two permitted test
files were edited. No production file, `src/blocks/format.ts`, skeleton, commit,
GREEN, or refactor change was made. Existing prerequisite work in the working
tree was preserved.

## Files changed

- `src/editor/format.test.ts` (new feature suite, 17 tests)
- `src/editor/block-registry.test.ts` (registry expectation and capability check)

## Command and observed result

```
pnpm exec vitest run src/editor/format.test.ts src/editor/block-registry.test.ts
```

Observed:

```
Test Files  2 failed (2)
     Tests  20 failed | 36 passed (56)
```

`pnpm typecheck` also passed with no output.

### Failure categories

All 20 failures are the intended missing-`format` failures:

- 1 registry expectation failure:
  `expected [ 'dialogue', ... ] to deeply equal [ ... 'format' ]`
- 19 per-test functional failures:
  `Error: Unknown block kind "format"` from
  `blockDefinition` at `src/blocks/builtin-blocks.ts:34`.

The `format.test.ts` module itself loads. There is no module-resolution failure
because the suite never imports `src/blocks/format.ts`; it uses the existing
`blockDefinition("format")`, `effectiveFields`, `effectiveSlotProperties`, store
and `TimelineSession` APIs. The 36 passing tests are the pre-existing
`block-registry.test.ts` tests, which still pass.

## Coverage

### `format.test.ts`

- Definition: empty default format `{ format: "", arguments: {} }` is valid with
  no argument inputs and one string output; generic text field labeled `Format`.
- Repeats: one value argument per distinct placeholder in first-occurrence order.
- Mixed literals: independent numeric and string literal commits, including
  changing an argument from number to string and string to number.
- Unicode and reserved-like names (`café`, `变量`, `out`, `__proto__`) resolve to
  distinct argument keys; `arg:out`, `arg:__proto__`, and `@out` do not collide.
- Incomplete format: recognized names (`x`, `y`) survive, authored text is kept,
  and both the field error and definition `validate` are truthy.
- Malformed formats (`<% %>`, unmatched `%>`, invalid name) expose visible field
  and definition errors while retaining the authored text.
- Per-instance store arguments are independent.
- Removal: an invalid commit that drops `y` prunes only `y`'s binding; a
  reintroduced `y` starts as empty text and its old binding is not restored;
  surviving `x` literal and binding are retained.
- Unavailable binding: a still-declared argument binding survives removal of its
  slot and a later format edit.
- Execution: numeric/string literals render into a string slot consumed by a
  dialogue block; numeric and string arguments resolve from bound slots;
  repeated Unicode and reserved-like names render without collisions.
- Empty format and empty string argument render as empty text.
- Timing: Format settles at t=0 but a gate holds logical time; the inside reader
  at t=1 still sees the old slot value, while the end reader at t=3 sees the
  formatted result assigned by end termination.
- Session rejects a malformed committed format before any start, execution, or
  stage effect; correcting the format recovers real output.
- A string result bound to a numeric slot is rejected before any start.

### `block-registry.test.ts`

- `format` is expected in the builtin kind list.
- Default data from `createData` is `{ format: "", arguments: {} }`.
- Capability check: default data validates, the block declares a text field
  labeled `Format`, and its sole slot property is the string output `@out`.

## Assumptions recorded for Lead audit

- `FormatData` is declared locally in the test as
  `{ format: string; arguments: Record<string, number|string> }` because the
  plan forbids importing an absent module. Runtime assertions use only the
  registry/field/store/session APIs.
- Argument fields are expected to be generic `kind: "value"`, `section:
  "input"`, `slot: true` fields labeled with the identifier, with derived input
  type `number|string`.
- The plan explicitly names `arg:<identifier>` and `@out`; the reserved-name
  test asserts those keys. The output property label and block label are not
  asserted, only its key, direction, and string type.
- The Format text field is located by `kind: "text"` plus `label: "Format"`; its
  section is not asserted because the plan specifies only the label and generic
  text field.
- "Unavailable binding preservation" is interpreted like the existing
  dynamic-field test: a still-declared binding remains after its slot is removed
  and a format edit follows.
- Removal uses the invalid format `"<% x %> and <% 1x %>"` so the parser still
  recognizes `x` while validation fails; this exercises pruning on an invalid
  commit as required by the plan.
- The timing test follows the established string-output session pattern:
  Format length 3 on track 0, a length-1 wait gate on track 1, inside dialogue at
  t=1, and end dialogue at t=3, all with fake timers and the public stage.
- Wrong output type rejection is exercised at session start by binding `@out` to
  a numeric slot and expecting `Invalid slot bindings` with no started instance
  or stage item.
- No browser/UI tests were added.

## Status

Lead semantic audit accepted the definition/store/session assertions against the
materialized plan. Recorded RED evidence was reviewed, not reproduced. Lead
added store reset to execution setup to isolate the recovery test, and moved
timing-test confirmation after typewriter completion so the test follows the
visible OK interaction rather than invoking a hidden action. The independent
gate still proves the producer settled before the inside reader sees the old
value. No production behavior or parser grammar is selected by these tests.

RED audit complete; separate GREEN assignment may proceed.

## Lead REFACTOR and final verification

Lead personally reviewed the Format module and registry change after GREEN.
Argument reconciliation, field declaration/resolution, parsing and end-time
assignment retain their existing owners; no extra editor branch, registry or
parallel output mechanism was introduced. Shared reconciliation with Calculate
was not extracted: their value types, defaults and parsing APIs differ, and a
generic abstraction is unnecessary for this bounded feature.

Lead replaced the success-parser intersection type with FormatParseSuccess and
removed the redundant reparse/null fallback when rejecting invalid syntax.
Execution reads keep the reconciled argument contract without fallback values.

Post-refactor verification passed:

- pnpm typecheck
- pnpm exec tsc -p tsconfig.isolation.json
- pnpm test: 23 files, 720 tests
- pnpm build: existing large-chunk warning remains
- git diff --check

The string-output and mixed-input notes describe prerequisite test changes and
Lead refactors, including test registration cleanup and explicit typed slot rows.
No browser/UI testing or ESLint check was performed; ESLint is not configured.
The User should verify Format editing, source selection, wire colors and the
Format-to-string-slot-to-dialogue interaction in the UI. No commit was requested
for this work. Unrelated untracked files were preserved.

## GREEN implementation

Scope: `src/blocks/format.ts` (new) and its import and registry entry in
`src/blocks/builtin-blocks.ts`. No test, prerequisite, or other block was
altered.

### Implementation choices

- `FormatData` and the `arg:<identifier>` / `@out` keys follow the plan.
  Reconciliation uses `parseFormat(format).variables` and `Object.hasOwn` so
  reserved-like identifiers such as `__proto__` are ordinary prefixed keys and
  removed arguments are dropped. Missing recycled arguments start as `""`.
- The Format field is a generic text field in the `block` section, matching
  Calculate's expression placement; the plan fixes only its label.
- Argument fields come from `valueInput` and are produced by the same
  `argumentField(identifier)` helper used at execution, so declaration and
  resolution share one slot/literal contract.
- Execution parses once, resolves each declared argument into a
  null-prototype map, and calls the successful parse's `render`. Literal
  values are used as authored; there is no execution-time default. A parse
  failure cannot normally be constructed because `validate` rejects the
  placement first; the execution helper still throws rather than substituting.
- Output is a single `stringOutput` at `@out`. Label `Output`, color
  `#db2777`, and icon `Braces` are presentation choices not covered by the
  plan.

### Commands and results

```
pnpm exec vitest run src/editor/format.test.ts src/editor/block-registry.test.ts
Test Files  2 passed (2)
     Tests  56 passed (56)

pnpm typecheck
(no output)
```

GREEN complete. No REFACTOR or commit performed.
