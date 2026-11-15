# Mixed-value inputs: Implementation Plan and RED-only assignment

## User decision and scope

For Format placeholders, the User said "the slot accepts both type of value" in
answer to whether one input accepts numeric and string slots; they approved
Calculate-style derived arguments, blur commit, removal disconnection, and
invalid-format run blocking. This iteration supplies the generic input contract
and controls only, not Format itself. Slots retain their declared number/string
types. An input may accept either without coercing slot values.

## Design

- Add SlotValueType = SlotType | "number|string" in the existing slots module
  and acceptsSlotType(expected: SlotValueType, actual: SlotType): boolean.
  Centralize acceptance here rather than duplicating union checks.
- SlotProperty/BoundSlotProperty/SlotTypeBinding allow SlotValueType for input
  acceptance. Outputs still declare concrete SlotType through OutputPanelField.
- Add ValuePanelField<T>: kind "value", section "input", slot true,
  value(data): number|string, commit(data,value): T. Add valueInput(spec),
  resolving literal or slot value unchanged. This is a typed panel-field variant,
  not a reinterpretation of numeric fields.
- deriveSlotProperties derives input type "number|string" for value fields.
  Existing numeric/string properties are unchanged.
- Store binding/conversion, validation, slotChoices, and App drop targets use
  acceptsSlotType. Rails and wires retain the concrete source slot color/type;
  input wire type must come from its source slot, not accepted-type metadata.
- Generic ValuePropertyField shares useSlotSource/SlotSourcePicker. It shows a
  Number | String badge and accepts both types of accessible slots. For literal
  input, use text with string semantics (default empty); if authored value is
  numeric, show a numeric control preserving that type. Do not infer a number
  from digit-looking text or change an existing bound value. No new literal-type
  switching UI is needed by the request. Bound names, unbinding, unavailable and
  read-only behavior follow existing controls. Explicitly label literal source
  "Literal" in the mixed picker; existing picker labels stay unchanged.
- BlockPanel renders the generic field; no per-kind branches.

The literal policy preserves text faithfully, while both kinds of slot supply
their actual values. Number 123 and string "123" format identically; the slot's
stored type is not changed to produce that text.

## RED-only delegation

Read /home/ai/.config/opencode/skills/TDD/RED.md. Tests only. Permitted existing
files: src/core/slots/numeric-slots.test.ts,
src/editor/dynamic-fields.test.ts, src/editor/panel-widgets.test.tsx,
src/editor/slot-wires.test.ts, src/editor/execution.test.ts.
Use synthetic definitions with actual registry registration/cleanup when needed.
No production edits, Format code, skeletons, commits, or GREEN. For absent public
helpers/components, use namespace access with an explicit throwing test helper
so missing export imports do not prevent execution. Type errors for planned APIs
are allowed during RED, but observe meaningful runtime failures.

Cover valueInput literal/slot resolution unchanged (number, string, empty text),
derived acceptance, validation of both types, store same/shared/foreign/missing
bindings, preservation through conversion, numeric/string restrictions unchanged,
panel static literal/bound/unavailable/read-only markup and both slot choices,
and concrete numeric/string wire types. Use real session reads for both types;
retain existing uninitialized-slot rejection. No DOM/browser interaction tests.

Run only the changed focused test files, report observed failure output and
assumptions in docs/Implementation_Notes.MixedInputs.md, then STOP. Lead audits
notes/tests before a separate GREEN assignment; Lead owns REFACTOR.
