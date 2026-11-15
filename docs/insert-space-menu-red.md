# Insert-space context menu — implementation plan and RED assignment

## Requirements and bounded design

User: "commit; then add context menu for inserting space". Prior work committed
as df5fa48. Asked immediate one-cell insertion versus choosing a count; User:
"enter the number of cells".

Add a labeled number input (default 1, min 1, step 1) and Insert space submit
action to the existing timeline grid context menu, after Add loop. Show the
insertion time and that all tracks are affected. Blank, zero, negative,
fractional, NaN and infinite counts are invalid, never rounded. Accept positive
integer numeric input. Submit/Enter calls existing rippleInsert once with the
clicked insertion time and checked Integer amount, closing on success. No new
ripple algorithm, block/loop menu changes, or native prompt. Existing Escape,
outside-click and run-state menu closure remain intact.

New src/editor/insert-space-menu.tsx exports:
- parseInsertionAmount(draft:string): Integer | null — uncontrolled numeric input
  boundary, uses Number and Number.isInteger with >0 then toInteger, no rounding.
- InsertSpaceMenuForm({position,editable,onInsert,onClose}), where position is
  Integer; onInsert(position:Integer,amount:Integer):boolean; onClose():void.
  Form owns draft, derives parsed amount and submit enabled state, and checks
  editable/valid amount on submission; closes only when onInsert succeeds.
  No store imports; App passes existing store rippleInsert as onInsert.

App grid menu records an insertionPosition:Integer from boundaryAtX (including
trailing timeline gap); keep its existing cellAtX time for Add loop unchanged.
Render form with editable and position; retain pointerdown suppression so input
clicks do not dismiss menu. Increase grid menu's bottom-clamp allowance for the
form. Minimal scoped CSS matches existing menu. No library/API additions.

## RED only

Read /home/ai/.config/opencode/skills/TDD/RED.md. Permitted new files:
src/editor/insert-space-menu.test.tsx and minimal typed throwing skeleton
src/editor/insert-space-menu.tsx only. No App, store, CSS or existing tests edits.

Functional parser tests: positive counts incl whitespace; reject empty, zero,
negative, fraction, malformed, NaN, Infinity and overflow to Infinity; preserve
integer value, not rounding. Static render tests (react-dom/server) cover form,
number input constraints/default, labeled count and submit, insertion time/global
scope, enabled editable default and disabled read-only controls. Do not invoke
native UI or simulate browser interaction; events/App wiring will be personally
audited and explicitly left for User browser verification. Avoid exact incidental
markup traces, unnecessary failure text contracts or copied implementation.

Run pnpm exec vitest run src/editor/insert-space-menu.test.tsx, report failures
and assumptions, then STOP. No GREEN, refactor, commits, Implementation_Notes,
or changes to unrelated untracked files.
