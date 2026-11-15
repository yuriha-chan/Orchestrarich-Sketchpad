import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  effectiveFields,
  effectiveSlotProperties,
  type BlockDefinition,
  type TextPanelField,
  type ValuePanelField,
} from "../blocks/block-definition";
import { blockDefinition } from "../blocks/builtin-blocks";
import type { ExecutionInstance } from "../core/blocks/runtime";
import type { StageDialogueCard } from "../core/blocks/presentation";
import { flattenText } from "../core/text/styled-text";
import type {
  NumericSlot,
  Slot,
  StringSlot,
} from "../core/slots/numeric-slots";
import type { TimelineSnapshot } from "../core/execution/timeline-runner";
import { TimelineSession } from "./execution";
import { DEFAULT_TRACKS, toInteger, type Placement } from "./model";
import { createStageStore } from "./stage-state";
import { useExperimentStore } from "./store";

interface FormatData {
  readonly format: string;
  readonly arguments: Readonly<Record<string, number | string>>;
}

function dialogueDataForMessage(message: string) {
  const definition = blockDefinition("dialogue");
  const field = definition.fields.find(
    (candidate) => candidate.kind === "text" && candidate.key === "message",
  );
  if (field?.kind !== "text") {
    throw new Error("Dialogue message field is missing");
  }
  return field.commit(definition.createData(1), message);
}

function definition(): BlockDefinition<FormatData> {
  return blockDefinition("format") as BlockDefinition<FormatData>;
}

function textField(data: FormatData): TextPanelField<FormatData> {
  const field = effectiveFields(definition(), data).find(
    (candidate): candidate is TextPanelField<FormatData> =>
      candidate.kind === "text" && candidate.label === "Format",
  );
  if (field === undefined) {
    throw new Error("Format text field is missing");
  }
  return field;
}

function argumentField(
  data: FormatData,
  label: string,
): ValuePanelField<FormatData> {
  const field = effectiveFields(definition(), data).find(
    (candidate): candidate is ValuePanelField<FormatData> =>
      candidate.kind === "value" &&
      candidate.section === "input" &&
      candidate.label === label,
  );
  if (field === undefined) {
    throw new Error(`Format argument "${label}" is missing`);
  }
  return field;
}

function inputLabels(data: FormatData): readonly string[] {
  return effectiveFields(definition(), data).flatMap((field) =>
    field.kind === "value" && field.section === "input" ? [field.label] : [],
  );
}

function commitFormat(data: FormatData, format: string): FormatData {
  return textField(data).commit(data, format);
}

function withArguments(
  data: FormatData,
  entries: readonly (readonly [string, number | string])[],
): FormatData {
  return entries.reduce(
    (current, [label, value]) =>
      argumentField(current, label).commit(current, value),
    data,
  );
}

function createData(
  format: string,
  entries: readonly (readonly [string, number | string])[] = [],
): FormatData {
  const base = definition().createData(1) as FormatData;
  return withArguments(commitFormat(base, format), entries);
}

function propertyKey(
  data: FormatData,
  label: string,
  direction: "input" | "output",
): string {
  const property = effectiveSlotProperties(definition(), data).find(
    (candidate) =>
      candidate.label === label && candidate.direction === direction,
  );
  if (property === undefined) {
    throw new Error(`Format property "${label}" is missing`);
  }
  return property.key;
}

function outputKey(data: FormatData): string {
  const property = effectiveSlotProperties(definition(), data).find(
    (candidate) => candidate.direction === "output",
  );
  if (property === undefined) {
    throw new Error("Format output property is missing");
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

function addSlot(type: "number" | "string"): string {
  useExperimentStore.getState().addSlot(null, type);
  const slots = useExperimentStore.getState().slots;
  return slots[slots.length - 1].id;
}

function createBlock(
  trackId: string = DEFAULT_TRACKS[0].id,
  start = 0,
): string {
  useExperimentStore
    .getState()
    .create(trackId, "format", toInteger(start), toInteger(1));
  const blocks = useExperimentStore.getState().blocks;
  const block = blocks[blocks.length - 1];
  if (block === undefined) {
    throw new Error("Format block was not created");
  }
  return block.id;
}

function blockById(id: string): Placement<FormatData> | undefined {
  const block = useExperimentStore
    .getState()
    .blocks.find((candidate) => candidate.id === id);
  return block as Placement<FormatData> | undefined;
}

function blockData(id: string): FormatData {
  const block = blockById(id);
  if (block === undefined) {
    throw new Error(`Block "${id}" is missing`);
  }
  return block.data;
}

function storeCommitFormat(id: string, format: string): void {
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      commitFormat(data as FormatData, format),
    );
}

function storeCommitArgument(
  id: string,
  label: string,
  value: number | string,
): void {
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      argumentField(data as FormatData, label).commit(
        data as FormatData,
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

function stringSlot(
  id: string,
  initializations: { boundary: number; path: string[]; value: string }[] = [],
): StringSlot {
  return { id, trackId: null, type: "string", initializations };
}

function formatPlacement(
  id: string,
  data: FormatData,
  options: {
    trackId?: string;
    start?: number;
    length?: number;
    slotBindings?: Partial<Record<string, string>>;
  } = {},
): Placement<FormatData> {
  return {
    id,
    trackId: options.trackId ?? DEFAULT_TRACKS[0].id,
    start: toInteger(options.start ?? 0),
    length: toInteger(options.length ?? 1),
    cooperativeSkip: false,
    kind: "format",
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
    data?: unknown;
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
    data: options.data ?? blockDefinition(kind).createData(length),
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

  function dialogueFor(placementId: string): StageDialogueCard {
    const instance = [...started]
      .reverse()
      .find((candidate) => candidate.placement.id === placementId);
    if (instance === undefined) {
      throw new Error(`No started instance "${placementId}"`);
    }
    const item = stage
      .getState()
      .items.find(
        (candidate): candidate is StageDialogueCard =>
          candidate.id === instance.id && candidate.type === "dialogue",
      );
    if (item === undefined) {
      throw new Error(`No dialogue for "${placementId}"`);
    }
    return item;
  }

  return {
    session,
    stage,
    started,
    snapshot: () => snapshot,
    blockState: (id: string) =>
      snapshot?.blocks.find((block) => block.id === id)?.state,
    dialogueText: (placementId: string) =>
      flattenText(dialogueFor(placementId).document),
    advanceDialogue: async (placementId: string) => {
      for (let attempt = 0; attempt < 2000; attempt += 1) {
        const dialogue = dialogueFor(placementId);
        if (dialogue.confirm !== null) {
          dialogue.confirm();
          await vi.advanceTimersByTimeAsync(0);
          return;
        }
        await vi.advanceTimersByTimeAsync(16);
      }
      throw new Error(`Dialogue "${placementId}" did not enable confirmation`);
    },
  };
}

describe("format definition", () => {
  it("creates an empty, valid authored format with no arguments and a string output", () => {
    const formatDefinition = definition();
    const data = formatDefinition.createData(2) as FormatData;

    expect(data).toEqual({ format: "", arguments: {} });
    expect(formatDefinition.validate?.(data) ?? null).toBeNull();

    const text = textField(data);
    expect(text.label).toBe("Format");
    expect(text.value(data)).toBe("");
    expect(text.error?.(data) ?? null).toBeNull();

    const properties = effectiveSlotProperties(formatDefinition, data);
    expect(
      properties.filter((property) => property.direction === "input"),
    ).toEqual([]);
    const outputs = properties.filter(
      (property) => property.direction === "output",
    );
    expect(outputs).toHaveLength(1);
    expect(outputs[0]).toMatchObject({
      key: "@out",
      direction: "output",
      type: "string",
    });
  });

  it("reconciles one value argument per distinct placeholder in first-occurrence order", () => {
    const data = createData("<% b %><% a %><% b %><% a %>");

    expect(inputLabels(data)).toEqual(["b", "a"]);
    expect(textField(data).value(data)).toBe("<% b %><% a %><% b %><% a %>");

    for (const label of ["b", "a"]) {
      const field = argumentField(data, label);
      expect(field.kind).toBe("value");
      expect(field.section).toBe("input");
      expect(field.slot).toBe(true);
      expect(field.value(data)).toBe("");
    }
    expect(
      effectiveSlotProperties(definition(), data)
        .filter((property) => property.direction === "input")
        .map((property) => property.type),
    ).toEqual(["number|string", "number|string"]);
  });

  it("commits numeric and string literals into independent arguments", () => {
    const data = createData("value of x: <% x %>, value of y: <% y %>", [
      ["x", 42],
      ["y", "hello"],
    ]);

    expect(inputLabels(data)).toEqual(["x", "y"]);
    expect(argumentField(data, "x").value(data)).toBe(42);
    expect(argumentField(data, "y").value(data)).toBe("hello");

    const stringX = argumentField(data, "x").commit(data, "text");
    expect(argumentField(stringX, "x").value(stringX)).toBe("text");
    expect(argumentField(stringX, "y").value(stringX)).toBe("hello");

    const numericY = argumentField(stringX, "y").commit(stringX, 7);
    expect(argumentField(numericY, "y").value(numericY)).toBe(7);
    expect(argumentField(numericY, "x").value(numericY)).toBe("text");
  });

  it("keeps Unicode and reserved-like names collision-free", () => {
    const data = createData(
      "café <% café %>, 变量 <% 变量 %>, out <% out %>, proto <% __proto__ %>",
      [
        ["café", 1],
        ["变量", "two"],
        ["out", 3],
        ["__proto__", 4],
      ],
    );

    expect(inputLabels(data)).toEqual(["café", "变量", "out", "__proto__"]);
    expect(argumentField(data, "café").value(data)).toBe(1);
    expect(argumentField(data, "变量").value(data)).toBe("two");
    expect(argumentField(data, "out").value(data)).toBe(3);
    expect(argumentField(data, "__proto__").value(data)).toBe(4);

    const outKey = propertyKey(data, "out", "input");
    const protoKey = propertyKey(data, "__proto__", "input");
    const resultKey = outputKey(data);
    expect(outKey).toBe("arg:out");
    expect(protoKey).toBe("arg:__proto__");
    expect(resultKey).toBe("@out");
    expect(new Set([outKey, protoKey, resultKey]).size).toBe(3);
    expect(propertyKey(data, "café", "input")).not.toBe("café");
  });

  it("retains recognized names from an incomplete format and exposes its error", () => {
    const data = createData("<% x %> and <% y");

    expect(inputLabels(data)).toEqual(["x", "y"]);
    expect(textField(data).value(data)).toBe("<% x %> and <% y");
    expect(argumentField(data, "x").value(data)).toBe("");
    expect(argumentField(data, "y").value(data)).toBe("");
    expect(textField(data).error?.(data)).toBeTruthy();
    expect(definition().validate?.(data)).toBeTruthy();
  });

  it("reports malformed formats through the field and definition validation", () => {
    for (const source of [
      "<% %>",
      "before %> after",
      "<% x-y %>",
      "<% 1x %>",
    ]) {
      const data = createData(source);

      expect(textField(data).value(data), source).toBe(source);
      expect(textField(data).error?.(data), source).toBeTruthy();
      expect(definition().validate?.(data), source).toBeTruthy();
    }
  });
});

describe("format arguments and bindings", () => {
  beforeEach(resetStore);

  it("keeps independent argument lists per placement", () => {
    const first = createBlock(DEFAULT_TRACKS[0].id, 0);
    const second = createBlock(DEFAULT_TRACKS[1].id, 0);
    storeCommitFormat(first, "<% x %> and <% y %>");
    storeCommitFormat(second, "<% x %> and <% z %>");
    storeCommitArgument(first, "x", 4);
    storeCommitArgument(first, "y", "five");
    storeCommitArgument(second, "x", "six");
    storeCommitArgument(second, "z", 7);

    expect(inputLabels(blockData(first))).toEqual(["x", "y"]);
    expect(inputLabels(blockData(second))).toEqual(["x", "z"]);
    expect(argumentField(blockData(first), "x").value(blockData(first))).toBe(4);
    expect(argumentField(blockData(first), "y").value(blockData(first))).toBe(
      "five",
    );
    expect(argumentField(blockData(second), "x").value(blockData(second))).toBe(
      "six",
    );
    expect(argumentField(blockData(second), "z").value(blockData(second))).toBe(
      7,
    );
  });

  it("prunes removed bindings on an invalid commit and does not restore them when reintroduced", () => {
    const id = createBlock();
    storeCommitFormat(id, "<% x %> and <% y %>");
    const xSlot = addSlot("number");
    const ySlot = addSlot("string");
    const outSlot = addSlot("string");
    bindInput(id, "x", xSlot);
    bindInput(id, "y", ySlot);
    bindOutput(id, outSlot);

    const xKey = propertyKey(blockData(id), "x", "input");
    const yKey = propertyKey(blockData(id), "y", "input");
    const resultKey = outputKey(blockData(id));
    expect(blockById(id)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [yKey]: ySlot,
      [resultKey]: outSlot,
    });

    storeCommitFormat(id, "<% x %> and <% 1x %>");

    expect(blockData(id).format).toBe("<% x %> and <% 1x %>");
    expect(textField(blockData(id)).error?.(blockData(id))).toBeTruthy();
    expect(inputLabels(blockData(id))).toEqual(["x"]);
    expect(blockById(id)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [resultKey]: outSlot,
    });

    storeCommitArgument(id, "x", 9);
    storeCommitFormat(id, "<% x %> and <% y %>");

    expect(inputLabels(blockData(id))).toEqual(["x", "y"]);
    expect(argumentField(blockData(id), "x").value(blockData(id))).toBe(9);
    expect(argumentField(blockData(id), "y").value(blockData(id))).toBe("");
    expect(blockById(id)?.slotBindings).toEqual({
      [xKey]: xSlot,
      [resultKey]: outSlot,
    });
  });

  it("keeps a still-declared binding when its slot is unavailable", () => {
    const id = createBlock();
    storeCommitFormat(id, "<% x %>");
    storeCommitArgument(id, "x", 5);
    const xSlot = addSlot("number");
    bindInput(id, "x", xSlot);

    const xKey = propertyKey(blockData(id), "x", "input");
    expect(blockById(id)?.slotBindings).toEqual({ [xKey]: xSlot });

    useExperimentStore.getState().removeSlot(xSlot);
    storeCommitFormat(id, "prefix <% x %>");

    expect(inputLabels(blockData(id))).toEqual(["x"]);
    expect(argumentField(blockData(id), "x").value(blockData(id))).toBe(5);
    expect(blockById(id)?.slotBindings).toEqual({ [xKey]: xSlot });
  });
});

describe("format execution", () => {
  beforeEach(() => {
    resetStore();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("assigns a rendered mixed result to a string slot consumed by dialogue", async () => {
    const data = createData("value of x: <% x %>, value of y: <% y %>", [
      ["x", 42],
      ["y", "hello"],
    ]);
    const producer = formatPlacement("producer", data, {
      slotBindings: { [outputKey(data)]: "message" },
    });
    const reader = blockPlacement("dialogue", "reader", {
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "message" },
    });
    const run = setup([producer, reader], [stringSlot("message")]);

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.blockState("producer")).toBe("completed");
    expect(run.dialogueText("reader")).toBe(
      "value of x: 42, value of y: hello",
    );
    run.session.dispose();
  });

  it("renders repeated Unicode and reserved-like names at execution", async () => {
    const data = createData(
      "<% café %>|<% out %>|<% __proto__ %>|<% café %>",
      [
        ["café", "α"],
        ["out", 2],
        ["__proto__", 3],
      ],
    );
    const producer = formatPlacement("producer", data, {
      slotBindings: { [outputKey(data)]: "message" },
    });
    const reader = blockPlacement("dialogue", "reader", {
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "message" },
    });
    const run = setup([producer, reader], [stringSlot("message")]);

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.dialogueText("reader")).toBe("α|2|3|α");
    run.session.dispose();
  });

  it("reads numeric and string argument values from bound slots", async () => {
    const data = createData("<% left %> + <% right %>");
    const producer = formatPlacement("producer", data, {
      slotBindings: {
        [propertyKey(data, "left", "input")]: "left",
        [propertyKey(data, "right", "input")]: "right",
        [outputKey(data)]: "result",
      },
    });
    const reader = blockPlacement("dialogue", "reader", {
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "result" },
    });
    const run = setup(
      [producer, reader],
      [
        numericSlot("left", [{ boundary: 0, path: [], value: 4 }]),
        stringSlot("right", [{ boundary: 0, path: [], value: "six" }]),
        stringSlot("result"),
      ],
    );

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.dialogueText("reader")).toBe("4 + six");
    run.session.dispose();
  });

  it("renders an empty format and empty argument values as empty text", async () => {
    const emptyFormat = definition().createData(1) as FormatData;
    const emptyValue = createData("<% x %>", [["x", ""]]);
    const first = formatPlacement("empty-format", emptyFormat, {
      slotBindings: { [outputKey(emptyFormat)]: "first" },
    });
    const second = formatPlacement("empty-value", emptyValue, {
      trackId: DEFAULT_TRACKS[1].id,
      slotBindings: { [outputKey(emptyValue)]: "second" },
    });
    const firstReader = blockPlacement("dialogue", "first-reader", {
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "first" },
    });
    const secondReader = blockPlacement("dialogue", "second-reader", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "second" },
    });
    const run = setup(
      [first, second, firstReader, secondReader],
      [stringSlot("first"), stringSlot("second")],
    );

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.dialogueText("first-reader")).toBe("");
    expect(run.dialogueText("second-reader")).toBe("");
    run.session.dispose();
  });

  it("assigns the formatted result at its end, not while a gate holds the clock", async () => {
    const data = createData("value of x: <% x %>, value of y: <% y %>", [
      ["x", 42],
      ["y", "hello"],
    ]);
    const producer = formatPlacement("producer", data, {
      length: 3,
      slotBindings: { [outputKey(data)]: "message" },
    });
    const gate = blockPlacement("wait", "gate", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 0,
      length: 1,
    });
    const inside = blockPlacement("dialogue", "inside", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "message" },
    });
    const after = blockPlacement("dialogue", "after", {
      trackId: DEFAULT_TRACKS[1].id,
      start: 3,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": "message" },
    });
    const run = setup(
      [producer, gate, inside, after],
      [
        stringSlot("message", [
          { boundary: 0, path: [], value: "initial text" },
        ]),
      ],
    );

    run.session.start();
    expect(run.blockState("producer")).toBe("running");

    await vi.advanceTimersByTimeAsync(0);

    expect(run.blockState("producer")).toBe("completed");
    expect(run.snapshot()?.time).toBe(0);
    expect(run.blockState("inside~0")).toBe("pending");

    await vi.advanceTimersByTimeAsync(500);

    expect(run.snapshot()?.time).toBe(1);
    expect(run.dialogueText("inside")).toBe("initial text");

    await vi.advanceTimersByTimeAsync(500);
    await run.advanceDialogue("inside");
    await vi.advanceTimersByTimeAsync(0);

    expect(run.snapshot()?.time).toBe(3);
    expect(run.dialogueText("after")).toBe(
      "value of x: 42, value of y: hello",
    );

    await vi.advanceTimersByTimeAsync(1500);
    await run.advanceDialogue("after");
    await vi.advanceTimersByTimeAsync(0);
    expect(run.snapshot()?.phase).toBe("finished");
    run.session.dispose();
  });

  it("rejects a malformed format before any execution or stage effect starts", () => {
    const data = createData("<% x %> and <% 1x %>");
    expect(textField(data).error?.(data)).toBeTruthy();
    expect(definition().validate?.(data)).toBeTruthy();

    const producer = formatPlacement("producer", data);
    const run = setup([producer]);

    expect(() => run.session.start()).toThrow(/Invalid block data/);
    expect(run.session.snapshot.phase).toBe("idle");
    expect(run.started).toHaveLength(0);
    expect(run.stage.getState().items).toEqual([]);
    run.session.dispose();
  });

  it("recovers after correcting a malformed format", async () => {
    const id = createBlock();
    storeCommitFormat(id, "<% x %> and <% 1x %>");
    const outSlot = addSlot("string");
    bindOutput(id, outSlot);
    storeCommitFormat(id, "<% x %> and <% y %>");
    storeCommitArgument(id, "x", 1);
    storeCommitArgument(id, "y", "two");

    const reader = blockPlacement("dialogue", "reader", {
      start: 1,
      length: 1,
      data: dialogueDataForMessage("<% message %>"),
      slotBindings: { "arg:message": outSlot },
    });
    const run = setup(
      [blockById(id)!, reader],
      useExperimentStore.getState().slots,
    );

    run.session.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(run.dialogueText("reader")).toBe("1 and two");
    run.session.dispose();
  });

  it("rejects a string result bound to a numeric slot", () => {
    const data = createData("<% x %>", [["x", 1]]);
    const producer = formatPlacement("producer", data, {
      slotBindings: { [outputKey(data)]: "count" },
    });
    const run = setup(
      [producer],
      [numericSlot("count", [{ boundary: 0, path: [], value: 0 }])],
    );

    expect(() => run.session.start()).toThrow(/Invalid slot bindings/);
    expect(run.started).toHaveLength(0);
    expect(run.stage.getState().items).toEqual([]);
    run.session.dispose();
  });
});
