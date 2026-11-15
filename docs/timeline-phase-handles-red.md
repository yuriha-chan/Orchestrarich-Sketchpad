# Generic timeline phase handles — RED only

## Objective and implementation plan

User requires dialogue phase boundaries to be draggable, with existing phase
semantics. App already calculates layout-resolved phase positions for every
block, but renders handles only within the fade surface. Separate that generic
rendering responsibility from fade coloring without changing geometry, gestures,
phase order, or media behavior.

Intended API: `TimelinePhaseBoundaries({phasePositions})`, exported from
`src/editor/timeline-phase-boundaries.tsx`, accepts readonly number[] and renders
the existing span markers (class block-phase-boundary is-editable,
data-boundary=index, left in pixels, existing title and aria-hidden).
App will render it once independently of timelineFades; TimelineFadeSurface will
retain phasePositions for fade geometry but no longer own markers.

## RED assignment

Read /home/ai/.config/opencode/skills/TDD/RED.md. RED ONLY. Add functional
server-rendered markup tests in src/editor/timeline-phase-boundaries.test.tsx.
You may create the new TSX module with a minimal throwing typed skeleton if
required for import. Do not implement it or edit App/fade production code.

Cover no positions, one and multiple nonuniform positions with unchanged indexes
and pixel positions. Exercise composition with TimelineFadeSurface: one set of
handles, fade-in/out/body geometry retained; fade surface alone has no handles
under the intended separated responsibility. These assertions should expose
current duplicate/owned fade markers, not inspect source text. Do not test native
pointer interactions, browser layout, or duplicate geometry algorithms.

Run pnpm exec vitest run src/editor/timeline-phase-boundaries.test.tsx; return
changed files, complete failure counts, representative failures and assumptions.
Stop after RED for Lead semantic audit. No GREEN, refactor, commits, or
Implementation_Notes documents. Preserve all existing working-tree work and
unrelated files.
