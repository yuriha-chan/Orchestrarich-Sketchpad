# Mixed-value input GREEN assignment

Read docs/format-mixed-input-red.md and
/home/ai/.config/opencode/skills/TDD/GREEN.md. Lead read the complete notes and
all five test diffs. RED's 28 reported failures establish missing APIs and exact
numeric-only filtering assumptions. No Lead RED reproduction is required.

Semantic audit: tests check actual unchanged values, both accessible slot kinds,
foreign/missing rejection without destroying an existing binding, conversion
retention, read validation, static controls and concrete source-wire type. They
do not infer parser meaning or assert arbitrary execution order. No test
correction is required before GREEN. Geometry coordinates follow existing layout
contracts, not an unrelated proposed visual design.

Implement only the plan's generic mixed input unit, no Format or commit.
Production scope: core/slots/numeric-slots.ts, core/blocks/contracts.ts,
blocks/block-definition.ts, blocks/block-inputs.ts, editor/store.ts,
editor/panel-widgets.tsx, editor/block-panel.tsx, editor/App.tsx,
editor/slot-wires.ts. If outputWires' type narrowing needs attention, retain
concrete output semantics; use source slot type for actual rendered wire color.
No per-block-kind checks. Preserve number/string-only input restrictions.

Reuse the slot source picker and source lookup rather than duplicating its
menu/event lifecycle. The mixed literal source is named Literal; concrete
pickers' labels remain. Text literal editing must commit on blur, with Enter
causing blur once. Numeric authored literals may reuse PropertyNumber with its
existing numeric conventions. No automatic numeric parsing of text literals.

Remove all temporary namespace missing-export helpers and double/as-never casts
whose only purpose was missing planned APIs. Use real typed imports/specs. Keep
existing generic definition packing casts only where actually needed. Do not
weaken tests. Report necessary test typing changes.

Run the five focused test files and pnpm typecheck; append GREEN evidence to
docs/Implementation_Notes.MixedInputs.md and stop for Lead personal refactor.
Return concise report (<4000 chars).
