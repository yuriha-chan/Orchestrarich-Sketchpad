import { isIdentifier } from "./identifier.ts";

export interface FormatError {
  readonly message: string;
  readonly position: number;
}

export type FormatValues = Readonly<Record<string, number | string>>;

export interface FormatParseSuccess {
  readonly ok: true;
  readonly variables: readonly string[];
  readonly error: null;
  readonly render: (values: FormatValues) => string;
}

export interface FormatParseFailure {
  readonly ok: false;
  readonly variables: readonly string[];
  readonly error: FormatError;
}

export type FormatParseResult = FormatParseSuccess | FormatParseFailure;

type FormatPart =
  | { readonly kind: "literal"; readonly value: string }
  | { readonly kind: "variable"; readonly name: string };

const openingDelimiter = "<%";
const closingDelimiter = "%>";

function renderParts(
  parts: readonly FormatPart[],
  values: FormatValues,
): string {
  let output = "";
  for (const part of parts) {
    if (part.kind === "literal") {
      output += part.value;
      continue;
    }
    if (!Object.hasOwn(values, part.name)) {
      throw new ReferenceError(
        `No value supplied for variable "${part.name}"`,
      );
    }
    output += String(values[part.name]);
  }
  return output;
}

export function parseFormat(source: string): FormatParseResult {
  const parts: FormatPart[] = [];
  const variables: string[] = [];
  const seen = new Set<string>();
  let error: FormatError | null = null;
  let literalStart = 0;
  let index = 0;

  function fail(message: string, position: number): void {
    if (error === null) {
      error = { message, position };
    }
  }

  function addVariable(name: string): void {
    if (!seen.has(name)) {
      seen.add(name);
      variables.push(name);
    }
  }

  function pushLiteral(end: number): void {
    if (literalStart < end) {
      parts.push({ kind: "literal", value: source.slice(literalStart, end) });
    }
  }

  while (index < source.length) {
    if (source.startsWith(openingDelimiter, index)) {
      pushLiteral(index);
      const contentStart = index + openingDelimiter.length;
      const closingIndex = source.indexOf(closingDelimiter, contentStart);

      if (closingIndex === -1) {
        const name = source.slice(contentStart).trim();
        if (name.length > 0 && isIdentifier(name)) {
          addVariable(name);
        }
        fail("Unclosed placeholder", index);
        literalStart = source.length;
        index = source.length;
        break;
      }

      const raw = source.slice(contentStart, closingIndex);
      const name = raw.trim();
      const namePosition = contentStart + raw.length - raw.trimStart().length;

      if (name.length === 0) {
        fail("Empty placeholder", namePosition);
      } else if (!isIdentifier(name)) {
        fail(`Invalid placeholder name "${name}"`, namePosition);
      } else {
        addVariable(name);
        parts.push({ kind: "variable", name });
      }

      index = closingIndex + closingDelimiter.length;
      literalStart = index;
      continue;
    }

    if (source.startsWith(closingDelimiter, index)) {
      pushLiteral(index);
      fail('Unexpected closing delimiter "%>"', index);
      index += closingDelimiter.length;
      literalStart = index;
      continue;
    }

    index += 1;
  }

  pushLiteral(source.length);

  if (error !== null) {
    return { ok: false, variables, error };
  }
  return {
    ok: true,
    variables,
    error: null,
    render: (values) => renderParts(parts, values),
  };
}
