import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  effectiveFields,
  effectiveSlotProperties,
  panelSections,
  type BlockDefinition,
  type NumberPanelField,
  type TextPanelField,
} from "../blocks/block-definition";
import { blockDefinition } from "../blocks/builtin-blocks";
import type { ExecutionInstance } from "../core/blocks/runtime";
import type { StageRectangle } from "../core/blocks/presentation";
import type { NumericSlot, Slot } from "../core/slots/numeric-slots";
import type { TimelineSnapshot } from "../core/execution/timeline-runner";
import { TimelineSession } from "./execution";
import { DEFAULT_TRACKS, toInteger, type Placement } from "./model";
import { createStageStore } from "./stage-state";
import { useExperimentStore } from "./store";

interface CalculateData {
  readonly expression: string;
  readonly arguments: Readonly<Record<string, number>>;
}

function definition(): BlockDefinition<CalculateData> {
  return blockDefinition("calculate") as BlockDefinition<CalculateData>;
}

function textField(data: CalculateData): TextPanelField<CalculateData> {
  const field = effectiveFields(definition(), data).find(
    (candidate): candidate is TextPanelField<CalculateData> =>
      candidate.kind === "text",
  );
  if (field === undefined) {
    throw new Error("Calculate expression field is missing");
  }
  return field;
}

function argumentField(
  data: CalculateData,
  label: string,
): NumberPanelField<CalculateData> {
  const field = effectiveFields(definition(), data).find(
    (candidate): candidate is NumberPanelField<CalculateData> =>
      candidate.kind === "number" &&
      candidate.section === "input" &&
      candidate.label === label,
  );
  if (field === undefined) {
    throw new Error(`Calculate argument "${label}" is missing`);
  }
  return field;
}

function commitExpression(
  data: CalculateData,
  expression: string,
): CalculateData {
  return textField(data).commit(data, expression);
}

function withArguments(
  data: CalculateData,
  entries: readonly (readonly [string, number])[],
): CalculateData {
  return entries.reduce(
    (current, [label, value]) =>
      argumentField(current, label).commit(current, value),
    data,
  );
}

function createData(
  expression: string,
  entries: readonly (readonly [string, number])[] = [],
): CalculateData {
  const base = definition().createData(1) as CalculateData;
  return withArguments(commitExpression(base, expression), entries);
}

function inputLabels(data: CalculateData): readonly string[] {
  return effectiveFields(definition(), data).flatMap((field) =>
    field.kind === "number" && field.section === "input" ? [field.label] : [],
  );
}

function propertyKey(
  data: CalculateData,
  label: string,
  direction: "input" | "output",
): string {
  const property = effectiveSlotProperties(definition(), data).find(
    (candidate) =>
      candidate.label === label && candidate.direction === direction,
  );
  if (property === undefined) {
    throw new Error(`Calculate property "${label}" is missing`);
  }
  return property.key;
}

function outputKey(data: CalculateData): string {
  const property = effectiveSlotProperties(definition(), data).find(
    (candidate) => candidate.direction === "output",
  );
  if (property === undefined) {
    throw new Error("Calculate output property is missing");
  }
  return property.key;
}

function resetStore(): void {
  useExperimentStore.setState({
    blocks: [],
    tracks: DEFAULT_TRACKS.map((track) => ({ ...track })),
    slots: [],
    selectedId: null,
    loops: [],
    bpm: 120,
  });
}

function addSlot(): string {
  useExperimentStore.getState().addSlot(null);
  const slots = useExperimentStore.getState().slots;
  return slots[slots.length - 1].id;
}

function createBlock(
  trackId: string = DEFAULT_TRACKS[0].id,
  start = 0,
): string {
  useExperimentStore
    .getState()
    .create(trackId, "calculate", toInteger(start), toInteger(1));
  const blocks = useExperimentStore.getState().blocks;
  const block = blocks[blocks.length - 1];
  if (block === undefined) {
    throw new Error("Calculate block was not created");
  }
  return block.id;
}

function blockById(id: string): Placement<CalculateData> | undefined {
  const block = useExperimentStore
    .getState()
    .blocks.find((candidate) => candidate.id === id);
  return block as Placement<CalculateData> | undefined;
}

function blockData(id: string): CalculateData {
  const block = blockById(id);
  if (block === undefined) {
    throw new Error(`Block "${id}" is missing`);
  }
  return block.data;
}

function storeCommitExpression(id: string, expression: string): void {
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      commitExpression(data as CalculateData, expression),
    );
}

function storeCommitArgument(id: string, label: string, value: number): void {
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      argumentField(data as CalculateData, label).commit(
        data as CalculateData,
        value,
      ),
    );
}

function bindInput(id: string, label: string, slotId: string): void {
  useExperimentStore
    .getState()
    .setSlotBinding(id, propertyKey(blockData(id), label, "input"), slotId);
}

function bindOutput(id: string, slotId: string): void {
  useExperimentStore
    .getState()
    .setSlotBinding(id, outputKey(blockData(id)), slotId);
}

function numericSlot(
  id: string,
  initializations: { boundary: number; path: string[]; value: number }[] = [],
): NumericSlot {
  return { id, trackId: null, type: "number", initializations };
}

function calculatePlacement(
  id: string,
  data: CalculateData,
  options: {
    start?: number;
    length?: number;
    slotBindings?: Partial<Record<string, string>>;
  } = {},
): Placement<CalculateData> {
  return {
    id,
    trackId: DEFAULT_TRACKS[0].id,
    start: toInteger(options.start ?? 0),
    length: toInteger(options.length ?? 1),
    cooperativeSkip: false,
    kind: "calculate",
    data,
    ...(options.slotBindings === undefined
      ? {}
      : { slotBindings: options.slotBindings }),
  };
}

function blockPlacement(
  kind: string,
  id: string,
  options: {
    trackId?: string;
    start?: number;
    length?: number;
    slotBindings?: Partial<Record<string, string>>;
  } = {},
): Placement {
  const length = options.length ?? 1;
  return {
    id,
    trackId: options.trackId ?? DEFAULT_TRACKS[0].id,
    start: toInteger(options.start ?? 0),
    length: toInteger(length),
    cooperativeSkip: false,
    kind,
    data: blockDefinition(kind).createData(length),
    ...(options.slotBindings === undefined
      ? {}
      : { slotBindings: options.slotBindings }),
  };
}

function setup(placements: readonly Placement[], slots: readonly Slot[] = []) {
  const stage = createStageStore();
  const started: ExecutionInstance[] = [];
  let snapshot: TimelineSnapshot | null = null;
  const session = new TimelineSession(
    DEFAULT_TRACKS,
    placements,
    [],
    120,
    stage.getState(),
    {
      slots,
      onSnapshot: (value) => {
        snapshot = value;
      },
      onExecutionStart: (instance) => {
        started.push(instance);
      },
    },
  );
  return {
    session,
    stage,
    started,
    snapshot: () => snapshot,
    blockState: (id: string) =>
      snapshot?.blocks.find((block) => block.id === id)?.state,
    rectangleX: (placementId: string) => {
      const instance = started.find(
        (candidate) => candidate.placement.id === placementId,
      );
      if (instance === undefined) {
        return undefined;
      }
      const item = stage
        .getState()
        .items.find(
          (candidate): candidate is StageRectangle =>
            candidate.id === instance.id && candidate.type === "rectangle",
        );
      return item?.x;
    },
  };
}

describe("calculate definition", () => {
  it("registers dynamic numeric arguments, an authored expression and a numeric output", () => {
    const definition = blockDefinition("calculate");
    expect(definition.label).toBe("Calculate");

    const data = createData("x + y");
    expect(inputLabels(data)).toEqual(["x", "y"]);

    const fields = panelSections(definition as BlockDefinition<CalculateData>, data)
      .flatMap((section) => section.fields);
    const expression = fields.find(
      (field): field is TextPanelField<CalculateData> => field.kind === "text",
    );
    expect(expression?.value(data)).toBe("x + y");
    expect(expression?.error?.(data) ?? null).toBeNull();

    const properties = effectiveSlotProperties(
      definition as BlockDefinition<CalculateData>,
      data,
    );
    expect(properties.filter((property) => property.direction === "output")).toHaveLength(1);
    expect(properties.find((property) => property.direction === "output")?.type).toBe(
      "number",
    );
  });

  it("uses internal property keys distinct from every identifier including out and __proto__", () => {
    const data = withArguments(createData("out + __proto__"), [
      ["out", 2],
      ["__proto__", 3],
    ]);
    const properties = effectiveSlotProperties(definition(), data);

    expect(inputLabels(data)).toEqual(["out", "__proto__"]);
    expect(argumentField(data, "out").value(data)).toBe(2);
    expect(argumentField(data, "__proto__").value(data)).toBe(3);

    const outKey = propertyKey(data, "out", "input");
    const protoKey = propertyKey(data, "__proto__", "input");
    const resultKey = outputKey(data);
    expect(outKey).not.toBe("out");
    expect(protoKey).not.toBe("__proto__");
    expect(resultKey).not.toBe("out");
    expect(new Set([outKey, protoKey, resultKey]).size).toBe(3);
    expect(
      properties.some(
        (property) =>
          property.direction === "output" && property.key === outKey,
      ),
    ).toBe(false);
  });

  it("retains parser-discovered identifiers and reports a syntax error", () => {
    const data = createData("x+");

    expect(inputLabels(data)).toEqual(["x"]);
    expect(textField(data).error?.(data)).toBeTruthy();
  });
});

describe("calculate dynamic arguments and bindings", () => {
  beforeEach(resetStore);

  it("keeps independent placements and disconnects removed bindings without restoring them", () => {
    const first = createBlock(DEFAULT_TRACKS[0].id, 0);
    const second = createBlock(DEFAULT_TRACKS[1].id, 0);
    storeCommitExpression(first, "x + y");
    storeCommitExpression(second, "x + z");
    storeCommitArgument(first, "x", 4);
    storeCommitArgument(first, "y", 5);

    expect(inputLabels(blockData(first))).toEqual(["x", "y"]);
    expect(inputLabels(blockData(second))).toEqual(["x", "z"]);

    const xSlot = addSlot();
    const ySlot = addSlot();
    const zSlot = addSlot();
    const outSlot = addSlot();
    bindInput(first, "x", xSlot);
    bindInput(first, "y", ySlot);
    bindOutput(first, outSlot);
    bindInput(second, "x", xSlot);
    bindInput(second, "z", zSlot);

    const xKey = propertyKey(blockData(first), "x", "input");
    const yKey = propertyKey(blockData(first), "y", "input");
    const resultKey = outputKey(blockData(first));
    expect(blockById(first)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [yKey]: ySlot,
      [resultKey]: outSlot,
    });

    storeCommitExpression(first, "x");

    expect(inputLabels(blockData(first))).toEqual(["x"]);
    expect(blockById(first)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [resultKey]: outSlot,
    });

    storeCommitExpression(first, "x + y");

    expect(inputLabels(blockData(first))).toEqual(["x", "y"]);
    expect(blockById(first)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [resultKey]: outSlot,
    });
    expect(argumentField(blockData(first), "x").value(blockData(first))).toBe(4);
    expect(argumentField(blockData(first), "y").value(blockData(first))).toBe(0);
    expect(inputLabels(blockData(second))).toEqual(["x", "z"]);
  });
});

describe("calculate execution", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("evaluates literals instantly and assigns its output at the block end", async () => {
    const data = withArguments(createData("a * 2 + 3"), [["a", 4]]);
    const calc = calculatePlacement("calc", data, {
      slotBindings: { [outputKey(data)]: "sum" },
    });
    const reader = blockPlacement("rectangle", "reader", {
      start: 1,
      slotBindings: { x: "sum" },
    });
    const run = setup([calc, reader], [numericSlot("sum")]);

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.blockState("calc")).toBe("completed");
    expect(run.snapshot()?.time).toBe(1);
    expect(run.rectangleX("reader")).toBe(11);
    run.session.dispose();
  });

  it("reads argument values from bound slots", async () => {
    const data = createData("a + b");
    const calc = calculatePlacement("calc", data, {
      slotBindings: {
        [propertyKey(data, "a", "input")]: "left",
        [propertyKey(data, "b", "input")]: "right",
        [outputKey(data)]: "sum",
      },
    });
    const reader = blockPlacement("rectangle", "reader", {
      start: 1,
      slotBindings: { x: "sum" },
    });
    const run = setup(
      [calc, reader],
      [
        numericSlot("left", [{ boundary: 0, path: [], value: 4 }]),
        numericSlot("right", [{ boundary: 0, path: [], value: 6 }]),
        numericSlot("sum"),
      ],
    );

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.rectangleX("reader")).toBe(10);
    run.session.dispose();
  });

  it("evaluates out and __proto__ arguments without property collision", async () => {
    const data = withArguments(createData("out + __proto__"), [["out", 2]]);
    const calc = calculatePlacement("calc", data, {
      slotBindings: {
        [propertyKey(data, "__proto__", "input")]: "proto",
        [outputKey(data)]: "sum",
      },
    });
    const reader = blockPlacement("rectangle", "reader", {
      start: 1,
      slotBindings: { x: "sum" },
    });
    const run = setup(
      [calc, reader],
      [
        numericSlot("proto", [{ boundary: 0, path: [], value: 3 }]),
        numericSlot("sum"),
      ],
    );

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.rectangleX("reader")).toBe(5);
    run.session.dispose();
  });

  it("does not assign its output before its end time", async () => {
    const data = withArguments(createData("a + b"), [
      ["a", 2],
      ["b", 3],
    ]);
    const calc = calculatePlacement("calc", data, {
      length: 3,
      slotBindings: { [outputKey(data)]: "sum" },
    });
    const gate = blockPlacement("wait", "gate", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 0,
      length: 1,
    });
    const inside = blockPlacement("rectangle", "inside", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 1,
      length: 1,
      slotBindings: { x: "sum" },
    });
    const reader = blockPlacement("rectangle", "reader", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 3,
      length: 1,
      slotBindings: { x: "sum" },
    });
    const run = setup(
      [calc, gate, inside, reader],
      [numericSlot("sum", [{ boundary: 0, path: [], value: 7 }])],
    );

    run.session.start();
    expect(run.blockState("calc")).toBe("running");

    await vi.advanceTimersByTimeAsync(0);

    expect(run.blockState("calc")).toBe("completed");
    expect(run.snapshot()?.time).toBe(0);

    await vi.advanceTimersByTimeAsync(500);

    expect(run.snapshot()?.time).toBe(1);
    expect(run.rectangleX("inside")).toBe(7);

    await vi.advanceTimersByTimeAsync(500);

    expect(run.snapshot()?.time).toBe(3);
    expect(run.rectangleX("reader")).toBe(5);
    run.session.dispose();
  });
});

describe("calculate validation", () => {
  beforeEach(resetStore);

  it("reports a syntax error in the panel and rejects before the runner starts", () => {
    const id = createBlock();
    storeCommitExpression(id, "x+");

    const data = blockData(id);
    expect(inputLabels(data)).toEqual(["x"]);
    expect(textField(data).error?.(data)).toBeTruthy();

    const run = setup([blockById(id)!]);
    expect(() => run.session.start()).toThrow(/Invalid expression/);
    expect(run.session.snapshot.phase).toBe("idle");
    expect(run.started).toHaveLength(0);
    run.session.dispose();
  });

  it("recovers after correcting the expression", async () => {
    vi.useFakeTimers();
    try {
      const id = createBlock();
      storeCommitExpression(id, "x+");
      const outSlot = addSlot();
      bindOutput(id, outSlot);

      storeCommitExpression(id, "x + 1");
      storeCommitArgument(id, "x", 2);

      const reader = blockPlacement("rectangle", "reader", {
        start: 1,
        slotBindings: { x: outSlot },
      });
      const run = setup(
        [blockById(id)!, reader],
        useExperimentStore.getState().slots,
      );

      run.session.start();
      await vi.advanceTimersByTimeAsync(0);

      expect(run.rectangleX("reader")).toBe(3);
      run.session.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
