import { describe, expect, it } from "vitest";

import { evaluateExpression, parseExpression } from "./expression.ts";
import { isIdentifier } from "./identifier.ts";

function successful(source: string) {
  const result = parseExpression(source);
  if (!result.ok) {
    throw new Error(`expected a valid expression: ${source}: ${result.error.message}`);
  }
  return result;
}

function evaluation(source: string, values: Record<string, number> = {}): number {
  return successful(source).evaluate(values);
}

describe("calculate expression parser", () => {
  it("reports a valid numeric expression without identifiers or error", () => {
    const result = parseExpression("1 + 2");

    expect(result.ok).toBe(true);
    expect(result.identifiers).toEqual([]);
    expect(result.error).toBeNull();
    expect(successful("1 + 2").evaluate({})).toBe(3);
  });

  it("treats × as multiplication and ÷ as division", () => {
    expect(evaluation("2 × 3")).toBe(6);
    expect(evaluation("8 ÷ 2")).toBe(4);
  });

  it("accepts ASCII and alias operators in one expression", () => {
    expect(evaluation("2 * 3 × 4 / 2 ÷ 3")).toBe(4);
  });

  it("applies multiplication and division before addition and subtraction", () => {
    expect(evaluation("2 + 3 * 4")).toBe(14);
    expect(evaluation("2 * 3 + 4")).toBe(10);
    expect(evaluation("2 + 8 ÷ 4")).toBe(4);
  });

  it("applies subtraction and division from left to right", () => {
    expect(evaluation("10 - 3 - 4")).toBe(3);
    expect(evaluation("16 / 4 / 2")).toBe(2);
  });

  it("applies exponentiation before addition", () => {
    expect(evaluation("2 + 3 ^ 2")).toBe(11);
  });

  it("makes exponentiation right associative", () => {
    expect(evaluation("2 ^ 3 ^ 2")).toBe(512);
  });

  it("binds exponentiation more tightly than a unary sign", () => {
    expect(evaluation("-2 ^ 2")).toBe(-4);
    expect(evaluation("(-2) ^ 2")).toBe(4);
  });

  it("evaluates parenthesized subexpressions", () => {
    expect(evaluation("(2 + 3) * 4")).toBe(20);
    expect(evaluation("2 * (3 + (4 - 1))")).toBe(12);
  });

  it("supports unary signs", () => {
    expect(evaluation("-5")).toBe(-5);
    expect(evaluation("+5")).toBe(5);
    expect(evaluation("--5")).toBe(5);
    expect(evaluation("+-5")).toBe(-5);
    expect(evaluation("3 * -2")).toBe(-6);
    expect(evaluation("2 ^ -3")).toBe(0.125);
    expect(evaluation("-(2 + 3)")).toBe(-5);
  });

  it("evaluates decimal number literals", () => {
    expect(evaluation("1.5 + .5")).toBe(2);
    expect(evaluation("1. + .25")).toBe(1.25);
  });

  it("evaluates scientific notation number literals", () => {
    expect(evaluation("2e3 + 1")).toBe(2001);
    expect(evaluation("1.5e-2")).toBe(0.015);
  });

  it("lists each identifier once in first occurrence order", () => {
    const result = parseExpression("b + a * b");

    expect(result.ok).toBe(true);
    expect(result.identifiers).toEqual(["b", "a"]);
  });

  it("evaluates variables and treats repeated occurrences as one argument", () => {
    const result = successful("x + x * 2");

    expect(result.identifiers).toEqual(["x"]);
    expect(result.evaluate({ x: 3 })).toBe(9);
  });

  it("accepts Unicode identifiers recognized by the supplied identifier function", () => {
    expect(isIdentifier("café")).toBe(true);
    expect(isIdentifier("变量")).toBe(true);
    expect(isIdentifier("π")).toBe(true);

    const result = successful("café + 变量 + π * r ^ 2");

    expect(result.identifiers).toEqual(["café", "变量", "π", "r"]);
    expect(result.evaluate({ café: 1, 变量: 2, π: 3, r: 2 })).toBe(15);
  });

  it("accepts an astral Unicode identifier", () => {
    const name = "\u{20000}";

    expect(isIdentifier(name)).toBe(true);

    const result = successful(`${name} * 2`);

    expect(result.identifiers).toEqual([name]);
    expect(result.evaluate({ [name]: 4 })).toBe(8);
  });

  it("reports an incomplete expression without discarding recognized identifiers", () => {
    const result = parseExpression("x+");

    expect(result.ok).toBe(false);
    expect(result.identifiers).toEqual(["x"]);
    expect(result.error).not.toBeNull();
    expect(result.error?.position).toBe(2);
  });

  it("keeps identifiers recognized before a missing closing parenthesis", () => {
    const result = parseExpression("x + (y *");

    expect(result.ok).toBe(false);
    expect(result.identifiers).toEqual(["x", "y"]);
    expect(result.error).not.toBeNull();
  });

  it("reports an empty expression as a syntax error", () => {
    const result = parseExpression("");

    expect(result.ok).toBe(false);
    expect(result.identifiers).toEqual([]);
    expect(result.error).not.toBeNull();
  });

  it("throws a syntax error instead of evaluating an invalid expression", () => {
    expect(() => evaluateExpression("x+", { x: 1 })).toThrow(SyntaxError);
    expect(() => evaluateExpression("(1 + 2", {})).toThrow(SyntaxError);
  });

  it("rejects implicit multiplication", () => {
    for (const source of ["2x", "2(x + 1)", "(x)(y)", "x y", "2 3", "x 2"]) {
      expect(parseExpression(source).ok, source).toBe(false);
      expect(() => evaluateExpression(source, { x: 1, y: 2 }), source).toThrow(
        SyntaxError,
      );
    }
  });

  it("rejects an identifier without a supplied value", () => {
    expect(() => evaluateExpression("x + 1", {})).toThrow(ReferenceError);
  });
});
