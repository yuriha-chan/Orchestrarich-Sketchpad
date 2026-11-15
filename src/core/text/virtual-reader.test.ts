import { describe, expect, it } from "vitest";

import { flattenText, type TagNode } from "./styled-text.ts";
import {
  startReader,
  type PhaseBoundary,
  type ReaderContext,
  type TextRenderTarget,
} from "./virtual-reader.ts";

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

async function flushMicrotasks(): Promise<void> {
  for (let index = 0; index < 20; index += 1) {
    await Promise.resolve();
  }
}

class ManualClock {
  private current = 0;
  private readonly frames: Deferred<number>[] = [];

  now(): number {
    return this.current;
  }

  nextFrame(): Promise<number> {
    const frame = deferred<number>();
    this.frames.push(frame);
    return frame.promise;
  }

  setNow(time: number): void {
    this.current = time;
  }

  resolveFrame(time: number): void {
    const frame = this.frames.shift();
    if (frame === undefined) {
      throw new Error(`No pending frame at ${time}`);
    }
    this.current = time;
    frame.resolve(time);
  }

  pendingFrames(): number {
    return this.frames.length;
  }
}

class ManualPhases {
  readonly calls: string[] = [];
  private readonly gates: Array<{ id: string; gate: Deferred<void> }> = [];

  reach(id: string): Promise<void> {
    this.calls.push(id);
    const gate = deferred<void>();
    this.gates.push({ id, gate });
    return gate.promise;
  }

  releaseNext(): void {
    const next = this.gates.shift();
    if (next === undefined) {
      throw new Error("No pending phase gate");
    }
    next.gate.resolve();
  }

  pending(): string[] {
    return this.gates.map((entry) => entry.id);
  }
}

interface Harness {
  readonly target: TextRenderTarget;
  readonly clock: ManualClock;
  readonly phases: ManualPhases;
  readonly context: ReaderContext;
  readonly documents: TagNode[];
  readonly reveals: number[];
  readonly events: string[];
}

function createHarness(): Harness {
  const clock = new ManualClock();
  const phases = new ManualPhases();
  const documents: TagNode[] = [];
  const reveals: number[] = [];
  const events: string[] = [];

  const target: TextRenderTarget = {
    setDocument(root) {
      documents.push(root);
      events.push("document");
    },
    setReveal(cursor) {
      reveals.push(cursor);
      events.push(`reveal:${cursor}`);
    },
  };

  const context: ReaderContext = {
    clock: {
      now: () => clock.now(),
      nextFrame: () => clock.nextFrame(),
    },
    phase: {
      reach: (id) => {
        events.push(`reach:${id}`);
        return phases.reach(id);
      },
    },
  };

  return { target, clock, phases, context, documents, reveals, events };
}

function guard(promise: Promise<void>): Promise<void> {
  void promise.catch(() => undefined);
  return promise;
}

function documentWith(content: string): TagNode {
  return {
    type: "tag",
    name: "span",
    children: [{ type: "text", content }],
  };
}

interface Launched {
  readonly harness: Harness;
  readonly tree: TagNode;
  readonly run: Promise<void>;
}

async function launch(
  content: string,
  phases: readonly PhaseBoundary[] = [],
  charsPerSecond?: number,
): Promise<Launched> {
  const harness = createHarness();
  const tree = documentWith(content);
  const run = guard(
    charsPerSecond === undefined
      ? startReader(tree, harness.target, phases, harness.context)
      : startReader(
          tree,
          harness.target,
          phases,
          harness.context,
          charsPerSecond,
        ),
  );
  await flushMicrotasks();
  return { harness, tree, run };
}

async function advance(harness: Harness, time: number): Promise<void> {
  harness.clock.resolveFrame(time);
  await flushMicrotasks();
}

function trackCompletion(run: Promise<void>): () => boolean {
  let completed = false;
  void run.then(
    () => {
      completed = true;
    },
    () => undefined,
  );
  return () => completed;
}

describe("startReader", () => {
  it("sets the document and cursor then reveals one UTF-16 unit per default-speed frame", async () => {
    const { harness, tree, run } = await launch("abc");

    expect(harness.events).toEqual(["document", "reveal:0"]);
    expect(harness.documents).toEqual([tree]);
    expect(harness.documents[0]).toBe(tree);
    expect(harness.reveals).toEqual([0]);
    expect(harness.clock.pendingFrames()).toBe(1);

    const before = structuredClone(tree);

    await advance(harness, 49);
    expect(harness.reveals).toEqual([0]);
    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 50);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 100);
    expect(harness.reveals).toEqual([0, 1, 2]);

    await advance(harness, 150);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2, 3]);
    expect(harness.clock.pendingFrames()).toBe(0);
    expect(tree).toEqual(before);
  });

  it("uses an explicit ordinary speed", async () => {
    const { harness, run } = await launch("a", [], 20);

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 49);
    expect(harness.reveals).toEqual([0]);

    await advance(harness, 50);
    await run;

    expect(harness.reveals).toEqual([0, 1]);
  });

  it("uses a custom speed", async () => {
    const { harness, run } = await launch("ab", [], 10);

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 99);
    expect(harness.reveals).toEqual([0]);

    await advance(harness, 100);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 199);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 200);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("advances the cursor by UTF-16 code units for supplementary characters", async () => {
    const { harness, tree, run } = await launch("😀");

    expect(harness.reveals).toEqual([0]);
    expect(flattenText(tree)).toBe("😀");
    expect(flattenText(tree).length).toBe(2);

    await advance(harness, 50);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 100);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it.each(["。", "？", "！"])(
    "multiplies the threshold by seven after %s",
    async (mark) => {
      const { harness, run } = await launch(`${mark}a`);

      expect(harness.reveals).toEqual([0]);

      await advance(harness, 50);
      expect(harness.reveals).toEqual([0, 1]);

      await advance(harness, 399);
      expect(harness.reveals).toEqual([0, 1]);

      await advance(harness, 400);
      await run;

      expect(harness.reveals).toEqual([0, 1, 2]);
    },
  );

  it("multiplies the threshold by five for a current ellipsis", async () => {
    const { harness, run } = await launch("…a");

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 249);
    expect(harness.reveals).toEqual([0]);

    await advance(harness, 250);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 300);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("combines the preceding punctuation and current ellipsis factors", async () => {
    const { harness, run } = await launch("。…");

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 50);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 1799);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 1800);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("compensates a late frame through the accumulated delay", async () => {
    const { harness, run } = await launch("ab");

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 100);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 139);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 140);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("resets delay above 2000 before the threshold check", async () => {
    const { harness, run } = await launch("ab");

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 2100);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 2100);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 2149);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 2150);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("does not reset a delay of exactly 2000", async () => {
    const { harness, run } = await launch("ab");

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 2050);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 2050);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });

  it("awaits beginning markers before requesting a frame", async () => {
    const { harness, run } = await launch("ab", [{ offset: 0, id: "start" }]);

    expect(harness.events).toEqual(["document", "reveal:0", "reach:start"]);
    expect(harness.phases.calls).toEqual(["start"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 50);
    await advance(harness, 100);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
    expect(harness.phases.calls).toEqual(["start"]);
  });

  it("awaits adjacent markers in order before revealing following text", async () => {
    const { harness, run } = await launch("abc", [
      { offset: 1, id: "one" },
      { offset: 2, id: "two" },
    ]);

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 50);

    expect(harness.reveals).toEqual([0, 1]);
    expect(harness.phases.calls).toEqual(["one"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 100);

    expect(harness.reveals).toEqual([0, 1, 2]);
    expect(harness.phases.calls).toEqual(["one", "two"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 150);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2, 3]);
  });

  it("awaits duplicate markers at one cursor in occurrence order", async () => {
    const { harness, run } = await launch("ab", [
      { offset: 1, id: "same" },
      { offset: 1, id: "same" },
    ]);

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 50);

    expect(harness.reveals).toEqual([0, 1]);
    expect(harness.phases.calls).toEqual(["same"]);
    expect(harness.phases.pending()).toEqual(["same"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.phases.calls).toEqual(["same", "same"]);
    expect(harness.phases.pending()).toEqual(["same"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 100);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
    expect(harness.phases.calls).toEqual(["same", "same"]);
  });

  it("awaits an end marker before completing", async () => {
    const { harness, run } = await launch("ab", [{ offset: 2, id: "end" }]);
    const isCompleted = trackCompletion(run);

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 50);
    await advance(harness, 100);

    expect(harness.reveals).toEqual([0, 1, 2]);
    expect(harness.phases.calls).toEqual(["end"]);
    expect(harness.clock.pendingFrames()).toBe(0);
    await flushMicrotasks();
    expect(isCompleted()).toBe(false);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(isCompleted()).toBe(true);
    await run;
  });

  it("completes empty text without requesting a frame", async () => {
    const { harness, run } = await launch("");

    expect(harness.events).toEqual(["document", "reveal:0"]);
    expect(harness.reveals).toEqual([0]);
    expect(harness.clock.pendingFrames()).toBe(0);

    await run;

    expect(harness.reveals).toEqual([0]);
    expect(harness.phases.calls).toEqual([]);
  });

  it("awaits a zero-offset end marker before completing empty text", async () => {
    const { harness, run } = await launch("", [{ offset: 0, id: "end" }]);
    const isCompleted = trackCompletion(run);

    expect(harness.events).toEqual(["document", "reveal:0", "reach:end"]);
    expect(harness.phases.calls).toEqual(["end"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    await flushMicrotasks();
    expect(isCompleted()).toBe(false);

    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(isCompleted()).toBe(true);
    await run;
  });

  it("resets the clock origin and delay after waiting for a marker", async () => {
    const { harness, run } = await launch("ab", [{ offset: 1, id: "pause" }]);

    expect(harness.reveals).toEqual([0]);

    await advance(harness, 100);

    expect(harness.reveals).toEqual([0, 1]);
    expect(harness.phases.calls).toEqual(["pause"]);
    expect(harness.clock.pendingFrames()).toBe(0);

    harness.clock.setNow(5000);
    harness.phases.releaseNext();
    await flushMicrotasks();

    expect(harness.clock.pendingFrames()).toBe(1);

    await advance(harness, 5049);
    expect(harness.reveals).toEqual([0, 1]);

    await advance(harness, 5050);
    await run;

    expect(harness.reveals).toEqual([0, 1, 2]);
  });
});
