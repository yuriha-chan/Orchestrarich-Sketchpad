import { describe, expect, it } from "vitest";

import {
  flattenText,
  nodeLength,
  revealStyledNode,
  type StyledNode,
  type TagNode,
  type TextNode,
} from "./styled-text.ts";

function text(content: string): TextNode {
  return { type: "text", content };
}

function tag(
  name: string,
  children: StyledNode[],
  props?: Record<string, string>,
): TagNode {
  return { type: "tag", name, children, props };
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

describe("styled text", () => {
  it("counts UTF-16 code units of text nodes", () => {
    expect(nodeLength(text(""))).toBe(0);
    expect(nodeLength(text("abc"))).toBe(3);
    expect(nodeLength(text("a😀b"))).toBe(4);
  });

  it("counts a nested tree as the sum of its text content", () => {
    const root = tag("span", [
      text("ab"),
      tag("span", [text("cd"), text("e")], { color: "red" }),
      text("f"),
    ]);

    expect(nodeLength(root)).toBe(6);
  });

  it("flattens nested tags in document order", () => {
    const root = tag("span", [
      text("a"),
      tag("span", [
        text("b"),
        tag("span", [text("c")], { color: "blue" }),
        text("d"),
      ], { color: "red" }),
      text("e"),
    ]);

    expect(flattenText(root)).toBe("abcde");
  });

  it("reveals text across nested tags while retaining tag structure and props", () => {
    const root = tag("span", [
      text("ab"),
      tag("span", [
        text("cd"),
        tag("span", [text("ef")], { color: "blue" }),
      ], { color: "red" }),
      text("gh"),
    ]);

    const revealed = revealStyledNode(root, 5);
    const red = findColor(revealed as TagNode, "red");
    const blue = red === undefined ? undefined : findColor(red, "blue");

    expect(flattenText(revealed)).toBe("abcde");
    expect(nodeLength(revealed)).toBe(5);
    expect(revealed.type).toBe("tag");
    expect(red).toBeDefined();
    expect(red?.props).toEqual({ color: "red" });
    expect(blue).toBeDefined();
    expect(blue?.props).toEqual({ color: "blue" });
    expect(flattenText(blue!)).toBe("e");
    expect(red?.children).toHaveLength(2);
    expect(blue?.children).toHaveLength(1);
  });

  it("clamps a negative reveal to empty text but keeps unrevealed descendants", () => {
    const root = tag("span", [
      tag("span", [text("abc")], { color: "red" }),
    ]);

    const revealed = revealStyledNode(root, -4);
    const red = findColor(revealed as TagNode, "red");

    expect(flattenText(revealed)).toBe("");
    expect(nodeLength(revealed)).toBe(0);
    expect(revealed.type).toBe("tag");
    if (revealed.type !== "tag") throw new Error("Expected a revealed tag");
    expect(revealed.children).toHaveLength(1);
    expect(red).toBeDefined();
    expect(red?.props).toEqual({ color: "red" });
    expect(red?.children).toHaveLength(1);
    expect(red?.children[0]).toEqual({ type: "text", content: "" });
  });

  it("clamps a reveal beyond the text length to the whole tree", () => {
    const root = tag("span", [
      text("a"),
      tag("span", [text("bc")], { color: "red" }),
    ]);

    expect(revealStyledNode(root, 100)).toEqual(root);
  });

  it("uses UTF-16 substring semantics at surrogate boundaries", () => {
    const node = text("😀");

    expect(nodeLength(node)).toBe(2);
    expect(revealStyledNode(node, 0)).toEqual(text(""));
    expect(revealStyledNode(node, 1)).toEqual(text("\uD83D"));
    expect(revealStyledNode(node, 2)).toEqual(text("😀"));
  });

  it("does not mutate the supplied tree", () => {
    const root = tag("span", [
      tag("span", [text("abc")], { color: "red" }),
    ]);
    const before = structuredClone(root);

    revealStyledNode(root, 1);

    expect(root).toEqual(before);
  });
});
