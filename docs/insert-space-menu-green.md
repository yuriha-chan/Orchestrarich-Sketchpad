# Insert-space context menu — GREEN only

Read docs/insert-space-menu-red.md for requirements/implementation plan and
/home/ai/.config/opencode/skills/TDD/GREEN.md. Lead personally read all 24 tests
and skeleton; accepted reported RED (24 fail on missing implementation) without
reproduction. Lead added form/submit-type assertions to the existing action test.
Global scope text is intentional user-visible information, not internal structure.

Permitted production files: src/editor/insert-space-menu.tsx,
src/editor/App.tsx, src/editor/styles.css only. Implement plan without changing
store/ripple or tests. Existing Number/Integer conversion contracts govern.

Form uses draft string state, default 1; parse once per render, disable input
when not editable and disable submit for not editable/invalid amount. Submission
prevents default navigation; valid/editable invokes onInsert(position,amount)
once, then onClose only on true. Do not add blur submission. Label count, show
insertion time and all-track scope. Keep title, count and action within modest
menu height; scoped CSS only. Do not add unrelated icons/API dependencies.

App selects store.rippleInsert; add insertionPosition:Integer to grid menu state,
computed with boundaryAtX from pointer relative to tracks-area. Preserve existing
cellAtX time for Add loop. Render form after existing Add loop action/separator;
pass rippleInsert directly, current editable, and setMenu(null) callback. Preserve
outside-click/Escape/run closure behavior. Increase existing grid menu bottom
allowance for added controls, do not refactor all menus. No block/loop/track-menu
expansion. See plan for preserving unrelated files.

Run pnpm exec vitest run src/editor/insert-space-menu.test.tsx and pnpm typecheck.
Report files, results and assumptions; STOP for personal Lead REFACTOR. No test
edits, notes docs, commits, browser tests or unrelated edits.
