# Format parser implementation notes

## Public API

`src/core/syntax/format.ts` exports:

- `parseFormat(source: string): FormatParseResult`
- `FormatValues = Readonly<Record<string, number | string>>`
- `FormatError { message, position }`
- `FormatParseSuccess { ok: true, variables, error: null, render }`
- `FormatParseFailure { ok: false, variables, error }`
- `FormatParseResult`

`variables` contains each placeholder name once, in first-occurrence order.
`render(values)` returns the literal text with each placeholder replaced by
`String(values[name])`. It does not parse or evaluate the supplied text.

## Semantics selected where the task was silent

- Placeholder delimiters are `<%` and `%>`. There is no escape syntax; any
  unmatched `<%` or `%>` is a syntax error.
- The text between delimiters is trimmed, and the trimmed text must be a
  non-empty string accepted by `isIdentifier`. Whitespace is allowed only
  around the name, not inside it.
- Error positions are zero-based UTF-16 code-unit indexes into the source.
  The reported error is the first one encountered.
- Scanning continues after a closed malformed placeholder or an unmatched
  closing delimiter, so valid placeholders later in the source are still
  included in `variables`. An unclosed opening delimiter consumes the rest of
  the source, so scanning stops there.
- For an unclosed opening delimiter, a trailing valid name is retained in
  `variables`; the reported error is `Unclosed placeholder` at the opening
  delimiter even if the trailing content is not a valid name.
- Rendering throws `ReferenceError` for a referenced variable without an own
  property in the supplied values, matching the existing expression evaluator's
  missing-value behavior.
- A successful parse preserves every literal character outside placeholders,
  including whitespace and line breaks.

## Verification

- RED: the focused test file first failed because `format.ts` did not exist,
  then failed all 16 tests against a not-implemented skeleton.
- GREEN: `pnpm exec vitest run src/core/syntax/format.test.ts` passed 16 tests.
- `pnpm typecheck` passed.
- `pnpm test` passed 22 files, 663 tests.

No UI or output behavior was implemented.

## Lead semantic audit

The Lead personally read both parser files and reran the focused suite: 16 tests
passed. The tests exercise the public parse/render API rather than parser
internals. The requested mixed-value example, literal preservation, repeated and
Unicode identifiers, invalid names, malformed delimiters, incomplete input,
missing values, and non-recursive interpolation are covered.

Variable-only placeholders and rejection of malformed formats implement the
User's clarification. Discovery on incomplete input follows the approved
Calculate-style editing behavior. First-occurrence ordering and exact identifier
spelling follow the existing argument model. Error wording and UTF-16 positions
are local API choices, not additional language requirements.

The implementation separates parsing from rendering, uses the existing
identifier authority, and has no editor dependency or evaluated source code.
No structural refactor is needed: the small private part representation has one
owner and rendering does not rescan or reinterpret substituted text.

The historical RED claim above is the delegate's report, not a Lead-observed
RED run. The original combined assignment violated the required intervening
audit; this review does not retroactively establish compliant execution. The
existing code is accepted for subsequent integration on its reviewed merits,
without deleting implementation to manufacture RED.
