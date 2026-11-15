# Insert-space dialog — GREEN only

Read docs/insert-space-dialog-red.md and /home/ai/.config/opencode/skills/TDD/GREEN.md.
Lead read all changed tests: 19 existing parser cases pass; five dialog cases fail
on missing export. Semantic RED accepted without rerunning. Lead added autofocus
and available read-only Cancel assertions; other expectations unchanged.

Implement plan in src/editor/insert-space-menu.tsx, src/editor/App.tsx and
src/editor/styles.css only. Remove inline form component/API from production,
replace with InsertSpaceDialog and renamed props. Use native dialog showModal in
effect, close in cleanup; onCancel prevents default and calls onClose. Native
modal supplies focus containment; autofocus count input. Keep draft validation
and onInsert(position,amount) once; close only on success. Cancel always available.

Menu only has Add loop and Insert space… actions (existing title/separator okay),
no input or explanation row. Store insertion dialog position in App separately;
clear menu when opening dialog; render dialog outside menus, clear dialog when
run locks editing. Keep Add loop cell mapping and insertion boundary mapping.
Appropriate small menu clamp; dialog CSS/backdrop, no generic modal framework.

Permitted test cleanup: remove namespace/missing-export wrapper, local duplicated
props and ComponentType/Integer imports, use real InsertSpaceDialog import in
existing test file. Do not otherwise edit assertions. No notes/commits/UI tests.

Run focused insert-space-menu.test.tsx and pnpm typecheck; report changed files,
results and assumptions, then STOP for personal Lead REFACTOR.
