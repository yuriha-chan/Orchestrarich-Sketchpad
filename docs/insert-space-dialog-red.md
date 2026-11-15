# Insert-space dialog — RED only

User correction: "do not put explanation row in the context menu" and "count
should be put in dialog. who like to edit a text field inside the context menu???".
Replace the inline count form with one Insert space… menu button opening a
separate modal count dialog. No input, count or explanation row inside menu.

Bounded implementation plan:
- Keep parseInsertionAmount contract and existing tests (positive Integer/null).
- In existing src/editor/insert-space-menu.tsx replace InsertSpaceMenuForm with
  InsertSpaceDialog, same position/editable/onInsert/onClose props. The name of
  module may stay to minimize unrelated changes. Use native HTML dialog with
  useRef/useEffect showModal/close, accessible title "Insert space at t=…", input
  default1 min1 step1, autofocus, Insert space submit and Cancel type button.
  Native cancel event invokes onClose. Modal managed by component mount/unmount.
  Preserve parse/submission validation, submit once and close only on success.
- App holds insertion dialog position separately (Integer|null), menu action
  captures insertionPosition then closes menu and opens dialog. Render dialog
  outside menus. Existing run-lock effect dismisses dialog as well. Keep existing
  Add loop, coordinate mapping, menu dismissal. Restore smaller menu bottom clamp
  appropriate to two actions; remove inline form and summary from grid menu.
- Scope CSS to native dialog, backdrop, form/count/actions; remove unused summary
  style. No dialog framework/general modal abstraction or library dependency.

RED only: read /home/ai/.config/opencode/skills/TDD/RED.md. Edit existing
src/editor/insert-space-menu.test.tsx only. Keep 19 parser cases unchanged;
replace 5 inline-form static render tests with dialog markup expectations:
native dialog and accessible title/time; labeled default count constraints;
Insert space submit and Cancel non-submit button; editable and read-only states.
No all-track explanation requirement. Tests render via react-dom/server, not DOM
or browser. Use temporary typed namespace-export helper throwing on missing
InsertSpaceDialog if needed; GREEN will remove helper after export exists.
Test desired output, not event handler internals. App/menu wiring will be Lead
audited; do not add artificial menu action layer merely to create a test surface.

Run pnpm exec vitest run src/editor/insert-space-menu.test.tsx; report full count,
representative failures/assumptions and STOP. No production/GREEN/notes/commits.
