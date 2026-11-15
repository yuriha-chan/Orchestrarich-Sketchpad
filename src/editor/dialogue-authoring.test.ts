import { beforeEach, describe, expect, it } from "vitest";

import {
  effectiveSlotProperties,
  type BlockDefinition,
  type TextPanelField,
  type TimelineGestureContext,
  type TimelineGesture,
  type TimelineGestureTarget,
  type ValuePanelField,
} from "../blocks/block-definition";
import { blockDefinition } from "../blocks/builtin-blocks";
import {
  DEFAULT_TRACKS,
  toInteger,
  type Placement,
} from "./model";
import { useExperimentStore } from "./store";

interface DialogueAuthoringData {
  message: string;
  arguments: Record<string, number | string>;
  phaseLengths: number[];
}

interface PhaseSpan {
  readonly index: number;
  readonly offset: number;
  readonly length: number;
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

beforeEach(resetStore);

function dialogueDefinition(): BlockDefinition<DialogueAuthoringData> {
  return blockDefinition("dialogue") as BlockDefinition<DialogueAuthoringData>;
}

function createDialogueAt(
  start: number,
  length: number,
  trackId: string = DEFAULT_TRACKS[0].id,
): string {
  useExperimentStore
    .getState()
    .create(trackId, "dialogue", toInteger(start), toInteger(length));
  const blocks = useExperimentStore.getState().blocks;
  return blocks[blocks.length - 1].id;
}

function createPlacementAt(
  trackId: string,
  kind: string,
  start: number,
  length: number,
): string {
  useExperimentStore
    .getState()
    .create(trackId, kind, toInteger(start), toInteger(length));
  const blocks = useExperimentStore.getState().blocks;
  return blocks[blocks.length - 1].id;
}

function requiredBlock(id: string): Placement {
  const block = useExperimentStore
    .getState()
    .blocks.find((candidate) => candidate.id === id);
  if (block === undefined) {
    throw new Error(`Block ${id} not found`);
  }
  return block;
}

function dataOf(id: string): DialogueAuthoringData {
  return requiredBlock(id).data as DialogueAuthoringData;
}

function messageText(): TextPanelField<DialogueAuthoringData> {
  const field = dialogueDefinition().fields.find(
    (candidate) => candidate.key === "message",
  );
  if (field === undefined || field.kind !== "text") {
    throw new Error("dialogue message is not a text field");
  }
  return field as TextPanelField<DialogueAuthoringData>;
}

function commitMessage(id: string, source: string): void {
  const field = dialogueDefinition().fields.find(
    (candidate) => candidate.key === "message",
  );
  if (field === undefined || !("commit" in field)) {
    throw new Error("dialogue message has no commit");
  }
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      (field as TextPanelField<DialogueAuthoringData>).commit(
        data as DialogueAuthoringData,
        source,
      ),
    );
}

function argumentFields(id: string): readonly ValuePanelField<DialogueAuthoringData>[] {
  const fields = dialogueDefinition().dynamicFields?.(dataOf(id)) ?? [];
  return fields.filter(
    (field): field is ValuePanelField<DialogueAuthoringData> =>
      field.kind === "value" && field.key.startsWith("arg:"),
  );
}

function argumentField(
  id: string,
  name: string,
): ValuePanelField<DialogueAuthoringData> {
  const field = argumentFields(id).find(
    (candidate) => candidate.key === `arg:${name}`,
  );
  if (field === undefined) {
    throw new Error(`dialogue argument "${name}" is not declared`);
  }
  return field;
}

function commitArgument(
  id: string,
  name: string,
  value: number | string,
): void {
  const field = argumentField(id, name);
  useExperimentStore
    .getState()
    .editBlockData(id, (data) =>
      field.commit(data as DialogueAuthoringData, value),
    );
}

function phasesOf(id: string): readonly PhaseSpan[] {
  const definition = dialogueDefinition();
  if (definition.phases === undefined) {
    throw new Error("dialogue definition does not expose phases");
  }
  const block = requiredBlock(id);
  return definition.phases(dataOf(id), block.length);
}

function gesture(
  id: string,
  target: TimelineGestureTarget,
  context?: TimelineGestureContext,
): TimelineGesture<unknown> {
  const definition = dialogueDefinition();
  if (definition.timelineGesture === undefined) {
    throw new Error("dialogue definition does not expose a timeline gesture");
  }
  const block = requiredBlock(id);
  return definition.timelineGesture(
    block as Placement<DialogueAuthoringData>,
    target,
    useExperimentStore.getState().gridColumns,
    context,
  ) as TimelineGesture<unknown>;
}

function applyGesture(
  id: string,
  target: TimelineGestureTarget,
  delta: number,
  context?: TimelineGestureContext,
): boolean {
  const block = requiredBlock(id);
  const edit = gesture(id, target, context)(delta, {
    start: block.start,
    length: block.length,
  });
  return useExperimentStore
    .getState()
    .setSpan(id, toInteger(edit.start), toInteger(edit.length), edit.update);
}

function addSlot(
  trackId: string | null,
  type: "number" | "string" = "number",
): string {
  useExperimentStore.getState().addSlot(trackId, type);
  const slots = useExperimentStore.getState().slots;
  return slots[slots.length - 1].id;
}

function addLoopSpan(start: number, end: number): string {
  useExperimentStore.getState().addLoopAtCell(toInteger(start));
  const loop = useExperimentStore.getState().loops[0];
  if (loop === undefined) {
    throw new Error("loop was not created");
  }
  if (loop.end !== end) {
    useExperimentStore
      .getState()
      .setLoopBoundary(loop.id, "end", toInteger(end));
  }
  return loop.id;
}

function timelineSnapshot() {
  const state = useExperimentStore.getState();
  return structuredClone({
    blocks: state.blocks,
    tracks: state.tracks,
    slots: state.slots,
    loops: state.loops,
    bpm: state.bpm,
    selectedId: state.selectedId,
  });
}

function phaseLengths(phases: readonly PhaseSpan[]): number[] {
  return phases.map((phase) => phase.length);
}

describe("dialogue message authoring", () => {
  it("exposes a non-slottable text message and no declared message input", () => {
    const id = createDialogueAt(0, 6);
    const field = messageText();

    expect(field).toMatchObject({ key: "message", kind: "text" });
    expect((field as { slot?: unknown }).slot).toBeUndefined();
    expect(
      effectiveSlotProperties(dialogueDefinition(), dataOf(id)).map(
        (property) => property.key,
      ),
    ).not.toContain("message");

    const stringSlot = addSlot(null, "string");
    useExperimentStore.getState().setSlotBinding(id, "message", stringSlot);
    expect(requiredBlock(id).slotBindings?.message).toBeUndefined();
  });

  it("declares mixed argument fields and commits their typed values and bindings", () => {
    const id = createDialogueAt(0, 6);
    commitMessage(id, "Hello <% who %>, you have <% count %>");

    expect(argumentFields(id).map((field) => field.key)).toEqual([
      "arg:who",
      "arg:count",
    ]);
    for (const field of argumentFields(id)) {
      expect(field).toMatchObject({
        kind: "value",
        section: "input",
        slot: true,
      });
    }
    expect(
      effectiveSlotProperties(dialogueDefinition(), dataOf(id)).filter(
        (property) => property.key.startsWith("arg:"),
      ),
    ).toEqual([
      {
        key: "arg:who",
        label: "who",
        direction: "input",
        type: "number|string",
      },
      {
        key: "arg:count",
        label: "count",
        direction: "input",
        type: "number|string",
      },
    ]);

    commitArgument(id, "who", "Ada");
    commitArgument(id, "count", 3);
    expect(dataOf(id).arguments).toEqual({
      "arg:who": "Ada",
      "arg:count": 3,
    });

    const numericSlot = addSlot(null, "number");
    const stringSlot = addSlot(null, "string");
    useExperimentStore.getState().setSlotBinding(id, "arg:who", numericSlot);
    useExperimentStore.getState().setSlotBinding(id, "arg:count", stringSlot);
    expect(requiredBlock(id).slotBindings).toEqual({
      "arg:who": numericSlot,
      "arg:count": stringSlot,
    });
  });

  it("preserves remaining arguments and bindings, prunes absent ones and defaults reintroduced values to empty text", () => {
    const id = createDialogueAt(0, 6);
    commitMessage(id, "Hello <% who %> and <% count %>");
    commitArgument(id, "who", "Ada");
    commitArgument(id, "count", 4);
    const slot = addSlot(null, "string");
    useExperimentStore.getState().setSlotBinding(id, "arg:who", slot);

    commitMessage(id, "Hello <% who %>");
    expect(dataOf(id).arguments).toEqual({ "arg:who": "Ada" });
    expect(requiredBlock(id).slotBindings).toEqual({ "arg:who": slot });
    expect(argumentFields(id).map((field) => field.key)).toEqual(["arg:who"]);

    commitMessage(id, "Hello <% who %> and <% count %>");
    expect(dataOf(id).arguments).toEqual({
      "arg:who": "Ada",
      "arg:count": "",
    });
    expect(requiredBlock(id).slotBindings).toEqual({ "arg:who": slot });
  });
});

describe("dialogue phase allocation", () => {
  it("initializes equal phases for a new marker sequence with earliest remainders", () => {
    const id = createDialogueAt(0, 8);
    commitMessage(id, "one [first] two [second] three");

    expect(dataOf(id).phaseLengths).toHaveLength(3);
    expect(dataOf(id).phaseLengths).toEqual([3, 3, 2]);
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 3 },
      { index: 2, offset: 6, length: 2 },
    ]);
  });

  it("splits evenly with the remainder before later phases", () => {
    const id = createDialogueAt(0, 5);
    commitMessage(id, "before [mark] after");

    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 2 },
    ]);
  });

  it("uses a single phase when no markers are authored", () => {
    const id = createDialogueAt(0, 4);
    commitMessage(id, "plain dialogue");

    expect(phasesOf(id)).toEqual([{ index: 0, offset: 0, length: 4 }]);
  });

  it("preserves manual timing for the same marker sequence and reinitializes a different sequence", () => {
    const id = createDialogueAt(0, 6);
    commitMessage(id, "one [first] two [second] three");
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 2 },
      { index: 1, offset: 2, length: 2 },
      { index: 2, offset: 4, length: 2 },
    ]);

    expect(applyGesture(id, { kind: "boundary", index: 0 }, 2)).toBe(true);
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 1 },
      { index: 2, offset: 4, length: 2 },
    ]);

    commitMessage(id, "alpha [first] beta [second] gamma");
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 1 },
      { index: 2, offset: 4, length: 2 },
    ]);

    commitMessage(id, "alpha [first] beta [replacement] gamma");
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 2 },
      { index: 1, offset: 2, length: 2 },
      { index: 2, offset: 4, length: 2 },
    ]);
  });

  it("fits positive phase lengths proportionally on resize and preserves same-length boundaries", () => {
    const id = createDialogueAt(0, 7);
    commitMessage(id, "one [first] two [second] three");
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 2 },
      { index: 2, offset: 5, length: 2 },
    ]);

    expect(
      useExperimentStore.getState().resize(id, toInteger(10)),
    ).toBe(true);
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 4 },
      { index: 1, offset: 4, length: 3 },
      { index: 2, offset: 7, length: 3 },
    ]);

    expect(applyGesture(id, { kind: "boundary", index: 0 }, 2)).toBe(true);
    const manual = phasesOf(id);
    expect(phaseLengths(manual).every((length) => length >= 1)).toBe(true);
    expect(phaseLengths(manual).reduce((sum, length) => sum + length, 0)).toBe(
      10,
    );

    expect(
      useExperimentStore.getState().resize(id, toInteger(10)),
    ).toBe(true);
    expect(phasesOf(id)).toEqual(manual);
  });
});

describe("dialogue minimum length", () => {
  it("rejects resize and setSpan below one cell per phase without changing state", () => {
    const id = createDialogueAt(0, 7);
    commitMessage(id, "one [first] two [second] three");
    const before = timelineSnapshot();

    expect(
      useExperimentStore.getState().resize(id, toInteger(2)),
    ).toBe(false);
    expect(timelineSnapshot()).toEqual(before);

    expect(
      useExperimentStore.getState().setSpan(id, toInteger(1), toInteger(2)),
    ).toBe(false);
    expect(timelineSnapshot()).toEqual(before);
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 2 },
      { index: 2, offset: 5, length: 2 },
    ]);
  });

  it("keeps every phase positive when shrinking a heavily uneven layout to its minimum", () => {
    const id = createDialogueAt(0, 10);
    commitMessage(id, "one [a] two [b] three");
    expect(applyGesture(id, { kind: "boundary", index: 1 }, 20)).toBe(true);
    expect(applyGesture(id, { kind: "boundary", index: 0 }, 20)).toBe(true);
    expect(dataOf(id).phaseLengths).toEqual([8, 1, 1]);
    expect(useExperimentStore.getState().resize(id, toInteger(3))).toBe(true);
    expect(dataOf(id).phaseLengths).toEqual([1, 1, 1]);
  });
});

describe("dialogue phase gestures", () => {
  it("drags a boundary relative to its original offset and clamps to adjacent phases", () => {
    const normal = createDialogueAt(0, 7);
    commitMessage(normal, "one [first] two [second] three");
    expect(
      applyGesture(normal, { kind: "boundary", index: 0 }, 2),
    ).toBe(true);
    expect(phasesOf(normal)).toEqual([
      { index: 0, offset: 0, length: 4 },
      { index: 1, offset: 4, length: 1 },
      { index: 2, offset: 5, length: 2 },
    ]);

    const lower = createDialogueAt(8, 7);
    commitMessage(lower, "one [first] two [second] three");
    expect(
      applyGesture(lower, { kind: "boundary", index: 0 }, -20),
    ).toBe(true);
    expect(phasesOf(lower)).toEqual([
      { index: 0, offset: 0, length: 1 },
      { index: 1, offset: 1, length: 4 },
      { index: 2, offset: 5, length: 2 },
    ]);

    const upper = createDialogueAt(16, 7);
    commitMessage(upper, "one [first] two [second] three");
    expect(
      applyGesture(upper, { kind: "boundary", index: 1 }, 20),
    ).toBe(true);
    expect(phasesOf(upper)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 3 },
      { index: 2, offset: 6, length: 1 },
    ]);
  });

  it("has no right-edge resize behavior", () => {
    const id = createDialogueAt(0, 6);
    commitMessage(id, "one [first] two [second] three");
    const before = timelineSnapshot();

    expect(applyGesture(id, { kind: "edge", edge: "end" }, 2)).toBe(true);
    expect(timelineSnapshot()).toEqual(before);
  });

  it("rejects a boundary drag into a contained loop without changes", () => {
    const id = createDialogueAt(0, 10);
    commitMessage(id, "one [first] two [second] three");
    addLoopSpan(1, 3);
    const before = timelineSnapshot();

    expect(
      applyGesture(id, { kind: "boundary", index: 0 }, -2),
    ).toBe(false);
    expect(timelineSnapshot()).toEqual(before);
  });
});

describe("dialogue data edits and ripple", () => {
  it("expands a too-short dialogue at its previous end and commits data, fitted phases and pruning atomically", () => {
    const id = createDialogueAt(0, 2);
    commitMessage(id, "Hello <% who %>");
    const whoSlot = addSlot(null, "string");
    useExperimentStore.getState().editBlockData(id, (data) => ({
      ...(data as DialogueAuthoringData),
      arguments: { "arg:who": "Ada" },
    }));
    useExperimentStore.setState({
      blocks: useExperimentStore.getState().blocks.map((block) =>
        block.id === id ? { ...block, slotBindings: { "arg:who": whoSlot } } : block,
      ),
    });

    const following = createPlacementAt(DEFAULT_TRACKS[0].id, "addition", 2, 1);
    const crossing = createPlacementAt(DEFAULT_TRACKS[1].id, "addition", 1, 3);
    const peer = createPlacementAt(DEFAULT_TRACKS[2].id, "addition", 0, 2);
    const loopId = addLoopSpan(0, 6);
    const initialized = addSlot(null, "number");
    useExperimentStore
      .getState()
      .initializeSlot(initialized, 2, [loopId], 5);

    commitMessage(id, "one [first] two [second] three");

    expect(requiredBlock(id)).toMatchObject({ start: 0, length: 3 });
    expect(requiredBlock(following)).toMatchObject({ start: 3, length: 1 });
    expect(requiredBlock(crossing)).toMatchObject({ start: 1, length: 4 });
    expect(requiredBlock(peer)).toMatchObject({ start: 0, length: 2 });
    expect(useExperimentStore.getState().loops[0]).toMatchObject({
      id: loopId,
      start: 0,
      end: 7,
    });
    expect(
      useExperimentStore
        .getState()
        .slots.find((slot) => slot.id === initialized)?.initializations,
    ).toEqual([{ boundary: 3, path: [loopId], value: 5 }]);
    expect(dataOf(id).message).toBe("one [first] two [second] three");
    expect(dataOf(id).arguments).toEqual({});
    expect(requiredBlock(id).slotBindings).toBeUndefined();
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 1 },
      { index: 1, offset: 1, length: 1 },
      { index: 2, offset: 2, length: 1 },
    ]);
  });

  it("rejects a marker edit that places a boundary inside a contained loop with complete state unchanged", () => {
    const id = createDialogueAt(0, 6);
    const following = createPlacementAt(DEFAULT_TRACKS[0].id, "addition", 6, 1);
    addLoopSpan(1, 5);
    const before = timelineSnapshot();

    commitMessage(id, "one [mark] two");

    expect(timelineSnapshot()).toEqual(before);
    expect(requiredBlock(following)).toMatchObject({ start: 6, length: 1 });
    expect(phasesOf(id)).toEqual([{ index: 0, offset: 0, length: 6 }]);
  });

  it("rolls back ripple and argument pruning when expanded phases violate loop placement", () => {
    const id = createDialogueAt(0, 2);
    commitMessage(id, "<% who %>");
    const slot = addSlot(null, "string");
    useExperimentStore.getState().setSlotBinding(id, "arg:who", slot);
    createPlacementAt(DEFAULT_TRACKS[0].id, "addition", 2, 1);
    addLoopSpan(0, 2);
    const before = timelineSnapshot();

    commitMessage(id, "one [a] two [b] three");

    expect(timelineSnapshot()).toEqual(before);
  });

  it("maps internal dialogue phase endpoints through external ripple insertion", () => {
    const boundary = createDialogueAt(0, 6);
    commitMessage(boundary, "one [first] two [second] three");
    useExperimentStore.getState().editBlockData(boundary, (data) => ({
      ...(data as DialogueAuthoringData),
      phaseLengths: [3, 1, 2],
    }));

    expect(
      useExperimentStore
        .getState()
        .rippleInsert(toInteger(4), toInteger(1)),
    ).toBe(true);
    expect(dataOf(boundary).phaseLengths).toEqual([3, 2, 2]);
    expect(phasesOf(boundary)).toEqual([
      { index: 0, offset: 0, length: 3 },
      { index: 1, offset: 3, length: 2 },
      { index: 2, offset: 5, length: 2 },
    ]);

    const finalEnd = createDialogueAt(20, 6);
    commitMessage(finalEnd, "one [first] two [second] three");
    expect(
      useExperimentStore
        .getState()
        .rippleInsert(toInteger(26), toInteger(2)),
    ).toBe(true);
    expect(requiredBlock(finalEnd)).toMatchObject({ start: 20, length: 6 });
    expect(dataOf(finalEnd).phaseLengths).toEqual([2, 2, 2]);
    expect(phasesOf(finalEnd)).toEqual([
      { index: 0, offset: 0, length: 2 },
      { index: 1, offset: 2, length: 2 },
      { index: 2, offset: 4, length: 2 },
    ]);
  });
});

describe("dialogue invalid templates", () => {
  it("retains text, recognized arguments and the last valid phase layout until corrected", () => {
    const id = createDialogueAt(0, 6);
    commitMessage(id, "A <% who %> [mark] B");
    useExperimentStore.getState().editBlockData(id, (data) => ({
      ...(data as DialogueAuthoringData),
      arguments: { "arg:who": "Ada" },
      phaseLengths: [4, 2],
    }));

    const invalid = "A <% who %> <% other %> [mark] [new] {red";
    commitMessage(id, invalid);

    const invalidData = dataOf(id);
    expect(invalidData.message).toBe(invalid);
    expect(invalidData.arguments).toEqual({
      "arg:who": "Ada",
      "arg:other": "",
    });
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 4 },
      { index: 1, offset: 4, length: 2 },
    ]);
    expect(messageText().error?.(invalidData)).toBeTruthy();
    expect(dialogueDefinition().validate?.(invalidData)).toBeTruthy();

    commitMessage(id, "A <% who %> [mark] C");
    const corrected = dataOf(id);
    expect(corrected.arguments).toEqual({ "arg:who": "Ada" });
    expect(phasesOf(id)).toEqual([
      { index: 0, offset: 0, length: 4 },
      { index: 1, offset: 4, length: 2 },
    ]);
    expect(messageText().error?.(corrected)).toBeNull();
    expect(dialogueDefinition().validate?.(corrected) ?? null).toBeNull();
  });
});
