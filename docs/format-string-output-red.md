# String output iteration: Implementation Plan and RED-only assignment

## Scope and authority

Format must produce text that can feed a string slot. Preserve numeric outputs,
typed slot accessibility, and assignment at end termination, not Promise
settlement. This iteration implements no Format block, parser, or mixed input.
The cancelled assignment in format-output-task.md remains revoked.

## Intended generic contracts

- BlockOutputs supports number|string values.
- OutputPanelField declares its value type with optional `type: SlotType`;
  omission retains the established numeric contract.
- numberOutput keeps its existing call signature and numeric emission contract.
  Add stringOutput with the same specification shape and string-only emit.
  Its returned field declares `type: "string"`; definitions derive that type.
- Static and effective instance properties use the same output type derivation.
- OutputSlotField accepts optional `type: SlotType` (default number); BlockPanel
  passes the declared type. The picker offers matching accessible slots.
- Existing generic binding checks, output wires, and session assignment consume
  the declared type. Do not add per-kind branches or a parallel registry.

## Sequential execution

1. RED-only tests, then stop.
2. Lead personally audits the test predicates and failure evidence.
3. Separate GREEN-only assignment implements the reviewed contracts.
4. Lead personally reviews/refactors and reruns tests.

## RED-only delegation

Read /home/ai/.config/opencode/skills/TDD/RED.md. Modify only these existing
test files: src/editor/block-registry.test.ts,
src/editor/execution.test.ts, src/editor/panel-widgets.test.tsx,
src/editor/slot-wires.test.ts. No production edits or skeletons are authorized:
all production modules already exist. No commits. Do not implement GREEN.

Use a test-only synthetic definition and the real session/store/registry APIs,
following existing registration/cleanup conventions. Before stringOutput
exists, use a namespace import and an explicit throwing test helper for its
absence rather than an import error or a production skeleton. Type errors for
the intended API may remain in RED; meaningful runtime failures are required.

Cover declaration/helper emission (including empty string), static/effective
output type, string output -> string slot -> dialogue message, binding rejection
for numeric slot/foreign-track slot, typed output wires, and picker filtering.
Retain existing numeric tests. For timing, hold progression with an independent
execution so the producer has settled before an inside-span reader observes
the old value; a reader at the producer end must see the produced string.
Assert values and necessary partial orders, not same-time cross-track order or
notification counts. Existing initialization precedence must remain unchanged.
Static panel tests establish markup/filtering only, not browser interaction.

Run pnpm exec vitest run with the changed test paths. Return the exact command,
observed functional failures, modified tests, and assumptions; STOP for audit.
