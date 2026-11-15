# String output GREEN-only assignment

Read the Implementation Plan in docs/format-string-output-red.md and
/home/ai/.config/opencode/skills/TDD/GREEN.md. RED is complete: the Lead read
the full four-file test diff and personally reran the focused command, observing
8 failures / 147 passes. The timing test observes producer completion while
the gate still holds logical time, so the inside read detects early assignment.
Declaration, picker, and wire failures independently demonstrate hardcoded
numeric output assumptions. Same-time start order is not specified by tests.

Implement only the string-output contracts in that plan. Preserve numeric
behavior and existing lifetime/assignment ownership. Both helpers must declare
their own emitted type consistently (numberOutput must not accidentally declare
string). Use the existing SlotType instead of a separate type list.

Production scope: src/blocks/block-definition.ts, block-inputs.ts,
src/core/execution/timeline-runner.ts, src/editor/block-panel.tsx,
panel-widgets.tsx. If another production file is genuinely required, explain
why before expanding scope. Existing generic store/session/wire consumers
should work through their current contracts without kind branches.

In the four RED test files, replace the temporary missing-helper namespace
wrappers with the real stringOutput import and remove double casts used only
because the field lacked type. Do not weaken assertions. Replace the newly
added foreign-slot rejection's incidental numeric-error wording assertion with
toThrow() if it remains. No other test changes without reporting a concrete
typing necessity. Do not implement mixed inputs or Format. Do not commit or
perform Lead REFACTOR.

Run the focused four-file command, pnpm typecheck, and pnpm test. Return changed
contracts/files, actual results, and any uncertainty (<4000 characters), then
stop for Lead review.
