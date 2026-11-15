# GREEN-only assignment: dialogue markup and structured reveal

Read `docs/dialogue-markup-red.md`, `docs/dialogue-reader-plan.md`, the supplied
reader/display JS files and `/home/ai/.config/opencode/skills/TDD/GREEN.md`.
The Lead personally read the 39 tests and reviewed the reported functional RED.
Do not reproduce RED. Implement the specified public contracts in only
`src/core/text/styled-text.ts` and `src/core/syntax/dialogue-markup.ts`.
Tests are accepted; no assertion changes. One union-narrowing correction was
made by Lead to the styled-text test; preserve it.

Adapt supplied styled reveal/length/flatten semantics. Parser owns template
structure; reuse parseFormat for interpolation validation and rendering (never
parse interpolated values as markup). First parse error is returned, with
variables recoverable for invalid authoring. Retain marker occurrence order,
including adjacent/edge/duplicate markers. Instantiate offsets after resolved
plain values. No HTML, React, eval, reader clock, runtime/dialogue/store changes.

Run focused suites and pnpm typecheck. Stop before REFACTOR and return exact
evidence, file changes and any uncertainties. Do not create implementation notes
or commits. Do not alter supplied JS or unrelated changes.
