import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import type { TagNode, TextNode } from "../core/text/styled-text";
import type { StageDialogueCard } from "./stage-state";
import { DialogueStage } from "./stage-primitives";

function text(content: string): TextNode {
  return { type: "text", content };
}

function card(
  document: TagNode,
  overrides: Partial<Omit<StageDialogueCard, "document">> = {},
): StageDialogueCard {
  return {
    id: "execution-1",
    type: "dialogue",
    layer: "screen",
    label: "Dialogue @0",
    document,
    revealed: 0,
    x: 1,
    y: 5,
    w: 14,
    h: 3,
    unit: "span",
    confirm: null,
    ...overrides,
  };
}

function render(value: StageDialogueCard): string {
  return renderToStaticMarkup(<DialogueStage card={value} />);
}

describe("DialogueStage markup", () => {
  it("renders a partially revealed nested color tree with empty unrevealed descendants", () => {
    const document: TagNode = {
      type: "tag",
      name: "span",
      children: [
        text("Hello "),
        {
          type: "tag",
          name: "span",
          props: { color: "red" },
          children: [
            text("wor"),
            {
              type: "tag",
              name: "span",
              props: { color: "blue" },
              children: [text("ld")],
            },
            text("!"),
          ],
        },
      ],
    };

    const markup = render(card(document, { revealed: 8 }));

    expect(markup).toContain("Hello ");
    expect(markup).toContain(">wo<");
    expect(markup).toContain('<span style="color:red"');
    expect(markup).toMatch(
      /<span[^>]*color:red[^>]*>[^<]*<span[^>]*color:blue[^>]*><\/span>/,
    );
    expect(markup).not.toContain("ld");
    expect(markup).not.toContain("!");
  });

  it("reveals by UTF-16 code units instead of grapheme clusters", () => {
    const document: TagNode = {
      type: "tag",
      name: "span",
      children: [text("A😀B")],
    };

    const messageMarkup = (revealed: number) => {
      const markup = render(card(document, { revealed }));
      const message = markup.match(/<p class="stage-dialogue-text">(.*?)<\/p>/s);
      expect(message).not.toBeNull();
      return message![1];
    };
    const one = messageMarkup(1);
    expect(one).toContain("A");
    expect(one).not.toContain("😀");
    expect(one).not.toContain("B");

    const two = messageMarkup(2);
    expect(two).toContain("A\ud83d");
    expect(two).not.toContain("😀");
    expect(two).not.toContain("B");

    const three = messageMarkup(3);
    expect(three).toContain("A😀");
    expect(three).not.toContain("B");

    const four = messageMarkup(4);
    expect(four).toContain("A😀B");
  });

  it("escapes literal unsafe-looking text instead of interpreting it as markup", () => {
    const document: TagNode = {
      type: "tag",
      name: "span",
      children: [text('<b>alert</b> & "x"')],
    };

    const markup = render(card(document, { revealed: 18 }));

    expect(markup).not.toContain("<b>");
    expect(markup).toContain("&lt;b&gt;alert&lt;/b&gt;");
    expect(markup).toContain("&amp;");
    expect(markup).toContain("&quot;x&quot;");
  });

  it("renders OK only when the confirmation capability is nonnull", () => {
    const document: TagNode = {
      type: "tag",
      name: "span",
      children: [text("done")],
    };

    const unavailable = render(
      card(document, { revealed: 4, confirm: null }),
    );
    expect(unavailable).not.toContain("stage-ok");
    expect(unavailable).not.toContain("OK");

    const available = render(
      card(document, { revealed: 4, confirm: () => {} }),
    );
    expect(available).toContain("stage-ok");
    expect(available).toContain("OK");
  });

  it("uses span and pixel geometry for the card bounds", () => {
    const document: TagNode = {
      type: "tag",
      name: "span",
      children: [text("x")],
    };

    const spans = render(card(document, {
      x: 3,
      y: 2,
      w: 14,
      h: 3,
      unit: "span",
    }));
    expect(spans).toContain("left:calc(var(--stage-span) * 3)");
    expect(spans).toContain("top:calc(var(--stage-span) * 2)");
    expect(spans).toContain("width:calc(var(--stage-span) * 14)");
    expect(spans).toContain("height:calc(var(--stage-span) * 3)");

    const pixels = render(card(document, {
      x: 10,
      y: 20,
      w: 30,
      h: 40,
      unit: "pixels",
    }));
    expect(pixels).toContain("left:10px");
    expect(pixels).toContain("top:20px");
    expect(pixels).toContain("width:30px");
    expect(pixels).toContain("height:40px");
  });
});
