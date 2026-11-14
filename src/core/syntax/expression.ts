import { isIdentifier } from "./identifier.ts";

export interface ExpressionError {
  readonly message: string;
  readonly position: number;
}

export type ExpressionValues = Readonly<Record<string, number>>;

export interface ExpressionParseSuccess {
  readonly ok: true;
  readonly identifiers: readonly string[];
  readonly error: null;
  readonly evaluate: (values: ExpressionValues) => number;
}

export interface ExpressionParseFailure {
  readonly ok: false;
  readonly identifiers: readonly string[];
  readonly error: ExpressionError;
}

export type ExpressionParseResult =
  | ExpressionParseSuccess
  | ExpressionParseFailure;

type BinaryOperator = "+" | "-" | "*" | "/" | "^";
type UnaryOperator = "+" | "-";

interface NumberToken {
  readonly kind: "number";
  readonly value: number;
  readonly position: number;
}

interface IdentifierToken {
  readonly kind: "identifier";
  readonly name: string;
  readonly position: number;
}

interface OperatorToken {
  readonly kind: "operator";
  readonly operator: BinaryOperator;
  readonly position: number;
}

interface ParenthesisToken {
  readonly kind: "parenthesis";
  readonly parenthesis: "(" | ")";
  readonly position: number;
}

interface InvalidToken {
  readonly kind: "invalid";
  readonly message: string;
  readonly position: number;
}

type Token =
  | NumberToken
  | IdentifierToken
  | OperatorToken
  | ParenthesisToken
  | InvalidToken;

interface NumberNode {
  readonly kind: "number";
  readonly value: number;
}

interface IdentifierNode {
  readonly kind: "identifier";
  readonly name: string;
}

interface UnaryNode {
  readonly kind: "unary";
  readonly operator: UnaryOperator;
  readonly operand: ExpressionNode;
}

interface BinaryNode {
  readonly kind: "binary";
  readonly operator: BinaryOperator;
  readonly left: ExpressionNode;
  readonly right: ExpressionNode;
}

type ExpressionNode = NumberNode | IdentifierNode | UnaryNode | BinaryNode;

interface ParseSuccess {
  readonly node: ExpressionNode;
}

interface ParseFailure {
  readonly error: ExpressionError;
}

function isDigit(character: string): boolean {
  return character >= "0" && character <= "9";
}

function operatorFor(character: string): BinaryOperator | null {
  switch (character) {
    case "+":
      return "+";
    case "-":
      return "-";
    case "*":
    case "×":
      return "*";
    case "/":
    case "÷":
      return "/";
    case "^":
      return "^";
    default:
      return null;
  }
}

function tokenize(source: string): {
  readonly tokens: readonly Token[];
  readonly identifiers: readonly string[];
} {
  const tokens: Token[] = [];
  const identifiers: string[] = [];
  const seen = new Set<string>();
  let index = 0;

  while (index < source.length) {
    const character = String.fromCodePoint(source.codePointAt(index)!);

    if (/\s/u.test(character)) {
      index += character.length;
      continue;
    }

    if (
      isDigit(character) ||
      (character === "." && isDigit(source[index + 1] ?? ""))
    ) {
      const start = index;
      while (isDigit(source[index] ?? "")) {
        index += 1;
      }
      if (source[index] === ".") {
        index += 1;
        while (isDigit(source[index] ?? "")) {
          index += 1;
        }
      }
      if (source[index] === "e" || source[index] === "E") {
        let exponentIndex = index + 1;
        if (source[exponentIndex] === "+" || source[exponentIndex] === "-") {
          exponentIndex += 1;
        }
        if (isDigit(source[exponentIndex] ?? "")) {
          index = exponentIndex;
          while (isDigit(source[index] ?? "")) {
            index += 1;
          }
        }
      }
      tokens.push({
        kind: "number",
        value: Number(source.slice(start, index)),
        position: start,
      });
      continue;
    }

    const operator = operatorFor(character);
    if (operator !== null) {
      tokens.push({ kind: "operator", operator, position: index });
      index += character.length;
      continue;
    }

    if (character === "(" || character === ")") {
      tokens.push({
        kind: "parenthesis",
        parenthesis: character,
        position: index,
      });
      index += character.length;
      continue;
    }

    const start = index;
    let name = "";
    while (index < source.length) {
      const nextCharacter = String.fromCodePoint(source.codePointAt(index)!);
      const candidate = name + nextCharacter;
      if (!isIdentifier(candidate)) {
        break;
      }
      name = candidate;
      index += nextCharacter.length;
    }

    if (name.length > 0) {
      tokens.push({ kind: "identifier", name, position: start });
      if (!seen.has(name)) {
        seen.add(name);
        identifiers.push(name);
      }
      continue;
    }

    tokens.push({
      kind: "invalid",
      message: `Unexpected character "${character}"`,
      position: index,
    });
    index += character.length;
  }

  return { tokens, identifiers };
}

function unexpectedTokenError(token: Token): ExpressionError {
  switch (token.kind) {
    case "invalid":
      return { message: token.message, position: token.position };
    case "number":
      return {
        message: `Unexpected number "${token.value}"`,
        position: token.position,
      };
    case "identifier":
      return {
        message: `Unexpected identifier "${token.name}"`,
        position: token.position,
      };
    case "operator":
      return {
        message: `Unexpected operator "${token.operator}"`,
        position: token.position,
      };
    case "parenthesis":
      return {
        message: `Unexpected "${token.parenthesis}"`,
        position: token.position,
      };
  }
}

function parseTokens(
  tokens: readonly Token[],
  endPosition: number,
): ParseSuccess | ParseFailure {
  let index = 0;
  let error: ExpressionError | null = null;

  function current(): Token | undefined {
    return tokens[index];
  }

  function advance(): void {
    index += 1;
  }

  function fail(message: string, position: number): null {
    if (error === null) {
      error = { message, position };
    }
    return null;
  }

  function failFor(token: Token): null {
    const tokenError = unexpectedTokenError(token);
    return fail(tokenError.message, tokenError.position);
  }

  function parsePrimary(): ExpressionNode | null {
    const token = current();
    if (token === undefined) {
      return fail("Unexpected end of expression", endPosition);
    }

    switch (token.kind) {
      case "number":
        advance();
        return { kind: "number", value: token.value };
      case "identifier":
        advance();
        return { kind: "identifier", name: token.name };
      case "invalid":
      case "operator":
        return failFor(token);
      case "parenthesis": {
        if (token.parenthesis === ")") {
          return failFor(token);
        }
        advance();
        const inner = parseAdditive();
        if (inner === null) {
          return null;
        }
        const closing = current();
        if (
          closing?.kind !== "parenthesis" ||
          closing.parenthesis !== ")"
        ) {
          return fail('Expected ")"', closing?.position ?? endPosition);
        }
        advance();
        return inner;
      }
    }
  }

  function parsePower(): ExpressionNode | null {
    const left = parsePrimary();
    if (left === null) {
      return null;
    }
    const token = current();
    if (token?.kind === "operator" && token.operator === "^") {
      advance();
      const right = parseUnary();
      if (right === null) {
        return null;
      }
      return { kind: "binary", operator: "^", left, right };
    }
    return left;
  }

  function parseUnary(): ExpressionNode | null {
    const token = current();
    if (
      token?.kind === "operator" &&
      (token.operator === "+" || token.operator === "-")
    ) {
      advance();
      const operand = parseUnary();
      if (operand === null) {
        return null;
      }
      return { kind: "unary", operator: token.operator, operand };
    }
    return parsePower();
  }

  function parseMultiplicative(): ExpressionNode | null {
    let left = parseUnary();
    while (left !== null) {
      const token = current();
      if (
        token?.kind !== "operator" ||
        (token.operator !== "*" && token.operator !== "/")
      ) {
        break;
      }
      const operator = token.operator;
      advance();
      const right = parseUnary();
      if (right === null) {
        return null;
      }
      left = { kind: "binary", operator, left, right };
    }
    return left;
  }

  function parseAdditive(): ExpressionNode | null {
    let left = parseMultiplicative();
    while (left !== null) {
      const token = current();
      if (
        token?.kind !== "operator" ||
        (token.operator !== "+" && token.operator !== "-")
      ) {
        break;
      }
      const operator = token.operator;
      advance();
      const right = parseMultiplicative();
      if (right === null) {
        return null;
      }
      left = { kind: "binary", operator, left, right };
    }
    return left;
  }

  const node = parseAdditive();
  if (error !== null) {
    return { error };
  }
  if (node === null) {
    return {
      error: { message: "Unexpected end of expression", position: endPosition },
    };
  }
  const leftover = current();
  if (leftover !== undefined) {
    return { error: unexpectedTokenError(leftover) };
  }
  return { node };
}

function evaluateNode(
  node: ExpressionNode,
  values: ExpressionValues,
): number {
  switch (node.kind) {
    case "number":
      return node.value;
    case "identifier":
      if (!Object.hasOwn(values, node.name)) {
        throw new ReferenceError(
          `No value supplied for identifier "${node.name}"`,
        );
      }
      return values[node.name];
    case "unary": {
      const operand = evaluateNode(node.operand, values);
      return node.operator === "-" ? -operand : operand;
    }
    case "binary": {
      const left = evaluateNode(node.left, values);
      const right = evaluateNode(node.right, values);
      switch (node.operator) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          return left / right;
        case "^":
          return left ** right;
      }
    }
  }
}

export function parseExpression(source: string): ExpressionParseResult {
  const { tokens, identifiers } = tokenize(source);
  const parsed = parseTokens(tokens, source.length);
  if (!("node" in parsed)) {
    return { ok: false, identifiers, error: parsed.error };
  }
  return {
    ok: true,
    identifiers,
    error: null,
    evaluate: (values) => evaluateNode(parsed.node, values),
  };
}

export function evaluateExpression(
  source: string,
  values: ExpressionValues,
): number {
  const result = parseExpression(source);
  if (!result.ok) {
    throw new SyntaxError(
      `${result.error.message} at position ${result.error.position}`,
    );
  }
  return result.evaluate(values);
}
