import { describe, expect, it } from "vitest";

import { parseFormat } from "./format.ts";

function successful(source: string) {
  const result = parseFormat(source);
  if (!result.ok) {
    throw new Error(
      `expected a valid format: ${source}: ${result.error.message}`,
    );
  }
  return result;
}

describe("format parser", () => {
  it("parses an empty format as literal-free text", () => {
    const result = successful("");

    expect(result.variables).toEqual([]);
    expect(result.error).toBeNull();
    expect(result.render({})).toBe("");
  });

  it("preserves literal text exactly", () => {
    const source = "  plain\ntext\twith  spaces  ";

    const result = successful(source);

    expect(result.variables).toEqual([]);
    expect(result.render({})).toBe(source);
  });

  it("renders the requested x and y template", () => {
    const result = successful(
      "value of x: <% x %>, value of y: <% y %>",
    );

    expect(result.variables).toEqual(["x", "y"]);
    expect(result.render({ x: 42, y: "hello" })).toBe(
      "value of x: 42, value of y: hello",
    );
  });

  it("lists repeated names once in first occurrence order", () => {
    const result = successful("<% b %><% a %><% b %><% a %>");

    expect(result.variables).toEqual(["b", "a"]);
    expect(result.render({ a: 1, b: 2 })).toBe("2121");
  });

  it("accepts surrounding whitespace inside delimiters", () => {
    for (const source of ["<%x%>", "<% x %>", "<%\tx\t%>", "<%\n x \r\n%>"]) {
      const result = successful(source);

      expect(result.variables, source).toEqual(["x"]);
      expect(result.render({ x: "value" }), source).toBe("value");
    }
  });

  it("accepts Unicode identifier names", () => {
    const astral = "\u{20000}";
    const source = `café <% café %>, 变量 <% 变量 %>, π <% π %>, ${astral} <% ${astral} %>`;

    const result = successful(source);

    expect(result.variables).toEqual(["café", "变量", "π", astral]);
    expect(
      result.render({
        café: 1,
        变量: 2,
        π: 3,
        [astral]: 4,
      }),
    ).toBe(`café 1, 变量 2, π 3, ${astral} 4`);
  });

  it("interpolates numbers and strings as text", () => {
    const result = successful("number=<% n %>, string=<% s %>");

    expect(result.render({ n: 1.5, s: "text" })).toBe(
      "number=1.5, string=text",
    );
  });

  it("treats supplied strings as text rather than evaluating them", () => {
    const result = successful("<% s %>");

    expect(result.render({ s: "$& <% x %> ${y}" })).toBe("$& <% x %> ${y}");
  });

  it("reports invalid placeholder names", () => {
    for (const source of [
      "<% %>",
      "<%   %>",
      "<% 1x %>",
      "<% x y %>",
      "<% x-y %>",
      "<% x.y %>",
    ]) {
      const result = parseFormat(source);

      expect(result.ok, source).toBe(false);
      expect(result.variables, source).toEqual([]);
      expect(result.error, source).not.toBeNull();
    }
  });

  it("keeps variables recognized before an invalid placeholder", () => {
    const result = parseFormat("<% x %> then <% 1x %>");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual(["x"]);
    expect(result.error).not.toBeNull();
  });

  it("keeps variables recognized after an unmatched closing delimiter", () => {
    const result = parseFormat("<% x %> then %> then <% y %>");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual(["x", "y"]);
    expect(result.error).not.toBeNull();
  });

  it("reports an unmatched closing delimiter", () => {
    const result = parseFormat("before %> after");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual([]);
    expect(result.error).not.toBeNull();
  });

  it("reports an opening delimiter without a closing delimiter", () => {
    const result = parseFormat("<%");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual([]);
    expect(result.error).not.toBeNull();
  });

  it("keeps a valid name from an incomplete placeholder", () => {
    const result = parseFormat("<% x %> and <% y");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual(["x", "y"]);
    expect(result.error).not.toBeNull();
  });

  it("reports a malformed placeholder with a closing delimiter", () => {
    const result = parseFormat("<% x <% y %>");

    expect(result.ok).toBe(false);
    expect(result.variables).toEqual([]);
    expect(result.error).not.toBeNull();
  });

  it("throws when a referenced variable has no supplied value", () => {
    const result = successful("value: <% x %>");

    expect(() => result.render({})).toThrow(ReferenceError);
  });
});
