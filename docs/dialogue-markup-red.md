# RED-only assignment: dialogue markup and structured reveal

Read `docs/dialogue-reader-plan.md`, supplied root `virtual_reader.js` and
`virtual_reader_display.js`, existing Format parser, identifier module and
`/home/ai/.config/opencode/skills/TDD/RED.md`.

New public modules:
- `src/core/text/styled-text.ts`: export supplied StyledNode, TextNode, TagNode
  types, `nodeLength(node): number`, `revealStyledNode(node, remainingChars)` and
  `flattenText(node): string`. Preserve supplied UTF-16 indexing and structural
  reveal semantics (including unrevealed empty descendants and tag props).
- `src/core/syntax/dialogue-markup.ts`: `parseDialogueMarkup(source)` returns a
  discriminated ok result. Both variants have ordered unique `variables` and
  `error` (null on success; {message,position} on failure). Success also has
  `markers: readonly string[]` in occurrence order and
  `instantiate(values: Readonly<Record<string,number|string>>)` returning
  `{root: TagNode, phases: readonly {offset:number,id:string}[]}`.

Template grammar: literal text; nested balanced `{color}...{/color}` tags;
`[marker-id]` inline zero-width phase markers; `<% name %>` plain interpolation
using Format variable rules. Color names are identifiers matching
`[A-Za-z][A-Za-z0-9-]*`; stored as span tags with props `{color: name}`.
Root is a span without color. Renderer will map color props, not raw HTML.
Marker names trim surrounding whitespace and must be nonempty; duplicate names
are retained as separate occurrence boundaries. No escape language is introduced.
Unmatched/mismatched delimiters, empty markers and invalid interpolation yield
syntax errors (UTF-16 positions), not silently partial rendering. Recognized
variables remain available on failure as in Format. Plain templates valid.
Reuse Format parsing/validation and render semantics for placeholders rather
than inventing a divergent variable grammar or numeric formatting rule.

Instantiation resolves each placeholder once, uses String(value) with Format's
missing-own-value rejection. Brackets/braces/placeholders in injected values
remain text. Phase offsets measure flattened rendered text, not markup length;
styling spans may cross phase markers. No eval/HTML parsing/framework dependency.

Allowed test files: new `src/core/syntax/dialogue-markup.test.ts` and
`src/core/text/styled-text.test.ts`. If modules absent, create minimal typed
throwing skeletons only, not production implementations. Test supplied full
example (both colors and 2 marker offsets), nesting, Unicode variables, mixed
values/empty string/repeated args, injected markup isolation, adjacent and edge
markers, invalid/mismatched markup, retained args on invalid template, missing
values, structural reveal across nested tags, clamping and UTF-16 semantics.
Avoid exact incidental syntax-error wording and avoid testing helper internals.
Run focused Vitest tests, return meaningful RED output and assumptions, STOP.
No GREEN, notes files, commit or other code edits.
