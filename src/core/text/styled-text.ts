export interface TextNode {
  type: "text";
  content: string;
}

export interface TagNode {
  type: "tag";
  name: string;
  props?: Record<string, string>;
  children: StyledNode[];
}

export type StyledNode = TextNode | TagNode;

export function nodeLength(node: StyledNode): number {
  if (node.type === "text") {
    return node.content.length;
  }

  return node.children.reduce(
    (sum, child) => sum + nodeLength(child),
    0,
  );
}

export function revealStyledNode(
  node: StyledNode,
  remainingChars: number,
): StyledNode {
  if (node.type === "text") {
    return {
      type: "text",
      content: node.content.substring(0, Math.max(0, remainingChars)),
    };
  }

  let consumed = 0;

  const children = node.children.map((child) => {
    const length = nodeLength(child);
    const available = Math.max(0, remainingChars - consumed);
    const toRender = Math.min(length, available);

    consumed += length;

    return revealStyledNode(child, toRender);
  });

  return {
    type: "tag",
    name: node.name,
    props: node.props,
    children,
  };
}

export function flattenText(node: StyledNode): string {
  if (node.type === "text") {
    return node.content;
  }

  return node.children.map(flattenText).join("");
}
