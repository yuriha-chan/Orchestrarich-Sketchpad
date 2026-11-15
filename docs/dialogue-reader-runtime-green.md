# Virtual reader GREEN assignment

Read `/home/ai/.config/opencode/skills/TDD/GREEN.md` and
`docs/dialogue-reader-runtime-red.md`. RED is personally audited by the Lead:
19 tests observe supplied pacing, UTF-16 offsets, target calls, marker gates,
delay compensation/reset, and empty text. No RED reproduction required.

Implement only `src/core/text/virtual-reader.ts`. Adapt supplied
`virtual_reader.js` start algorithm as exported `startReader` under the existing
typed skeleton contract. Reuse `flattenText` and `TagNode`; keep pure injected
clock/phase APIs, default speed 20. Dialogue retains authored default 30 later.
Do not introduce cancellation, DOM scheduling, validation, or runtime ownership
in this unit. Preserve source comments if copying any.

No test edits, other production edits, notes files, commits, or REFACTOR. Run
`pnpm exec vitest run src/core/text/virtual-reader.test.ts` and `pnpm typecheck`.
Return changes, results, uncertainties, then stop for personal Lead refactor.
