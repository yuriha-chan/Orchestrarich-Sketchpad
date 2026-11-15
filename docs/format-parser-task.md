# Format parser task

## Delegation status: closed, not accepted

The assignment below is revoked. It incorrectly combined RED and GREEN without an intervening Lead semantic audit. It must not be used to authorize further work.

The delegate confirmed no work remains active. Its parser, tests, and implementation notes remain unaccepted pending Lead review. Preserve those files; this status does not authorize deletion, implementation, or a retrospective RED run.

Any subsequent assignment must specify exactly one phase. A RED-only assignment must include the applicable Implementation Plan and TDD RED.md, identify the public API and permitted test files, prohibit production implementation except an explicitly authorized skeleton, require observed functional failure output, and stop for Lead audit. GREEN requires a separate assignment after that audit; REFACTOR remains the Lead's responsibility.

## Revoked assignment

Implement a framework-independent parser for Format templates, test-first. User request: `value of x: <% x %>, value of y: <% y %>` with each placeholder containing only a variable name. Use `isIdentifier` from `src/core/syntax/identifier.ts`, allow surrounding whitespace inside delimiters, support repeated placeholders, and return unique variables in first-occurrence order. Unmatched or malformed delimiters and invalid placeholder names produce a format syntax error; preserve recognized variables when possible, including when the format is incomplete. No escape syntax was requested. Return a parsed form that can render by substituting numeric or string inputs as text without eval. Preserve literal text exactly. Do not make choices about a UI or outputs.

Follow TDD: functional tests first, demonstrate RED, then implement, run tests and typecheck. Test empty format, repeated names, Unicode names, malformed and incomplete delimiters, invalid names, number and string interpolation. Do not commit or change unrelated files. Report public API, semantics, modified files, commands and results.
