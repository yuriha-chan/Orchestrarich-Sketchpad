import { flattenText, type TagNode } from "./styled-text.ts";

export interface TextRenderTarget {
  setDocument(root: TagNode): void;
  setReveal(cursor: number): void;
}

export interface PhaseBoundary {
  readonly offset: number;
  readonly id: string;
}

export interface ReaderContext {
  clock: {
    now(): number;
    nextFrame(): Promise<number>;
  };
  phase: {
    reach(id: string): Promise<void>;
  };
}

export async function startReader(
  root: TagNode,
  target: TextRenderTarget,
  phases: readonly PhaseBoundary[],
  context: ReaderContext,
  charsPerSecond = 20,
): Promise<void> {
  target.setDocument(root);
  target.setReveal(0);

  const text = flattenText(root);

  let cursor = 0;
  let phaseIndex = 0;

  const reachPhases = async () => {
    let reached = false;

    while (
      phaseIndex < phases.length &&
      phases[phaseIndex].offset === cursor
    ) {
      await context.phase.reach(phases[phaseIndex].id);
      phaseIndex++;
      reached = true;
    }

    return reached;
  };

  await reachPhases();

  let lastUpdate = context.clock.now();
  let delay = 0;

  const K = 0.2;

  while (cursor < text.length) {
    const now = await context.clock.nextFrame();

    let dt = 1000 / charsPerSecond;

    if (["。", "？", "！"].includes(text[cursor - 1])) {
      dt *= 7;
    }

    if (text[cursor] === "…") {
      dt *= 5;
    }

    const elapsed = now - lastUpdate;

    if (delay > 2000) {
      delay = 0;
    }

    if (elapsed + K * delay < dt) {
      continue;
    }

    lastUpdate = now;
    delay += elapsed - dt;

    cursor++;

    target.setReveal(cursor);

    if (await reachPhases()) {
      lastUpdate = context.clock.now();
      delay = 0;
    }
  }
}
