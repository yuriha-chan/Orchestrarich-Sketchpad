import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { toInteger } from "./model";
import { InsertSpaceDialog, parseInsertionAmount } from "./insert-space-menu";

function attr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`));
  return match?.[1] ?? null;
}

function textContent(markup: string): string {
  return markup
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inputTag(markup: string): string {
  const match = markup.match(/<input\b[^>]*>/);
  if (match === null) {
    throw new Error("Expected the form to render an input");
  }
  return match[0];
}

function buttonTag(markup: string, label: string): string {
  for (const match of markup.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)) {
    if (textContent(match[0]).toLowerCase().includes(label.toLowerCase())) {
      return match[0];
    }
  }
  throw new Error(`Expected the form to render a "${label}" button`);
}

function hasAccessibleLabel(markup: string, input: string): boolean {
  const ariaLabel = attr(input, "aria-label");
  if (ariaLabel !== null && ariaLabel.trim() !== "") {
    return true;
  }

  const inputId = attr(input, "id");
  for (const match of markup.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g)) {
    const label = match[0];
    if (textContent(label) === "") {
      continue;
    }
    if (
      (inputId !== null && attr(label, "for") === inputId) ||
      label.includes(input)
    ) {
      return true;
    }
  }
  return false;
}

function dialogTag(markup: string): string {
  const match = markup.match(/<dialog\b[^>]*>/);
  if (match === null) {
    throw new Error("Expected the dialog to render a native <dialog> element");
  }
  return match[0];
}

function textById(markup: string, id: string): string {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = markup.match(
    new RegExp(
      `<([a-z][a-z0-9-]*)\\b[^>]*\\bid="${escaped}"[^>]*>([\\s\\S]*?)<\\/\\1>`,
      "i",
    ),
  );
  return match === null ? "" : textContent(match[2]);
}

function accessibleName(markup: string, tag: string): string {
  const ariaLabel = attr(tag, "aria-label");
  if (ariaLabel !== null && ariaLabel.trim() !== "") {
    return ariaLabel.trim();
  }

  const labelledBy = attr(tag, "aria-labelledby");
  if (labelledBy === null) {
    return "";
  }

  return labelledBy
    .split(/\s+/)
    .map((id) => textById(markup, id))
    .filter((text) => text !== "")
    .join(" ");
}

function renderDialog(editable = true, position = 7): string {
  return renderToStaticMarkup(
    <InsertSpaceDialog
      position={toInteger(position)}
      editable={editable}
      onInsert={() => true}
      onClose={() => {}}
    />,
  );
}

describe("parseInsertionAmount", () => {
  it.each([
    ["1", 1],
    ["7", 7],
    ["42", 42],
    [" 12 ", 12],
    ["\t3\n", 3],
    ["2.0", 2],
  ])("accepts %j as the positive integer %i", (draft, expected) => {
    expect(parseInsertionAmount(draft)).toBe(expected);
  });

  it.each([
    ["", "empty"],
    ["   ", "blank"],
    ["0", "zero"],
    ["-0", "negative zero"],
    ["-1", "negative"],
    ["1.5", "fraction"],
    ["2.9", "fraction that would round"],
    ["abc", "malformed"],
    ["1abc", "partially numeric"],
    ["NaN", "NaN"],
    ["Infinity", "infinite"],
    ["-Infinity", "negative infinite"],
    ["1e309", "overflow to infinity"],
  ])("rejects %j (%s)", (draft) => {
    expect(parseInsertionAmount(draft)).toBeNull();
  });
});

describe("InsertSpaceDialog", () => {
  it("renders a native dialog with an accessible title naming the insertion time", () => {
    const markup = renderDialog(true, 23);
    const dialog = dialogTag(markup);

    expect(accessibleName(markup, dialog)).toContain("Insert space at t=23");
  });

  it("renders a labeled number input constrained to whole cells with default 1", () => {
    const markup = renderDialog();
    const input = inputTag(markup);

    expect(attr(input, "type")).toBe("number");
    expect(attr(input, "min")).toBe("1");
    expect(attr(input, "step")).toBe("1");
    expect(attr(input, "value")).toBe("1");
    expect(attr(input, "autofocus")).not.toBeNull();
    expect(hasAccessibleLabel(markup, input)).toBe(true);
  });

  it("renders an Insert space submit action and a non-submit Cancel action", () => {
    const markup = renderDialog();

    expect(markup).toMatch(/<form\b/);
    expect(attr(buttonTag(markup, "Insert space"), "type")).toBe("submit");
    expect(attr(buttonTag(markup, "Cancel"), "type")).toBe("button");
    expect(textContent(markup)).toContain("Insert space");
  });

  it("enables the count and submit controls by default when editable", () => {
    const markup = renderDialog();

    expect(attr(inputTag(markup), "disabled")).toBeNull();
    expect(attr(buttonTag(markup, "Insert space"), "disabled")).toBeNull();
  });

  it("disables the count and submit controls when read-only", () => {
    const markup = renderDialog(false);

    expect(attr(inputTag(markup), "disabled")).not.toBeNull();
    expect(attr(buttonTag(markup, "Insert space"), "disabled")).not.toBeNull();
    expect(attr(buttonTag(markup, "Cancel"), "disabled")).toBeNull();
  });
});
