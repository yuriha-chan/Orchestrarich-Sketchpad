# Virtual reader RED assignment

## Scope and process

Implement tests only for the pure supplied reader algorithm. Read
`/home/ai/.config/opencode/skills/TDD/RED.md`. Stop after meaningful failures and
return evidence. Do not implement GREEN, modify dialogue/stage/fixtures, create
implementation notes, commit, or touch supplied source files. The Lead audits
tests before a separate GREEN assignment.

This is the first bounded part of runtime integration in
`docs/dialogue-reader-plan.md`. Source authority is `virtual_reader.js` and
`virtual_reader_display.js`; structured text is already implemented in
`src/core/text/styled-text.ts`. Preserve the supplied pacing, not the old
dialogue interval's code-point behavior.

## Public API

Create tests `src/core/text/virtual-reader.test.ts` and, only to permit imports,
a typed throwing skeleton `src/core/text/virtual-reader.ts` exporting:

- `TextRenderTarget` with `setDocument(root: TagNode): void` and
  `setReveal(cursor: number): void`.
- `PhaseBoundary` with readonly `offset: number`, `id: string`.
- `ReaderContext` with `clock.now(): number`,
  `clock.nextFrame(): Promise<number>`, and `phase.reach(id): Promise<void>`.
- `startReader(root, target, phases, context, charsPerSecond = 20): Promise<void>`.

Import TagNode and flattenText from the existing styled-text module, do not
duplicate their implementation. Inputs follow the authored contract: markers
ordered at valid UTF-16 offsets, positive finite speed. No speculative input
validation. No DOM, React, real frame scheduler, or cancellation API belongs in
this pure unit; execution-owned scheduling/cleanup comes in the next unit.

## Required observable behavior

Adapt supplied `start` without changing its algorithm. Set document and cursor
zero first. Await every marker at cursor zero before requesting frames. Each
accepted frame reveals one UTF-16 code unit. `1000 / charsPerSecond` is the base
threshold; preceding `。`, `？`, `！` multiply by seven and current `…` by five
(both factors apply when applicable). Threshold compares elapsed + 0.2 * delay.
After reveal, delay adds elapsed minus threshold; reset delay if it exceeds 2000
before threshold check. Consecutive markers at a cursor are awaited in occurrence
order (including duplicate IDs); no following text appears before their gates
release. After marker waiting, clock origin and accumulated delay reset. End
markers must be awaited before completion, even for empty text. Preserve styled
document unchanged; interpolation/parser behavior is outside this unit.

Tests use a deterministic injected clock with explicit frame resolution and
controlled marker gates. Test API observations, not local variable structure.
Cover ordinary/custom/default speed, supplementary Unicode/UTF-16 cursor,
punctuation thresholds, delay compensation/reset, beginning/adjacent/duplicate/end
markers, no-marker empty completion, and phase wait clock reset. Assert target
calls and marker calls. Do not assert unspecified event-loop microtask counts.
Use bounded microtask flushing where necessary and resolve outstanding gates.

Run `pnpm exec vitest run src/core/text/virtual-reader.test.ts`. Report files,
test cases, exact failure evidence, and any assumptions, then STOP.
