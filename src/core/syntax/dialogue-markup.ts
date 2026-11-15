import type { TagNode } from "../text/styled-text.ts";
import {
  parseFormat,
  type FormatParseSuccess,
} from "./format.ts";

export interface DialogueMarkupError {
  readonly message: string;
  readonly position: number;
}

export type DialogueMarkupValues = Readonly<Record<string, number | string>>;

export interface DialoguePhase {
  readonly offset: number;
  readonly id: string;
}

export interface DialogueInstantiation {
  readonly root: TagNode;
  readonly phases: readonly DialoguePhase[];
}

export interface DialogueMarkupSuccess {
  readonly ok: true;
  readonly variables: readonly string[];
  readonly error: null;
  readonly markers: readonly string[];
  readonly instantiate: (
    values: DialogueMarkupValues,
  ) => DialogueInstantiation;
}

export interface DialogueMarkupFailure {
  readonly ok: false;
  readonly variables: readonly string[];
  readonly error: DialogueMarkupError;
}

export type DialogueMarkupResult =
  | DialogueMarkupSuccess
  | DialogueMarkupFailure;

type TemplateToken =
  | { readonly kind: "text"; readonly value: string }
  | {
      readonly kind: "variable";
      readonly render: FormatParseSuccess["render"];
    }
  | { readonly kind: "marker"; readonly id: string }
  | { readonly kind: "open"; readonly name: string }
  | { readonly kind: "close" };

interface OpenTag {
  readonly name: string;
  readonly position: number;
}

const colorNamePattern = /^[A-Za-z][A-Za-z0-9-]*$/;
const openingDelimiter = "<%";
const closingDelimiter = "%>";

export function parseDialogueMarkup(
  source: string,
): DialogueMarkupResult {
  const tokens: TemplateToken[] = [];
  const variables: string[] = [];
  const seenVariables = new Set<string>();
  const markers: string[] = [];
  const openTags: OpenTag[] = [];
  let error: DialogueMarkupError | null = null;
  let literalStart = 0;
  let index = 0;

  function fail(message: string, position: number): void {
    if (error === null) {
      error = { message, position };
    }
  }

  function addVariable(name: string): void {
    if (!seenVariables.has(name)) {
      seenVariables.add(name);
      variables.push(name);
    }
  }

  function flushLiteral(end: number): void {
    if (literalStart < end) {
      tokens.push({ kind: "text", value: source.slice(literalStart, end) });
    }
  }

  while (index < source.length) {
    if (source.startsWith(openingDelimiter, index)) {
      flushLiteral(index);
      const contentStart = index + openingDelimiter.length;
      const closingIndex = source.indexOf(closingDelimiter, contentStart);

      const end = closingIndex === -1
        ? source.length
        : closingIndex + closingDelimiter.length;
      const parsed = parseFormat(source.slice(index, end));
      for (const name of parsed.variables) {
        addVariable(name);
      }
      if (parsed.ok) {
        tokens.push({ kind: "variable", render: parsed.render });
      } else {
        fail(parsed.error.message, index + parsed.error.position);
      }

      literalStart = end;
      index = end;
      continue;
    }

    if (source.startsWith(closingDelimiter, index)) {
      flushLiteral(index);
      fail('Unexpected closing delimiter "%>"', index);
      literalStart = index + closingDelimiter.length;
      index = literalStart;
      continue;
    }

    if (source.startsWith("{/", index)) {
      flushLiteral(index);
      const closingIndex = source.indexOf("}", index + 2);

      if (closingIndex === -1) {
        fail("Unclosed color tag", index);
        literalStart = source.length;
        index = source.length;
        break;
      }

      const name = source.slice(index + 2, closingIndex);
      if (!colorNamePattern.test(name)) {
        fail(`Invalid color name "${name}"`, index + 2);
      } else if (openTags.length === 0) {
        fail(`Unexpected closing tag "${name}"`, index);
      } else if (openTags[openTags.length - 1].name !== name) {
        fail(`Mismatched closing tag "${name}"`, index);
      } else {
        openTags.pop();
        tokens.push({ kind: "close" });
      }

      literalStart = closingIndex + 1;
      index = literalStart;
      continue;
    }

    if (source.startsWith("{", index)) {
      flushLiteral(index);
      const closingIndex = source.indexOf("}", index + 1);

      if (closingIndex === -1) {
        fail("Unclosed color tag", index);
        literalStart = source.length;
        index = source.length;
        break;
      }

      const name = source.slice(index + 1, closingIndex);
      if (!colorNamePattern.test(name)) {
        fail(`Invalid color name "${name}"`, index + 1);
      } else {
        openTags.push({ name, position: index });
        tokens.push({ kind: "open", name });
      }

      literalStart = closingIndex + 1;
      index = literalStart;
      continue;
    }

    if (source.startsWith("[", index)) {
      flushLiteral(index);
      const closingIndex = source.indexOf("]", index + 1);

      if (closingIndex === -1) {
        fail("Unclosed marker", index);
        literalStart = source.length;
        index = source.length;
        break;
      }

      const id = source.slice(index + 1, closingIndex).trim();
      if (id.length === 0) {
        fail("Empty marker", index);
      } else {
        markers.push(id);
        tokens.push({ kind: "marker", id });
      }

      literalStart = closingIndex + 1;
      index = literalStart;
      continue;
    }

    if (source.startsWith("]", index) || source.startsWith("}", index)) {
      flushLiteral(index);
      fail("Unexpected closing delimiter", index);
      index += 1;
      literalStart = index;
      continue;
    }

    index += 1;
  }

  flushLiteral(source.length);

  if (openTags.length > 0) {
    fail("Unclosed color tag", openTags[0].position);
  }

  if (error !== null) {
    return { ok: false, variables, error };
  }

  const instantiate = (
    values: DialogueMarkupValues,
  ): DialogueInstantiation => {
    const root: TagNode = { type: "tag", name: "span", children: [] };
    const stack: TagNode[] = [root];
    const phases: DialoguePhase[] = [];
    let offset = 0;

    for (const token of tokens) {
      const parent = stack[stack.length - 1];

      if (token.kind === "text") {
        parent.children.push({ type: "text", content: token.value });
        offset += token.value.length;
        continue;
      }

      if (token.kind === "variable") {
        const rendered = token.render(values);
        parent.children.push({ type: "text", content: rendered });
        offset += rendered.length;
        continue;
      }

      if (token.kind === "marker") {
        phases.push({ offset, id: token.id });
        continue;
      }

      if (token.kind === "open") {
        const child: TagNode = {
          type: "tag",
          name: "span",
          props: { color: token.name },
          children: [],
        };
        parent.children.push(child);
        stack.push(child);
        continue;
      }

      stack.pop();
    }

    return { root, phases };
  };

  return {
    ok: true,
    variables,
    error: null,
    markers,
    instantiate,
  };
}
