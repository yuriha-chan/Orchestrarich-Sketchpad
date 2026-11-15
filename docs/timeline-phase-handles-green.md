# Generic timeline phase handles — GREEN only

Read docs/timeline-phase-handles-red.md for the bounded implementation plan and
/home/ai/.config/opencode/skills/TDD/GREEN.md for procedure.

Lead personally read all six tests and the skeleton and accepted the reported
RED: five failures, one geometry witness passing. No RED reproduction is needed.
Lead scoped the geometry assertions to their respective surface spans and
removed historical wording from a test name; no behavior changed.

Implement only src/editor/timeline-phase-boundaries.tsx,
src/editor/timeline-fades.tsx and src/editor/App.tsx. Move the existing phase
marker map intact into TimelinePhaseBoundaries. Remove markers from the fade
surface (keep phasePositions for fade geometry). Import and render the generic
component once in App immediately after optional fade surface, independent of
timelineFades. Preserve gesture handling and CSS; no kind branches or flags.

Do not edit tests or other production files. Run pnpm exec vitest run
src/editor/timeline-phase-boundaries.test.tsx and pnpm typecheck. Return exact
results/files and any unresolved issues, then stop for personal Lead REFACTOR.
No commits, notes documents, browser tests, or unrelated file changes.
