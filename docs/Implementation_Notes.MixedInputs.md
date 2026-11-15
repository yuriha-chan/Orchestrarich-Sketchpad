# Mixed-value input iteration: RED notes and failure evidence

## Lead review outcome

The Lead read the notes and complete five-file diffs rather than reproducing
RED. The assertions match mixed-value acceptance and preserve concrete-slot
restrictions; static panel tests do not establish browser editing behavior.

After GREEN the Lead reviewed all production diffs. Slot row typing had been
made optional/non-enumerable to preserve existing equality assertions. Lead
removed that workaround: slot rows carry a required ordinary type field, and
timeline-rows fixtures explicitly include it. Wire lookup owns one map carrying
index and concrete type, instead of parallel maps and a property-type fallback.
Both wire interfaces expose concrete SlotType. Actual wire color therefore
comes from the slot rather than the input's acceptance metadata.

Lead also removed an unnecessary slotEnabled option from the always-slot-capable
mixed control, normalized its source class, and styled the mixed badge using
the existing blue/purple type palette. No duplicate menu lifecycle was added.
The ordinary value-field control uses existing source lookup and picker.

After these edits pnpm typecheck passed and six focused files (including
timeline-rows) passed 191 tests. The earlier non-enumerable implementation note
below records superseded work, not the accepted representation.

## Scope

RED-only work for `docs/format-mixed-input-red.md`. Only the five permitted
test files were edited. No production file, skeleton, Format code, commit, or
GREEN change was made.

## Files changed

- `src/core/slots/numeric-slots.test.ts`
- `src/editor/dynamic-fields.test.ts`
- `src/editor/panel-widgets.test.tsx`
- `src/editor/slot-wires.test.ts`
- `src/editor/execution.test.ts`

## Command and result

```
pnpm exec vitest run src/core/slots/numeric-slots.test.ts src/editor/dynamic-fields.test.ts src/editor/panel-widgets.test.tsx src/editor/slot-wires.test.ts src/editor/execution.test.ts
```

Observed result:

```
Test Files  5 failed (5)
     Tests  28 failed | 147 passed (175)
```

All 28 failures are the added mixed-value tests. The pre-existing 147
tests in these files still pass, including the existing numeric/string
restrictions, uninitialized numeric slot rejection, and concrete wire types.

## Observed failure categories

### Missing planned public APIs

The absent helpers are accessed through namespace imports plus explicit
throwing test helpers, so module loading still succeeds and the failure is
reported per test:

- `acceptsSlotType` is missing from `numeric-slots`, producing
  `Error: Missing export "acceptsSlotType" from numeric-slots`.
- `valueInput` is missing from `block-inputs`, producing
  `Error: Missing export "valueInput" from block-inputs`.
- `ValuePropertyField` is missing from `panel-widgets`, producing
  `Error: Missing component export "ValuePropertyField" from panel-widgets`.

### Derivation still ignores value fields

```text
FAIL src/editor/dynamic-fields.test.ts > mixed value input fields > derives mixed input acceptance for value fields
AssertionError: expected [] to deeply equal [ { key: 'value', …(3) } ]
Expected type: "number|string"
Received: []
```

The planned mixed type is expected in `deriveSlotProperties` for a value field
with `section: "input"` and `slot: true`. Existing numeric and string property
derivation is not changed by the new tests.

### Store binding and conversion do not accept mixed inputs

```text
FAIL src/editor/dynamic-fields.test.ts > mixed value input fields > binds a mixed input to a local numeric slot
AssertionError: expected undefined to deeply equal { value: 'slot-10' }

FAIL ... > binds a mixed input to a local string slot
AssertionError: expected undefined to deeply equal { value: 'slot-11' }
```

The same failure shape appears for shared slots, foreign/missing rejection
after a valid binding, and for retaining numeric or string bindings through
`setBlockKind` conversion. The tests expect `setSlotBinding` and conversion to
accept a numeric or string slot for the mixed property while retaining the
existing restrictions for concrete number/string properties.

### Mixed picker filtering

```text
FAIL src/editor/panel-widgets.test.tsx > slotChoices > offers both concrete types for a mixed acceptance type
AssertionError: expected [] to deeply equal [ 'slot-20', 'slot-21' ]
Received: []
```

`slotChoices` is expected to offer both concrete types for `number|string`,
including shared slots, and still exclude another track's local slot.

### Mixed input wires are absent

```text
FAIL src/editor/slot-wires.test.ts > slotWires > uses the source numeric slot type for a mixed value input wire
AssertionError: expected [] to deeply equal [ { key: 'mixed:value', x: 75, …(3) } ]

FAIL ... > uses the source string slot type for a mixed value input wire
AssertionError: expected [] to deeply equal [ { key: 'mixed:value', x: 75, …(3) } ]
```

The tests expect the derived mixed property to produce a wire whose `type` is
the concrete source slot type (`number` or `string`), not the accepted-type
metadata.

### Session validation and reads

The four session tests fail at registration because `valueInput` is absent.
They are written to observe both a numeric slot value and a string slot value
unchanged, including an empty string, through a real `TimelineSession` and a
real registered synthetic definition. A fourth test keeps the uninitialized
slot rejection requirement and observes no started instance.

## Test coverage summary

- `acceptsSlotType`: matching concrete types, mismatched concrete types, and
  mixed expected acceptance.
- `validateSlotTypes`: mixed input accepted for number/string slots; concrete
  restrictions retained.
- `valueInput`: numeric literal, fake-numeric string literal, empty string
  literal, numeric slot value, string slot value, and no slot read for a
  literal.
- `deriveSlotProperties`: value field derives input type `number|string`.
- Store: local numeric, local string, shared numeric/string, foreign-track and
  missing rejection, concrete numeric restriction, and conversion retention for
  both slot types.
- Panel: mixed badge, string literal, numeric literal control, empty literal,
  both local/shared slot choices, bound numeric/string, unavailable binding,
  read-only disabled controls, and `slotChoices` mixed filtering.
- Wires: concrete source slot type for a mixed input.
- Session: real reads for number and string, empty string, and uninitialized
  rejection.

## Assumptions recorded for Lead audit

- `ValuePropertyField` prop names mirror the existing `StringPropertyField`:
  `placementId`, `field`, `slotEnabled`, `label`, `value`, `valueKey`,
  `boundSlotId`, `trackId`, `editable`, `ariaLabel`, `onCommit`. Extra props
  are tolerated by React; the generic control may omit `slotEnabled` without
  invalidating the tests.
- Literal markup expectation: numeric authored values use a numeric control
  (`type="number"`), all other literals use text semantics (`type="text"`,
  including empty string). No browser interaction or commit timing is tested.
- `valueInput` is treated as the value-field equivalent of `stringInput`:
  the spec keeps `key`, `value`, and `commit`, and `resolve` returns the slot
  value unchanged or the literal value unchanged.
- `validateSlotTypes` behavior for a nonexistent slot is intentionally not
  extended. Missing-slot rejection remains the existing read validation and
  store binding responsibility; the new validation test only covers mixed
  acceptance and concrete mismatch.
- Synthetic mixed definitions are registered in the real `BLOCK_DEFINITIONS`
  array and removed in `finally`/`afterAll`, following existing test
  conventions.
- Wire lane coordinate `x: 75` follows the existing test layout
  (`buildTimelineLayout(16, () => [[]], 110, 20)`), with one input lane.
- No DOM/browser interaction tests were added.

## GREEN evidence

Implemented the generic mixed input unit only. No Format, commit, or REFACTOR
work was performed.

### Production changes

- `src/core/slots/numeric-slots.ts`: `SlotValueType`, `acceptsSlotType`, and
  mixed-aware `validateSlotTypes`; `SlotTypeBinding` accepts the mixed type.
- `src/core/blocks/contracts.ts`: `SlotProperty` and `BoundSlotProperty` accept
  `SlotValueType`.
- `src/blocks/block-definition.ts`: `ValuePanelField`, its union membership,
  and `number|string` derivation for value inputs.
- `src/blocks/block-inputs.ts`: `ValueInputSpec` and `valueInput`; bound reads
  and literals are returned unchanged.
- `src/editor/store.ts`: binding and kind-conversion acceptance use
  `acceptsSlotType`.
- `src/editor/panel-widgets.tsx`: `ValuePropertyField`, mixed `slotChoices`
  filtering, `Number | String` badge, `Literal` mixed-picker label, numeric
  authored literals through `PropertyNumber`, and text literals committing on
  blur with Enter causing a single blur.
- `src/editor/block-panel.tsx`: renders the generic value field without
  per-kind branches.
- `src/editor/App.tsx`: drop target filtering uses `acceptsSlotType`.
- `src/editor/slot-wires.ts`: input wire type is the concrete source slot type.
- `src/editor/timeline-rows.ts`: slot rows expose their source type (see scope
  note).

### Test cleanup

Removed the temporary namespace missing-export helpers and the casts that only
existed because the planned APIs were absent in
`numeric-slots.test.ts`, `dynamic-fields.test.ts`, `panel-widgets.test.tsx`,
`slot-wires.test.ts`, and `execution.test.ts`. They now import
`acceptsSlotType`, `valueInput`, and `ValuePropertyField` directly, and synthetic
mixed fields use `ValuePanelField` without `as unknown as PanelField`. No
assertions were changed or weakened. Definition-registry packing casts remain.

### Scope note

`src/editor/timeline-rows.ts` was outside the listed production scope. It was
required because `slotWires(rows, blocks, layout)` has no slot list argument in
the audited RED tests, and the derived mixed property type is `number|string`
rather than the concrete source type. Slot rows therefore carry their slot type
as non-enumerable metadata; this keeps row identity and every existing
`timeline-rows.test.ts` equality assertion unchanged while giving wire rendering
the actual source type.

### Commands and results

```
pnpm exec vitest run src/core/slots/numeric-slots.test.ts \
  src/editor/dynamic-fields.test.ts src/editor/panel-widgets.test.tsx \
  src/editor/slot-wires.test.ts src/editor/execution.test.ts
Test Files  5 passed (5)
     Tests  175 passed (175)

pnpm typecheck
(no output)

pnpm test
Test Files  22 passed (22)
     Tests  702 passed (702)
```
