# Format integration: GREEN-only assignment

Read /home/ai/.config/opencode/skills/TDD/GREEN.md and the design in
docs/format-integration-red.md. RED has been personally audited; evidence and
Lead corrections are in docs/Implementation_Notes.FormatIntegration.md.

Implement only src/blocks/format.ts and its import/registration in
src/blocks/builtin-blocks.ts. Reuse parseFormat, valueInput, stringOutput and
generic dynamic fields/validation. Follow Calculate's execution/data patterns,
but retain mixed argument values and initialize new arguments to empty string.
Use own-property checks during reconciliation for reserved-like identifiers;
no execution-time fallback defaults. Resolve using the same declared input
objects into a null-prototype map, then render and emit the string output.
Malformed committed text stays authored and is rejected by generic validation.

Do not alter tests or prerequisite contracts, add kind branches, refactor other
blocks, commit, or implement unrelated features. If an actual scope blocker is
encountered, stop and report it. Run the two focused suites and pnpm typecheck;
append actual results and implementation choices to the integration notes.
Return files, results and any uncertainties, then stop for Lead REFACTOR.
