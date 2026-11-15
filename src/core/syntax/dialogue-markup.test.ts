import { describe, expect, it } from "vitest";

import {
  parseDialogueMarkup,
  type DialogueMarkupFailure,
  type DialogueMarkupSuccess,
} from "./dialogue-markup.ts";
import { flattenText, type TagNode } from "../text/styled-text.ts";

function successful(source: string): DialogueMarkupSuccess {
  const result = parseDialogueMarkup(source);
  if (!result.ok) {
    throw new Error(
      `expected valid dialogue markup: ${source}: ${result.error.message}`,
    );
  }
  return result;
}

function failure(source: string): DialogueMarkupFailure {
  const result = parseDialogueMarkup(source);
  if (result.ok) {
    throw new Error(`expected invalid dialogue markup: ${source}`);
  }
  return result;
}

function findColor(node: TagNode, color: string): TagNode | undefined {
  if (node.props?.color === color) {
    return node;
  }
  for (const child of node.children) {
    if (child.type === "tag") {
      const found = findColor(child, color);
      if (found !== undefined) {
        return found;
      }
    }
  }
  return undefined;
}

describe("dialogue markup parser", () => {
  it("instantiates the supplied color and marker example", () => {
    const source =
      "{red}The door opens,[door-open] and the monster appears.[appear-monster]{/red}{blue}What should I do?{/blue}";

    const result = successful(source);

    expect(result.error).toBeNull();
    expect(result.variables).toEqual([]);
    expect(result.markers).toEqual(["door-open", "appear-monster"]);

    const { root, phases } = result.instantiate({});

    expect(root.type).toBe("tag");
    expect(root.name).toBe("span");
    expect(root.props?.color).toBeUndefined();
    expect(flattenText(root)).toBe(
      "The door opens, and the monster appears.What should I do?",
    );
    expect(phases).toEqual([
      { offset: 15, id: "door-open" },
      { offset: 40, id: "appear-monster" },
    ]);

    const red = findColor(root, "red");
    const blue = findColor(root, "blue");

    expect(red).toBeDefined();
    expect(red?.name).toBe("span");
    expect(flattenText(red!)).toBe(
      "The door opens, and the monster appears.",
    );
    expect(blue).toBeDefined();
    expect(blue?.name).toBe("span");
    expect(flattenText(blue!)).toBe("What should I do?");
  });

  it("keeps nested color tags as nested spans", () => {
    const { root } = successful("{red}a{blue}b{/blue}c{/red}").instantiate({});

    expect(flattenText(root)).toBe("abc");

    const red = findColor(root, "red");
    const blue = red === undefined ? undefined : findColor(red, "blue");

    expect(red).toBeDefined();
    expect(flattenText(red!)).toBe("abc");
    expect(blue).toBeDefined();
    expect(flattenText(blue!)).toBe("b");
  });

  it("accepts hyphenated color names", () => {
    const { root } = successful("{dark-red}x{/dark-red}").instantiate({});
    const span = findColor(root, "dark-red");

    expect(span).toBeDefined();
    expect(flattenText(span!)).toBe("x");
  });

  it("parses plain text without markup", () => {
    const source = "plain text\nwith\ttabs and spaces  ";
    const result = successful(source);
    const { root, phases } = result.instantiate({});

    expect(result.variables).toEqual([]);
    expect(result.markers).toEqual([]);
    expect(flattenText(root)).toBe(source);
    expect(phases).toEqual([]);
  });

  it("accepts an empty template", () => {
    const result = successful("");
    const { root, phases } = result.instantiate({});

    expect(result.variables).toEqual([]);
    expect(result.markers).toEqual([]);
    expect(root.type).toBe("tag");
    expect(root.name).toBe("span");
    expect(root.props?.color).toBeUndefined();
    expect(flattenText(root)).toBe("");
    expect(phases).toEqual([]);
  });

  it("resolves Unicode variable names and values", () => {
    const result = successful("您好，<% 变量 %>！<% café %>");
    const { root } = result.instantiate({ 变量: "世界", café: 3.5 });

    expect(result.variables).toEqual(["变量", "café"]);
    expect(flattenText(root)).toBe("您好，世界！3.5");
  });

  it("keeps variable order unique and formats mixed repeated values", () => {
    const result = successful("<% b %>|<% a %>|<% b %>");
    const { root } = result.instantiate({ b: 2.5, a: "" });

    expect(result.variables).toEqual(["b", "a"]);
    expect(flattenText(root)).toBe("2.5||2.5");
  });

  it("treats injected values as plain text without markup or phases", () => {
    const result = successful("a<% s %>b");
    const { root, phases } = result.instantiate({
      s: "{blue}[boom]<% y %>",
    });

    expect(result.markers).toEqual([]);
    expect(flattenText(root)).toBe("a{blue}[boom]<% y %>b");
    expect(phases).toEqual([]);
    expect(findColor(root, "blue")).toBeUndefined();
  });

  it("retains adjacent marker boundaries", () => {
    const result = successful("x[a][b]y");
    const { phases } = result.instantiate({});

    expect(result.markers).toEqual(["a", "b"]);
    expect(phases).toEqual([
      { offset: 1, id: "a" },
      { offset: 1, id: "b" },
    ]);
  });

  it("retains markers at the start and end of the rendered text", () => {
    const result = successful("[start]hello[end]");
    const { root, phases } = result.instantiate({});

    expect(result.markers).toEqual(["start", "end"]);
    expect(flattenText(root)).toBe("hello");
    expect(phases).toEqual([
      { offset: 0, id: "start" },
      { offset: 5, id: "end" },
    ]);
  });

  it("trims marker names and keeps duplicate occurrences", () => {
    const result = successful("a[  mid  ]b[mid]c");
    const { phases } = result.instantiate({});

    expect(result.markers).toEqual(["mid", "mid"]);
    expect(phases).toEqual([
      { offset: 1, id: "mid" },
      { offset: 2, id: "mid" },
    ]);
  });

  it("measures phase offsets against rendered UTF-16 text", () => {
    const result = successful("<% s %>[after]");
    const { root, phases } = result.instantiate({ s: "😀" });

    expect(flattenText(root)).toBe("😀");
    expect(phases).toEqual([{ offset: 2, id: "after" }]);
  });

  it.each([
    "{red}unclosed",
    "{/red}stray",
    "{red}a{/blue}",
    "{red}{blue}a{/red}{/blue}",
    "[]",
    "[   ]",
    "unclosed[marker",
    "stray]marker",
    "<% %>",
    "<% 1x %>",
    "stray %>",
    "{1red}a{/1red}",
    "{red_blue}a{/red_blue}",
    "{red }a{/red }",
  ])("reports syntax errors for %j", (source) => {
    const result = failure(source);

    expect(result.variables).toEqual([]);
    expect(result.error.message.length).toBeGreaterThan(0);
    expect(Number.isInteger(result.error.position)).toBe(true);
    expect(result.error.position).toBeGreaterThanOrEqual(0);
    expect(result.error.position).toBeLessThanOrEqual(source.length);
  });

  it("keeps recognized variables from an invalid template", () => {
    const result = failure("<% x %> and <% y %>{red}");

    expect(result.variables).toEqual(["x", "y"]);
    expect(result.error).not.toBeNull();
  });

  it("keeps a complete variable from an incomplete placeholder", () => {
    const result = failure("<% x %> and <% y");

    expect(result.variables).toEqual(["x", "y"]);
    expect(result.error).not.toBeNull();
  });

  it("reports interpolation errors at UTF-16 positions", () => {
    const result = failure("😀<% 1x %>");

    expect(result.error.position).toBe(5);
  });

  it("rejects a missing own value during instantiation", () => {
    const result = successful("value: <% x %>");

    expect(() => result.instantiate({})).toThrow(ReferenceError);
  });

  it("rejects an inherited value during instantiation", () => {
    const result = successful("value: <% x %>");
    const values = Object.create({ x: "inherited" }) as Record<
      string,
      number | string
    >;

    expect(() => result.instantiate(values)).toThrow(ReferenceError);
  });
});
