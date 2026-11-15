import { castDraft, current, produce, type Draft } from "immer";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type {
  Integer,
  Placement,
  Track,
  TrackColor,
} from "./model";
import {
  canPlace,
  DEFAULT_BPM,
  DEFAULT_GRID_COLUMNS,
  DEFAULT_GRID_ROWS,
  DEFAULT_TRACKS,
  MAX_GRID_SIZE,
  nextFreeStart,
  MIN_GRID_SIZE,
  TRACK_COLORS,
  toInteger,
} from "./model";
import {
  allLoops,
  blocksRespectLoops,
  boundaryGapPaths,
  insertLoop,
  removeLoopNode,
  setLoopSpan,
  wrappableSpan,
  type LoopNode,
} from "./loops";
import type { WorkspaceId } from "./workspaces";
import { blockDefinition } from "../blocks/builtin-blocks";
import { effectiveSlotProperties, type BlockDefinition } from "../blocks/block-definition";
import { compilePlacement, phaseOffsets } from "./execution-definition";
import {
  acceptsSlotType,
  initializationPathKey,
  type Slot,
  type SlotType,
} from "../core/slots/numeric-slots";

interface ExperimentState {
  blocks: Placement[];
  tracks: Track[];
  slots: Slot[];
  bpm: number;
  loops: LoopNode[];
  gridColumns: number;
  gridRows: number;
  stageSpan: number;
  selectedKind: string;
  selectedId: string | null;
  workspace: WorkspaceId;
  addTrack: () => void;
  addTrackAfter: (trackId: string) => void;
  renameTrack: (id: string, label: string) => void;
  duplicateTrack: (id: string) => void;
  removeTrack: (id: string) => void;
  setTrackColor: (id: string, color: TrackColor) => void;
  create: (trackId: string, kind: string, start: Integer, length: Integer) => void;
  move: (id: string, trackId: string, start: Integer) => void;
  resize: (id: string, length: Integer) => boolean;
  rippleInsert: (position: Integer, amount: Integer) => boolean;
  setSpan: (
    id: string,
    start: Integer,
    length: Integer,
    update?: (data: unknown) => unknown,
  ) => boolean;
  duplicateBlock: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  select: (id: string | null) => void;
  setKind: (kind: string) => void;
  setBlockKind: (id: string, kind: string) => void;
  setCooperativeSkip: (id: string, value: boolean) => void;
  editBlockData: (id: string, update: (data: unknown) => unknown) => void;
  addSlot: (trackId: string | null, type?: SlotType) => void;
  renameSlot: (id: string, name: string) => void;
  removeSlot: (id: string) => void;
  clearSlotInitialization: (
    id: string,
    boundary: number,
    path: readonly string[],
  ) => void;
  initializeSlot: (
    id: string,
    boundary: number,
    path: readonly string[],
    value: number | string,
  ) => void;
  setSlotBinding: (
    id: string,
    key: string,
    slotId: string | null,
  ) => void;
  setBpm: (value: number) => void;
  addLoopForBlock: (id: string) => void;
  addLoopAtCell: (time: number) => void;
  removeLoop: (id: string) => void;
  setLoopBoundary: (
    id: string,
    edge: "start" | "end",
    value: number,
  ) => void;
  setGridColumns: (value: number) => void;
  setGridRows: (value: number) => void;
  setStageSpan: (value: number) => void;
  setWorkspace: (id: WorkspaceId) => void;
}

interface SpanState {
  blocks: Placement[];
  tracks: Track[];
  loops: readonly LoopNode[];
}

function editBlock(
  state: SpanState,
  id: string,
  edit: (block: Placement) => void,
): void {
  const block = state.blocks.find((candidate) => candidate.id === id);
  if (block !== undefined) {
    edit(block);
  }
}

function applySpan(
  state: SpanState,
  block: Placement,
  start: Integer,
  length: Integer,
  update?: (data: unknown) => unknown,
): boolean {
  const definition = blockDefinition(block.kind);
  if ((definition.minimumLength?.(block.data) ?? 0) > length) {
    return false;
  }
  if (
    !canPlace(
      state.tracks,
      state.blocks,
      { trackId: block.trackId, start, length },
      allLoops(state.loops),
      block.id,
    )
  ) {
    return false;
  }
  let data = definition.onLengthChange?.(block.data, length) ?? block.data;
  if (update !== undefined) data = update(data);
  if ((definition.minimumLength?.(data) ?? 0) > length) return false;
  if (!phasesRespectLoops({ ...block, start, length, data }, allLoops(state.loops))) return false;
  block.start = start;
  block.length = length;
  block.data = data;
  return true;
}

function phasesRespectLoops(block: Placement, loops: readonly LoopNode[]): boolean {
  const end = block.start + block.length;
  return phaseOffsets(compilePlacement(block).structure).every((offset) =>
    loops.every((loop) =>
      !(block.start <= loop.start && loop.end <= end &&
        loop.start < block.start + offset && block.start + offset < loop.end),
    ),
  );
}

function allPhasesRespectLoops(blocks: readonly Placement[], loops: readonly LoopNode[]): boolean {
  return blocks.every((block) => phasesRespectLoops(block, loops));
}

function clampGridSize(value: number): number {
  return Math.min(MAX_GRID_SIZE, Math.max(MIN_GRID_SIZE, Math.round(value)));
}

interface WritableSlotInitialization<T extends number | string> {
  boundary: number;
  path: readonly string[];
  value: T;
}

function writeSlotInitialization<T extends number | string>(
  initializations: WritableSlotInitialization<T>[],
  boundary: number,
  context: readonly string[],
  value: T,
  loops: readonly LoopNode[],
): void {
  const key = initializationPathKey(context);
  const existing = initializations.find(
    (initialization) =>
      initialization.boundary === boundary &&
      initializationPathKey(initialization.path) === key,
  );
  if (existing !== undefined) {
    existing.value = value;
    return;
  }
  initializations.push({ boundary, path: [...context], value });
  initializations.sort((left, right) => {
    if (left.boundary !== right.boundary) {
      return left.boundary - right.boundary;
    }
    const leftIndex = boundaryGapPaths(loops, left.boundary).findIndex(
      (candidate) =>
        initializationPathKey(candidate) === initializationPathKey(left.path),
    );
    const rightIndex = boundaryGapPaths(loops, right.boundary).findIndex(
      (candidate) =>
        initializationPathKey(candidate) === initializationPathKey(right.path),
    );
    return leftIndex - rightIndex;
  });
}

function cloneSlot(slot: Slot, id: string, trackId: string) {
  if (slot.type === "string") {
    return {
      ...slot,
      id,
      trackId,
      initializations: slot.initializations.map((entry) => ({
        ...entry,
        path: [...entry.path],
      })),
    };
  }
  return {
    ...slot,
    id,
    trackId,
    initializations: slot.initializations.map((entry) => ({
      ...entry,
      path: [...entry.path],
    })),
  };
}

type RippleState = Draft<Pick<ExperimentState, "blocks" | "loops" | "slots">>;
type CandidateState = Pick<ExperimentState, "blocks" | "loops" | "slots">;

function commitBlockData(block: Placement, data: unknown, definition: BlockDefinition): void {
  const previous = effectiveSlotProperties(definition, block.data);
  const keys = new Set(effectiveSlotProperties(definition, data).map((property) => property.key));
  block.data = data;
  if (block.slotBindings !== undefined) {
    for (const property of previous) {
      if (!keys.has(property.key)) delete block.slotBindings[property.key];
    }
    if (Object.keys(block.slotBindings).length === 0) delete block.slotBindings;
  }
}

function mapInserted(value: number, position: number, amount: number): number {
  return value >= position ? value + amount : value;
}

function rippleBlocks(
  blocks: Placement[],
  position: Integer,
  amount: Integer,
): void {
  for (const block of blocks) {
    const originalStart = block.start;
    const originalLength = block.length;
    const originalEnd = originalStart + originalLength;
    const start = toInteger(mapInserted(originalStart, position, amount));
    const end = toInteger(
      originalEnd > position ? originalEnd + amount : originalEnd,
    );
    const length = toInteger(end - start);
    if (length > originalLength) {
      const definition = blockDefinition(block.kind);
      const offset = toInteger(position - originalStart);
      block.data =
        definition.onSpaceInsert?.(block.data, offset, amount, originalLength) ??
        definition.onLengthChange?.(block.data, length) ??
        block.data;
    }
    block.start = start;
    block.length = length;
  }
}

function rippleLoops(
  loops: Draft<LoopNode>[],
  position: Integer,
  amount: Integer,
): void {
  for (const loop of loops) {
    loop.start = mapInserted(loop.start, position, amount);
    loop.end = mapInserted(loop.end, position, amount);
    rippleLoops(loop.children, position, amount);
  }
}

function rippleSlotInitializations(
  initializations: WritableSlotInitialization<number | string>[],
  position: Integer,
  amount: Integer,
): void {
  for (const initialization of initializations) {
    initialization.boundary = mapInserted(
      initialization.boundary,
      position,
      amount,
    );
  }
}

function rippleState(
  state: RippleState,
  position: Integer,
  amount: Integer,
): boolean {
  if (position < 0 || amount < 0) {
    return false;
  }
  if (amount === 0) {
    return true;
  }
  rippleBlocks(state.blocks, position, amount);
  rippleLoops(state.loops, position, amount);
  for (const slot of state.slots) {
    rippleSlotInitializations(slot.initializations, position, amount);
  }
  return true;
}

let nextId = 1;
let nextTrackId = 1;
let nextSlotId = 1;
let nextLoopId = 1;

export const useExperimentStore = create<ExperimentState>()(
  immer((set) => ({
    blocks: [],
    tracks: DEFAULT_TRACKS.map((track) => ({ ...track })),
    slots: [],
    bpm: DEFAULT_BPM,
    loops: [],
    gridColumns: DEFAULT_GRID_COLUMNS,
    gridRows: DEFAULT_GRID_ROWS,
    stageSpan: 0,
    selectedKind: "dialogue",
    selectedId: null,
    workspace: "staging",
    addTrack: () =>
      set((state) => {
        state.tracks.push({
          id: `track-${nextTrackId}`,
          label: `Track ${state.tracks.length + 1}`,
          color: TRACK_COLORS[state.tracks.length % TRACK_COLORS.length],
        });
        nextTrackId += 1;
      }),
    addTrackAfter: (trackId) =>
      set((state) => {
        const index = state.tracks.findIndex((track) => track.id === trackId);
        if (index === -1) {
          return;
        }
        state.tracks.splice(index + 1, 0, {
          id: `track-${nextTrackId}`,
          label: `Track ${state.tracks.length + 1}`,
          color: TRACK_COLORS[state.tracks.length % TRACK_COLORS.length],
        });
        nextTrackId += 1;
      }),
    renameTrack: (id, label) =>
      set((state) => {
        const track = state.tracks.find((candidate) => candidate.id === id);
        const trimmed = label.trim();
        if (track !== undefined && trimmed !== "") {
          track.label = trimmed;
        }
      }),
    duplicateTrack: (trackId) =>
      set((state) => {
        const index = state.tracks.findIndex((track) => track.id === trackId);
        if (index === -1) {
          return;
        }
        const source = state.tracks[index];
        const id = `track-${nextTrackId}`;
        const slotIds = new Map<string, string>();
        const sourceSlots = state.slots.filter(
          (slot) => slot.trackId === trackId,
        );
        const sourceBlocks = state.blocks.filter(
          (block) => block.trackId === trackId,
        );
        state.tracks.splice(index + 1, 0, {
          ...source,
          id,
          label: `${source.label} copy`,
        });
        for (const slot of sourceSlots) {
          const copyId = `slot-${nextSlotId}`;
          nextSlotId += 1;
          slotIds.set(slot.id, copyId);
          state.slots.push(cloneSlot(slot, copyId, id));
        }
        for (const block of sourceBlocks) {
          const bindings = block.slotBindings;
          state.blocks.push({
            ...block,
            id: `placement-${nextId}`,
            trackId: id,
            slotBindings:
              bindings === undefined
                ? undefined
                : Object.fromEntries(
                    Object.entries(bindings).flatMap(([key, slotId]) =>
                      slotId === undefined
                        ? []
                        : [[key, slotIds.get(slotId) ?? slotId]],
                    ),
                  ),
          });
          nextId += 1;
        }
        nextTrackId += 1;
      }),
    removeTrack: (id) =>
      set((state) => {
        const removedBlockIds = new Set(
          state.blocks
            .filter((block) => block.trackId === id)
            .map((block) => block.id),
        );
        state.tracks = state.tracks.filter((track) => track.id !== id);
        state.blocks = state.blocks.filter((block) => block.trackId !== id);
        state.slots = state.slots.filter((slot) => slot.trackId !== id);
        if (
          state.selectedId !== null &&
          removedBlockIds.has(state.selectedId)
        ) {
          state.selectedId = null;
        }
      }),
    setTrackColor: (id, color) =>
      set((state) => {
        const track = state.tracks.find((candidate) => candidate.id === id);
        if (track !== undefined) {
          track.color = color;
        }
      }),
    create: (trackId, kind, start, length) =>
      set((state) => {
        const id = `placement-${nextId}`;
        const base = { id, trackId, start, length, cooperativeSkip: false };
        const definition = blockDefinition(kind);
        const candidate: Placement = {
          ...base,
          kind,
          data: definition.createData(length),
        };
        if (
          !canPlace(state.tracks, state.blocks, candidate, allLoops(state.loops)) ||
          !phasesRespectLoops(candidate, allLoops(state.loops))
        ) {
          return;
        }
        nextId += 1;
        state.blocks.push(candidate);
        state.selectedId = id;
      }),
    move: (id, trackId, start) =>
      set((state) => {
        editBlock(state, id, (block) => {
          if (
            !canPlace(
              state.tracks,
              state.blocks,
              { trackId, start, length: block.length },
              allLoops(state.loops),
              id,
            ) || !phasesRespectLoops({ ...block, trackId, start }, allLoops(state.loops))
          ) {
            return;
          }
          block.trackId = trackId;
          block.start = start;
        });
      }),
    resize: (id, length) => {
      let applied = false;
      set((state) => {
        editBlock(state, id, (block) => {
          applied = applySpan(state, block, block.start, length);
        });
      });
      return applied;
    },
    rippleInsert: (position, amount) => {
      let applied = false;
      set((state) => {
        applied = rippleState(state, position, amount);
      });
      return applied;
    },
    setSpan: (id, start, length, update) => {
      let applied = false;
      set((state) => {
        editBlock(state, id, (block) => {
          applied = applySpan(state, block, start, length, update);
        });
      });
      return applied;
    },
    duplicateBlock: (id) =>
      set((state) => {
        const source = state.blocks.find((block) => block.id === id);
        if (source === undefined) {
          return;
        }
        const copyId = `placement-${nextId}`;
        let start = nextFreeStart(
          state.blocks,
          source.trackId,
          source.start + source.length,
          source.length,
          allLoops(state.loops),
        );
        while (!phasesRespectLoops({ ...source, start }, allLoops(state.loops))) {
          start = nextFreeStart(state.blocks, source.trackId, start + 1, source.length, allLoops(state.loops));
        }
        state.blocks.push({
          ...source,
          id: copyId,
          start,
          slotBindings:
            source.slotBindings === undefined
              ? undefined
              : { ...source.slotBindings },
        });
        nextId += 1;
        state.selectedId = copyId;
      }),
    remove: (id) =>
      set((state) => {
        state.blocks = state.blocks.filter((block) => block.id !== id);
        if (state.selectedId === id) {
          state.selectedId = null;
        }
      }),
    clear: () =>
      set((state) => {
        state.blocks = [];
        state.selectedId = null;
      }),
    select: (id) =>
      set((state) => {
        state.selectedId = id;
      }),
    setKind: (kind) =>
      set((state) => {
        state.selectedKind = kind;
      }),
    setBlockKind: (id, kind) =>
      set((state) => {
        state.blocks = state.blocks.map((block) => {
          if (block.id !== id) {
            return block;
          }
          if (block.kind === kind) {
            return block;
          }
          const source = blockDefinition(block.kind);
          const definition = blockDefinition(kind);
          const carry = source.carryOver?.(block.data) ?? {};
          const data = definition.convertFrom(carry, block.length);
          if (!phasesRespectLoops({ ...block, kind, data }, allLoops(state.loops))) return block;
          const retainedBindings: Partial<Record<string, string>> = {};
          for (const property of effectiveSlotProperties(definition, data)) {
            const slotId = block.slotBindings?.[property.key];
            if (slotId === undefined) {
              continue;
            }
            const slot = state.slots.find((candidate) => candidate.id === slotId);
            if (slot !== undefined && acceptsSlotType(property.type, slot.type)) {
              retainedBindings[property.key] = slotId;
            }
          }
          const { slotBindings: _previousBindings, ...rest } = block;
          return {
            ...rest,
            kind,
            data,
            ...(Object.keys(retainedBindings).length === 0
              ? {}
              : { slotBindings: retainedBindings }),
          };
        });
      }),
    setCooperativeSkip: (id, value) =>
      set((state) => {
        editBlock(state, id, (block) => {
          block.cooperativeSkip = value;
        });
      }),
    editBlockData: (id, update) =>
      set((state) => {
        const index = state.blocks.findIndex((candidate) => candidate.id === id);
        if (index === -1) {
          return;
        }
        const block = state.blocks[index];
        const definition = blockDefinition(block.kind);
        const data = update(block.data);
        if (definition.minimumLength === undefined) {
          if (!phasesRespectLoops({ ...block, data }, allLoops(state.loops))) {
            return;
          }
          commitBlockData(block, data, definition);
          return;
        }
        const requiredLength = definition.minimumLength(data);
        const base: CandidateState = {
          blocks: current(state.blocks),
          loops: current(state.loops),
          slots: current(state.slots),
        };
        const candidate = produce(base, (draft) => {
          const target = draft.blocks[index];
          const missing = requiredLength - target.length;
          if (missing > 0) {
            rippleState(
              draft,
              toInteger(target.start + target.length),
              toInteger(missing),
            );
            target.length = toInteger(target.length + missing);
          }
          commitBlockData(target, definition.onLengthChange?.(data, target.length) ?? data, definition);
        });
        if (
          !allPhasesRespectLoops(
            candidate.blocks,
            allLoops(candidate.loops),
          )
        ) {
          return;
        }
        state.blocks = candidate.blocks;
        state.loops = candidate.loops;
        state.slots = castDraft(candidate.slots);
      }),
    addSlot: (trackId, type = "number") =>
      set((state) => {
        if (trackId !== null && !state.tracks.some((track) => track.id === trackId)) {
          return;
        }
        const id = `slot-${nextSlotId}`;
        if (type === "string") {
          state.slots.push({ id, trackId, type: "string", initializations: [] });
        } else {
          state.slots.push({ id, trackId, type: "number", initializations: [] });
        }
        nextSlotId += 1;
      }),
    renameSlot: (id, name) =>
      set((state) => {
        const slot = state.slots.find((candidate) => candidate.id === id);
        if (slot !== undefined) {
          slot.name = name;
        }
      }),
    removeSlot: (id) =>
      set((state) => {
        state.slots = state.slots.filter((slot) => slot.id !== id);
      }),
    clearSlotInitialization: (id, boundary, path) =>
      set((state) => {
        const slot = state.slots.find((candidate) => candidate.id === id);
        if (slot === undefined) {
          return;
        }
        const key = initializationPathKey(path);
        const keep = (initialization: WritableSlotInitialization<number | string>) =>
          initialization.boundary !== boundary ||
          initializationPathKey(initialization.path) !== key;
        if (slot.type === "string") {
          slot.initializations = slot.initializations.filter(keep);
        } else {
          slot.initializations = slot.initializations.filter(keep);
        }
      }),
    initializeSlot: (id, boundary, path, value) =>
      set((state) => {
        if (!Number.isInteger(boundary) || boundary < 0) {
          return;
        }
        const contexts = boundaryGapPaths(state.loops, boundary);
        const key = initializationPathKey(path);
        const context = contexts.find(
          (candidate) => initializationPathKey(candidate) === key,
        );
        if (context === undefined) {
          return;
        }
        const slot = state.slots.find((candidate) => candidate.id === id);
        if (slot === undefined) {
          return;
        }
        if (slot.type === "string") {
          if (typeof value !== "string") {
            return;
          }
          writeSlotInitialization(
            slot.initializations,
            boundary,
            context,
            value,
            state.loops,
          );
          return;
        }
        if (typeof value !== "number" || !Number.isFinite(value)) {
          return;
        }
        writeSlotInitialization(
          slot.initializations,
          boundary,
          context,
          value,
          state.loops,
        );
      }),
    setSlotBinding: (id, key, slotId) =>
      set((state) => {
        editBlock(state, id, (block) => {
          const property = effectiveSlotProperties(
            blockDefinition(block.kind),
            block.data,
          ).find((candidate) => candidate.key === key);
          if (property === undefined) {
            return;
          }
          if (slotId === null) {
            if (block.slotBindings !== undefined) {
              delete block.slotBindings[key];
              if (Object.keys(block.slotBindings).length === 0) {
                delete block.slotBindings;
              }
            }
            return;
          }
          const slot = state.slots.find((candidate) => candidate.id === slotId);
          if (
            slot === undefined ||
            !acceptsSlotType(property.type, slot.type) ||
            (slot.trackId !== null && slot.trackId !== block.trackId)
          ) {
            return;
          }
          block.slotBindings ??= {};
          block.slotBindings[key] = slotId;
        });
      }),
    setBpm: (value) =>
      set((state) => {
        if (Number.isFinite(value) && value > 0) {
          state.bpm = value;
        }
      }),
    addLoopForBlock: (id) =>
      set((state) => {
        const block = state.blocks.find((candidate) => candidate.id === id);
        if (block === undefined) {
          return;
        }
        const span = wrappableSpan(state.blocks, block.start, block.length);
        const loops = insertLoop(
          current(state.loops),
          `loop-${nextLoopId}`,
          span.start,
          span.end,
        );
        if (loops !== null && allPhasesRespectLoops(state.blocks, allLoops(loops))) {
          state.loops = loops;
          nextLoopId += 1;
        }
      }),
    addLoopAtCell: (time) =>
      set((state) => {
        if (!Number.isInteger(time) || time < 0) {
          return;
        }
        const span = wrappableSpan(state.blocks, time, 1);
        const loops = insertLoop(
          current(state.loops),
          `loop-${nextLoopId}`,
          span.start,
          span.end,
        );
        if (loops !== null && allPhasesRespectLoops(state.blocks, allLoops(loops))) {
          state.loops = loops;
          nextLoopId += 1;
        }
      }),
    removeLoop: (id) =>
      set((state) => {
        state.loops = removeLoopNode(current(state.loops), id);
      }),
    setLoopBoundary: (id, edge, value) =>
      set((state) => {
        const node = allLoops(state.loops).find(
          (candidate) => candidate.id === id,
        );
        if (node === undefined || !Number.isInteger(value) || value < 0) {
          return;
        }
        const start = edge === "start" ? value : node.start;
        const end = edge === "end" ? value : node.end;
        if (end <= start) {
          return;
        }
        const loops = setLoopSpan(current(state.loops), id, start, end);
        if (loops === null) {
          return;
        }
        if (!blocksRespectLoops(state.blocks, allLoops(loops)) || !allPhasesRespectLoops(state.blocks, allLoops(loops))) {
          return;
        }
        state.loops = loops;
      }),
    setGridColumns: (value) =>
      set((state) => {
        if (Number.isFinite(value)) {
          state.gridColumns = clampGridSize(value);
        }
      }),
    setGridRows: (value) =>
      set((state) => {
        if (Number.isFinite(value)) {
          state.gridRows = clampGridSize(value);
        }
      }),
    setStageSpan: (value) =>
      set((state) => {
        if (Number.isFinite(value)) {
          state.stageSpan = value;
        }
      }),
    setWorkspace: (id) =>
      set((state) => {
        state.workspace = id;
      }),
  })),
);
