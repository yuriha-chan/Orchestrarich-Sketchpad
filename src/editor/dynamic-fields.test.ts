import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  deriveSlotProperties,
  effectiveFields,
  effectiveSlotProperties,
  panelSections,
  type BlockDefinition,
  type BlockDefinitionSpec,
  type NumberPanelField,
  type OutputPanelField,
  type PanelField,
  type ValuePanelField,
} from "../blocks/block-definition";
import { valueInput } from "../blocks/block-inputs";
import { BLOCK_DEFINITIONS, blockDefinition } from "../blocks/builtin-blocks";
import type { Slot } from "../core/slots/numeric-slots";
import { slotReads, slotWrites } from "./execution";
import { outputWires, slotWires, type SlotWireLayout } from "./slot-wires";
import { buildTimelineLayout } from "./timeline-layout";
import { timelineRows } from "./timeline-rows";
import {
  DEFAULT_BPM,
  DEFAULT_TRACKS,
  toInteger,
  type Placement,
  type Track,
} from "./model";
import { useExperimentStore } from "./store";

interface DynamicData {
  args: readonly string[];
  values: Record<string, number>;
  result: number;
}

function argumentField(argument: string): NumberPanelField<DynamicData> {
  return {
    kind: "number",
    section: "input",
    key: argument,
    label: argument.toUpperCase(),
    slot: true,
    min: -1000,
    max: 1000,
    step: 1,
    value: (data) => data.values[argument] ?? 0,
    commit: (data, value) =>
      Number.isFinite(value)
        ? { ...data, values: { ...data.values, [argument]: value } }
        : data,
  };
}

const dynamicOutput: OutputPanelField<DynamicData> = {
  kind: "output",
  section: "output",
  key: "result",
  label: "Result",
};

const dynamicSpec = {
  kind: "dynamic-arguments",
  label: "Dynamic Arguments",
  color: "#334155",
  icon: "Calculator",
  fields: [dynamicOutput],
  dynamicFields: (data: DynamicData): readonly PanelField<DynamicData>[] =>
    data.args.map(argumentField),
  createData: (): DynamicData => ({
    args: ["x", "y"],
    values: { x: 1, y: 2 },
    result: 0,
  }),
  convertFrom: (): DynamicData => ({ args: [], values: {}, result: 0 }),
  createExecution: () => {
    throw new Error("dynamic argument execution is not used in this test");
  },
} satisfies BlockDefinitionSpec<DynamicData>;

const dynamicDefinition: BlockDefinition<DynamicData> = {
  ...dynamicSpec,
  slotProperties: deriveSlotProperties(dynamicSpec.fields),
};

const dynamicTargetSpec = {
  ...dynamicSpec,
  kind: "dynamic-target",
  label: "Dynamic Target",
  convertFrom: (): DynamicData => ({
    args: ["x", "z"],
    values: {},
    result: 0,
  }),
} satisfies BlockDefinitionSpec<DynamicData>;

const dynamicTargetDefinition: BlockDefinition<DynamicData> = {
  ...dynamicTargetSpec,
  slotProperties: deriveSlotProperties(dynamicTargetSpec.fields),
};

interface MixedValueData {
  value: number | string;
}

function mixedValueField(): ValuePanelField<MixedValueData> {
  return {
    kind: "value",
    section: "input",
    key: "value",
    label: "Value",
    slot: true,
    value: (data) => data.value,
    commit: (data, value) => ({ ...data, value }),
  };
}

function mixedDefinition(kind: string): BlockDefinition<MixedValueData> {
  const spec = {
    kind,
    label: "Mixed Value",
    color: "#0f172a",
    icon: "Calculator",
    fields: [mixedValueField()],
    createData: (): MixedValueData => ({ value: "" }),
    convertFrom: (): MixedValueData => ({ value: "" }),
    createExecution: () => {
      throw new Error("mixed value execution is not used in this test");
    },
  } satisfies BlockDefinitionSpec<MixedValueData>;
  return {
    ...spec,
    slotProperties: deriveSlotProperties(spec.fields),
  };
}

const mixedSourceDefinition = mixedDefinition("mixed-value-source");
const mixedTargetDefinition = mixedDefinition("mixed-value-target");
const mixedValueDefinition = mixedDefinition("mixed-value");

const mixedDefinitions = [
  mixedSourceDefinition,
  mixedTargetDefinition,
  mixedValueDefinition,
] as unknown as BlockDefinition[];

beforeAll(() => {
  const registry = BLOCK_DEFINITIONS as BlockDefinition[];
  registry.push(
    dynamicDefinition as unknown as BlockDefinition,
    dynamicTargetDefinition as unknown as BlockDefinition,
    ...mixedDefinitions,
  );
});

afterAll(() => {
  const registry = BLOCK_DEFINITIONS as BlockDefinition[];
  for (const definition of [
    dynamicDefinition,
    dynamicTargetDefinition,
    ...mixedDefinitions,
  ] as unknown as BlockDefinition[]) {
    const index = registry.indexOf(definition);
    if (index >= 0) {
      registry.splice(index, 1);
    }
  }
});

function resetStore(): void {
  useExperimentStore.setState({
    blocks: [],
    tracks: DEFAULT_TRACKS.map((track) => ({ ...track })),
    slots: [],
    selectedId: null,
    loops: [],
    bpm: DEFAULT_BPM,
  });
}

beforeEach(resetStore);

function dynamicData(
  args: readonly string[],
  values: Record<string, number> = {},
  result = 0,
): DynamicData {
  return { args, values, result };
}

function dynamicPlacement(
  id: string,
  data: DynamicData,
  slotBindings?: Partial<Record<string, string>>,
): Placement<DynamicData> {
  return {
    id,
    trackId: DEFAULT_TRACKS[0].id,
    start: toInteger(0),
    length: toInteger(1),
    cooperativeSkip: false,
    kind: "dynamic-arguments",
    data,
    slotBindings,
  };
}

function addSlot(
  trackId: string | null,
  type: "number" | "string" = "number",
): string {
  useExperimentStore.getState().addSlot(trackId, type);
  const slots = useExperimentStore.getState().slots;
  return slots[slots.length - 1].id;
}

function createDynamic(
  trackId: string = DEFAULT_TRACKS[0].id,
  start = 0,
): string {
  useExperimentStore
    .getState()
    .create(trackId, "dynamic-arguments", toInteger(start), toInteger(1));
  const blocks = useExperimentStore.getState().blocks;
  return blocks[blocks.length - 1].id;
}

function commitArgs(id: string, args: readonly string[]): void {
  useExperimentStore.getState().editBlockData(id, (data) => ({
    ...(data as DynamicData),
    args,
  }));
}

function blockById(id: string): Placement<DynamicData> | undefined {
  const block = useExperimentStore
    .getState()
    .blocks.find((candidate) => candidate.id === id);
  return block as Placement<DynamicData> | undefined;
}

function createMixed(
  kind: string = "mixed-value",
  trackId: string = DEFAULT_TRACKS[0].id,
  start = 0,
): string {
  useExperimentStore
    .getState()
    .create(trackId, kind, toInteger(start), toInteger(1));
  const blocks = useExperimentStore.getState().blocks;
  return blocks[blocks.length - 1].id;
}

function mixedById(id: string): Placement<MixedValueData> | undefined {
  const block = useExperimentStore
    .getState()
    .blocks.find((candidate) => candidate.id === id);
  return block as Placement<MixedValueData> | undefined;
}

function mixedPlacement(
  value: number | string,
  slotId?: string,
): Placement<MixedValueData> {
  return {
    id: "mixed",
    trackId: DEFAULT_TRACKS[0].id,
    start: toInteger(0),
    length: toInteger(1),
    cooperativeSkip: false,
    kind: "mixed-value",
    data: { value },
    ...(slotId === undefined ? {} : { slotBindings: { value: slotId } }),
  };
}

function mixedInput() {
  return valueInput(mixedValueField());
}

describe("per-instance definition fields", () => {
  it("derives additional fields and effective slot properties from the instance data", () => {
    const first = dynamicData(["x", "y"], { x: 1, y: 2 });
    const second = dynamicData(["x", "z"], { x: 3, z: 4 });

    expect(blockDefinition("dynamic-arguments")).toBe(
      dynamicDefinition as unknown as BlockDefinition,
    );
    expect(effectiveFields(dynamicDefinition, first).map((field) => field.key)).toEqual([
      "result",
      "x",
      "y",
    ]);
    expect(effectiveFields(dynamicDefinition, second).map((field) => field.key)).toEqual([
      "result",
      "x",
      "z",
    ]);
    expect(effectiveSlotProperties(dynamicDefinition, first)).toEqual([
      { key: "result", label: "Result", direction: "output", type: "number" },
      { key: "x", label: "X", direction: "input", type: "number" },
      { key: "y", label: "Y", direction: "input", type: "number" },
    ]);
    expect(effectiveSlotProperties(dynamicDefinition, second)).toEqual([
      { key: "result", label: "Result", direction: "output", type: "number" },
      { key: "x", label: "X", direction: "input", type: "number" },
      { key: "z", label: "Z", direction: "input", type: "number" },
    ]);
    expect(dynamicDefinition.slotProperties).toEqual([
      { key: "result", label: "Result", direction: "output", type: "number" },
    ]);
  });

  it("groups each instance's fields into panel sections", () => {
    const first = panelSections(
      dynamicDefinition,
      dynamicData(["x", "y"]),
    );
    expect(first.map((section) => section.section)).toEqual([
      "input",
      "block",
      "output",
    ]);
    expect(first[0].fields.map((field) => field.key)).toEqual(["x", "y"]);
    expect(first[1].fields).toEqual([]);
    expect(first[2].fields.map((field) => field.key)).toEqual(["result"]);

    const second = panelSections(
      dynamicDefinition,
      dynamicData(["x", "z"]),
    );
    expect(second[0].fields.map((field) => field.key)).toEqual(["x", "z"]);

    const staticOnly = panelSections(dynamicDefinition);
    expect(staticOnly.flatMap((section) => section.fields).map((field) => field.key)).toEqual([
      "result",
    ]);
  });
});

describe("per-instance slot binding validation", () => {
  it("binds only the arguments the specific instance exposes", () => {
    const firstId = createDynamic(DEFAULT_TRACKS[0].id, 0);
    const secondId = createDynamic(DEFAULT_TRACKS[1].id, 0);
    commitArgs(firstId, ["x"]);

    const xSlot = addSlot(null);
    const ySlot = addSlot(null);

    useExperimentStore.getState().setSlotBinding(firstId, "x", xSlot);
    useExperimentStore.getState().setSlotBinding(firstId, "y", ySlot);
    useExperimentStore.getState().setSlotBinding(secondId, "y", ySlot);

    expect(blockById(firstId)?.slotBindings).toEqual({ x: xSlot });
    expect(blockById(secondId)?.slotBindings).toEqual({ y: ySlot });
  });
});

describe("editing per-instance data and bindings", () => {
  it("removes bindings for properties an edit removes and does not restore them", () => {
    const id = createDynamic();
    const xSlot = addSlot(null);
    const ySlot = addSlot(null);
    const outSlot = addSlot(null);
    useExperimentStore.getState().setSlotBinding(id, "x", xSlot);
    useExperimentStore.getState().setSlotBinding(id, "y", ySlot);
    useExperimentStore.getState().setSlotBinding(id, "result", outSlot);

    expect(blockById(id)?.slotBindings).toEqual({
      x: xSlot,
      y: ySlot,
      result: outSlot,
    });

    commitArgs(id, ["x"]);

    expect(blockById(id)?.slotBindings).toEqual({
      x: xSlot,
      result: outSlot,
    });

    commitArgs(id, ["x", "y"]);

    expect(blockById(id)?.slotBindings).toEqual({
      x: xSlot,
      result: outSlot,
    });
  });

  it("keeps a still-declared binding even when its slot was removed", () => {
    const id = createDynamic();
    const xSlot = addSlot(null);
    useExperimentStore.getState().setSlotBinding(id, "x", xSlot);
    useExperimentStore.getState().removeSlot(xSlot);

    useExperimentStore.getState().editBlockData(id, (data) => ({
      ...(data as DynamicData),
      result: 5,
    }));

    expect(blockById(id)?.slotBindings).toEqual({ x: xSlot });
  });

  it("retains bindings exposed by the target instance after a kind change", () => {
    const id = createDynamic();
    const xSlot = addSlot(null);
    const ySlot = addSlot(null);
    const outSlot = addSlot(null);
    useExperimentStore.getState().setSlotBinding(id, "x", xSlot);
    useExperimentStore.getState().setSlotBinding(id, "y", ySlot);
    useExperimentStore.getState().setSlotBinding(id, "result", outSlot);

    useExperimentStore.getState().setBlockKind(id, "dynamic-target");

    const block = blockById(id)!;
    expect(block.kind).toBe("dynamic-target");
    expect(block.data.args).toEqual(["x", "z"]);
    expect(block.slotBindings).toEqual({ x: xSlot, result: outSlot });
  });
});

describe("per-instance wire layout", () => {
  const tracks: readonly Track[] = [
    { id: DEFAULT_TRACKS[0].id, label: "First", color: "#2563eb" },
  ];
  const slots: readonly Slot[] = [
    {
      id: "wire-slot",
      trackId: null,
      type: "number",
      initializations: [{ boundary: 0, path: [], value: 1 }],
    },
  ];
  const rows = timelineRows(tracks, slots);
  const layout: SlotWireLayout = {
    layout: buildTimelineLayout(16, () => [[]], 110, 20),
    blockInset: 10,
    trackHeight: 48,
    slotHeight: 24,
    loops: [],
  };

  it("draws input wires only for arguments the instance exposes", () => {
    const block = dynamicPlacement("dynamic", dynamicData(["x", "y"]), {
      x: "wire-slot",
      y: "wire-slot",
      z: "wire-slot",
      result: "wire-slot",
    });

    expect(slotWires(rows, [block], layout).map((wire) => wire.key)).toEqual([
      "dynamic:x",
      "dynamic:y",
    ]);
    expect(outputWires(rows, [block], layout).map((wire) => wire.key)).toEqual([
      "dynamic:result",
    ]);
  });

  it("drops a stale binding when the argument is absent from the instance", () => {
    const block = dynamicPlacement("dynamic", dynamicData(["x"]), {
      x: "wire-slot",
      y: "wire-slot",
    });

    expect(slotWires(rows, [block], layout).map((wire) => wire.key)).toEqual([
      "dynamic:x",
    ]);
  });
});

describe("per-instance execution slot extraction", () => {
  it("reads only the instance's current input arguments and writes its output", () => {
    const block = dynamicPlacement("dynamic", dynamicData(["x", "y"]), {
      x: "x-slot",
      y: "y-slot",
      z: "z-slot",
      result: "result-slot",
    });

    expect(slotReads([block])).toEqual([
      { slotId: "x-slot", trackId: DEFAULT_TRACKS[0].id, time: 0 },
      { slotId: "y-slot", trackId: DEFAULT_TRACKS[0].id, time: 0 },
    ]);
    expect(slotWrites([block])).toEqual([
      {
        slotId: "result-slot",
        trackId: DEFAULT_TRACKS[0].id,
        time: 1,
      },
    ]);

    const reduced = dynamicPlacement("dynamic", dynamicData(["x"]), {
      x: "x-slot",
      y: "y-slot",
      result: "result-slot",
    });

    expect(slotReads([reduced])).toEqual([
      { slotId: "x-slot", trackId: DEFAULT_TRACKS[0].id, time: 0 },
    ]);
  });
});

describe("mixed value input fields", () => {
  it("derives mixed input acceptance for value fields", () => {
    expect(deriveSlotProperties([mixedValueField()])).toEqual([
      {
        key: "value",
        label: "Value",
        direction: "input",
        type: "number|string",
      },
    ]);
  });

  it("binds a mixed input to a local numeric slot", () => {
    const id = createMixed();
    const numeric = addSlot(DEFAULT_TRACKS[0].id, "number");

    useExperimentStore.getState().setSlotBinding(id, "value", numeric);

    expect(mixedById(id)?.slotBindings).toEqual({ value: numeric });
  });

  it("binds a mixed input to a local string slot", () => {
    const id = createMixed();
    const text = addSlot(DEFAULT_TRACKS[0].id, "string");

    useExperimentStore.getState().setSlotBinding(id, "value", text);

    expect(mixedById(id)?.slotBindings).toEqual({ value: text });
  });

  it("binds a mixed input to shared numeric and string slots", () => {
    const id = createMixed();
    const sharedNumber = addSlot(null, "number");
    const sharedText = addSlot(null, "string");
    const store = useExperimentStore.getState();

    store.setSlotBinding(id, "value", sharedNumber);
    expect(mixedById(id)?.slotBindings).toEqual({ value: sharedNumber });

    store.setSlotBinding(id, "value", sharedText);
    expect(mixedById(id)?.slotBindings).toEqual({ value: sharedText });
  });

  it("rejects foreign-track and missing slots for a mixed input", () => {
    const id = createMixed();
    const local = addSlot(DEFAULT_TRACKS[0].id, "number");
    const foreign = addSlot(DEFAULT_TRACKS[1].id, "string");
    const store = useExperimentStore.getState();

    store.setSlotBinding(id, "value", local);
    store.setSlotBinding(id, "value", foreign);
    expect(mixedById(id)?.slotBindings).toEqual({ value: local });

    store.setSlotBinding(id, "value", "slot-missing");
    expect(mixedById(id)?.slotBindings).toEqual({ value: local });
  });

  it("retains concrete numeric input restrictions", () => {
    const id = createDynamic();
    const text = addSlot(null, "string");
    const numeric = addSlot(null, "number");
    const store = useExperimentStore.getState();

    store.setSlotBinding(id, "x", text);
    expect(blockById(id)?.slotBindings).toBeUndefined();

    store.setSlotBinding(id, "x", numeric);
    expect(blockById(id)?.slotBindings).toEqual({ x: numeric });
  });

  it("retains a numeric binding through conversion to a mixed input", () => {
    const id = createMixed("mixed-value-source");
    const numeric = addSlot(null, "number");
    const store = useExperimentStore.getState();

    store.setSlotBinding(id, "value", numeric);
    store.setBlockKind(id, "mixed-value-target");

    expect(blockById(id)?.kind).toBe("mixed-value-target");
    expect(mixedById(id)?.slotBindings).toEqual({ value: numeric });
  });

  it("retains a string binding through conversion to a mixed input", () => {
    const id = createMixed("mixed-value-source");
    const text = addSlot(null, "string");
    const store = useExperimentStore.getState();

    store.setSlotBinding(id, "value", text);
    store.setBlockKind(id, "mixed-value-target");

    expect(mixedById(id)?.slotBindings).toEqual({ value: text });
  });
});

describe("valueInput resolution", () => {
  it("resolves numeric, fake-numeric and empty literals without reading a slot", () => {
    const input = mixedInput();
    const readSlot = vi.fn(() => 99);

    expect(input.resolve(mixedPlacement(123), readSlot)).toBe(123);
    expect(input.resolve(mixedPlacement("123"), readSlot)).toBe("123");
    expect(input.resolve(mixedPlacement(""), readSlot)).toBe("");
    expect(readSlot).not.toHaveBeenCalled();
  });

  it("resolves numeric and string slot values unchanged", () => {
    const input = mixedInput();
    const readSlot = vi.fn((slotId: string) =>
      slotId === "numeric" ? 7 : "slot text",
    );

    expect(input.resolve(mixedPlacement("", "numeric"), readSlot)).toBe(7);
    expect(input.resolve(mixedPlacement("", "text"), readSlot)).toBe(
      "slot text",
    );
    expect(readSlot.mock.calls).toEqual([["numeric"], ["text"]]);
  });
});
