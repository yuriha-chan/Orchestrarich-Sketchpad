import type { BlockSnapshot, BlockStartResult } from "../core/execution/timeline-runner.ts";
import type {
  BlockDefinitionSpec,
  NumberPanelField,
  PhaseSpan,
  TextPanelField,
  TimelineGesture,
  TimelineGestureTarget,
} from "./block-definition";
import { valueInput } from "./block-inputs";
import { ExecutionInstance, type ExecutionContext } from "../core/blocks/runtime.ts";
import type { Placement } from "../core/blocks/placement.ts";
import type { RectGeometry } from "../core/blocks/geometry.ts";
import {
  rectGeometryInputs,
  rectGeometryUnitField,
} from "./rect-geometry-data";
import {
  parseDialogueMarkup,
  type DialogueMarkupResult,
  type DialoguePhase,
} from "../core/syntax/dialogue-markup.ts";
import type { TagNode } from "../core/text/styled-text.ts";
import { startReader } from "../core/text/virtual-reader.ts";

export const DEFAULT_DIALOGUE_MESSAGE = "lazy dog jumps ...";
export const DEFAULT_DIALOGUE_CHARS_PER_SECOND = 30;
const DEFAULT_DIALOGUE_GEOMETRY: RectGeometry = {
  x: 1,
  y: 5,
  w: 14,
  h: 3,
  rectUnit: "span",
};

const ARGUMENT_PREFIX = "arg:";

export interface DialogueData extends RectGeometry {
  message: string;
  charsPerSecond: number;
  arguments: Record<string, number | string>;
  phaseLengths: number[];
  phaseMarkers: string[];
}

function argumentKey(identifier: string): string {
  return `${ARGUMENT_PREFIX}${identifier}`;
}

function reconcileArguments(
  data: DialogueData,
  parsed: DialogueMarkupResult,
): Record<string, number | string> {
  const argumentsRecord: Record<string, number | string> = {};
  for (const identifier of parsed.variables) {
    const key = argumentKey(identifier);
    argumentsRecord[key] = Object.hasOwn(data.arguments, key)
      ? data.arguments[key]
      : "";
  }
  return argumentsRecord;
}

function sameMarkers(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((marker, index) => marker === right[index])
  );
}

function commitMessage(data: DialogueData, message: string): DialogueData {
  const parsed = parseDialogueMarkup(message);
  const next = {
    ...data,
    message,
    arguments: reconcileArguments(data, parsed),
  };
  if (!parsed.ok) {
    return next;
  }
  const markers = parsed.markers;
  if (sameMarkers(markers, data.phaseMarkers)) {
    return next;
  }
  return {
    ...next,
    phaseMarkers: [...markers],
    phaseLengths: Array.from({ length: markers.length + 1 }, () => 1),
  };
}

function messageError(message: string): string | null {
  const parsed = parseDialogueMarkup(message);
  return parsed.ok
    ? null
    : `Invalid dialogue: ${parsed.error.message} at position ${parsed.error.position}`;
}

const messageField: TextPanelField<DialogueData> = {
  kind: "text",
  section: "input",
  key: "message",
  label: "Message",
  value: (data) => data.message,
  commit: commitMessage,
  error: (data) => messageError(data.message),
};

function argumentField(identifier: string) {
  const key = argumentKey(identifier);
  return valueInput<DialogueData>({
    kind: "value",
    section: "input",
    key,
    label: identifier,
    slot: true,
    value: (data) => data.arguments[key],
    commit: (data, value) => ({
      ...data,
      arguments: { ...data.arguments, [key]: value },
    }),
  });
}

const geometry = rectGeometryInputs<DialogueData>();

const speedInput: NumberPanelField<DialogueData> = {
  kind: "number",
  section: "block",
  key: "charsPerSecond",
  label: "Speed (characters/sec)",
  min: 1,
  max: 240,
  step: 1,
  value: (data) => data.charsPerSecond,
  commit: (data, value) =>
    Number.isFinite(value) && value > 0
      ? { ...data, charsPerSecond: value }
      : data,
};

function fitPhaseLengths(
  weights: readonly number[],
  length: number,
): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total === length) {
    return [...weights];
  }
  const distributable = length - weights.length;
  const allocated = weights.map((weight) =>
    1 + Math.floor((weight * distributable) / total),
  );
  const remainders = weights
    .map((weight, index) => ({
      index,
      remainder: (weight * distributable) % total,
    }))
    .sort(
      (left, right) =>
        right.remainder - left.remainder || left.index - right.index,
    );
  const extra = length - allocated.reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < extra; index += 1) {
    allocated[remainders[index].index] += 1;
  }
  return allocated;
}

function dialoguePhases(data: DialogueData): readonly PhaseSpan[] {
  let offset = 0;
  return data.phaseLengths.map((phaseLength, index) => {
    const phase = { index, offset, length: phaseLength };
    offset += phaseLength;
    return phase;
  });
}

function onDialogueLengthChange(
  data: DialogueData,
  length: number,
): DialogueData {
  return {
    ...data,
    phaseLengths: fitPhaseLengths(data.phaseLengths, length),
  };
}

function onDialogueSpaceInsert(
  data: DialogueData,
  offset: number,
  amount: number,
  _length: number,
): DialogueData {
  let endpoint = 0;
  let previous = 0;
  const phaseLengths = data.phaseLengths.map((phaseLength) => {
    endpoint += phaseLength;
    const next = endpoint >= offset ? endpoint + amount : endpoint;
    const length = next - previous;
    previous = next;
    return length;
  });
  return { ...data, phaseLengths };
}

function dialogueGesture(
  block: Placement<DialogueData>,
  target: TimelineGestureTarget,
  _columnCount: number,
): TimelineGesture<DialogueData> {
  const noop: TimelineGesture<DialogueData> = () => ({
    start: block.start,
    length: block.length,
    update: (data) => data,
  });
  if (target.kind === "edge") {
    return noop;
  }
  const lengths = block.data.phaseLengths;
  if (target.index < 0 || target.index >= lengths.length - 1) {
    throw new Error(`Unknown dialogue boundary index ${target.index}`);
  }
  const previousBoundary = lengths
    .slice(0, target.index)
    .reduce((sum, value) => sum + value, 0);
  const boundary = previousBoundary + lengths[target.index];
  const nextBoundary = boundary + lengths[target.index + 1];
  return (delta) => {
    const nextBoundaryPosition = Math.min(
      nextBoundary - 1,
      Math.max(previousBoundary + 1, boundary + delta),
    );
    const phaseLengths = [...lengths];
    phaseLengths[target.index] = nextBoundaryPosition - previousBoundary;
    phaseLengths[target.index + 1] = nextBoundary - nextBoundaryPosition;
    return {
      start: block.start,
      length: block.length,
      update: (data) => ({ ...data, phaseLengths }),
    };
  };
}

interface StartGate {
  readonly promise: Promise<void>;
  readonly release: () => void;
}

function startGate(): StartGate {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

interface PhaseRecord {
  readonly execution: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
  readonly gate: StartGate;
}

function phaseRecord(): PhaseRecord {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const execution = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { execution, resolve, reject, gate: startGate() };
}

class DialogueExecution extends ExecutionInstance {
  private readonly root: TagNode;
  private readonly phases: readonly DialoguePhase[];
  private readonly records: readonly PhaseRecord[];
  private readonly charsPerSecond: number;
  private readonly x: number;
  private readonly y: number;
  private readonly w: number;
  private readonly h: number;
  private readonly unit: DialogueData["rectUnit"];
  private frameTimer: ReturnType<typeof setTimeout> | undefined;
  private reached = 0;
  private started = 0;
  private finalized = false;

  constructor(
    block: Placement<DialogueData>,
    private readonly context: ExecutionContext,
  ) {
    super(block);
    const parsed = parseDialogueMarkup(block.data.message);
    if (!parsed.ok) {
      throw new SyntaxError(parsed.error.message);
    }
    const values: Record<string, number | string> = Object.create(null);
    for (const identifier of parsed.variables) {
      values[identifier] = argumentField(identifier).resolve(
        block,
        context.readSlot,
      );
    }
    const instantiated = parsed.instantiate(values);
    this.root = instantiated.root;
    this.phases = instantiated.phases;
    this.records = block.data.phaseLengths.map(() => phaseRecord());
    this.charsPerSecond = block.data.charsPerSecond;
    this.x = geometry.x.resolve(block, context.readSlot);
    this.y = geometry.y.resolve(block, context.readSlot);
    this.w = geometry.w.resolve(block, context.readSlot);
    this.h = geometry.h.resolve(block, context.readSlot);
    this.unit = block.data.rectUnit;
  }

  startPhase(_block: BlockSnapshot): BlockStartResult {
    const index = this.started;
    this.started += 1;
    const record = this.records[index];
    record.gate.release();
    if (index === 0) {
      this.startReader();
    }
    return { execution: record.execution };
  }

  terminatePhase(_block: BlockSnapshot): void {}

  terminate(): void {
    this.finalized = true;
    this.clearFrame();
    this.context.stage.remove(this.id);
  }

  private startReader(): void {
    startReader(
      this.root,
      {
        setDocument: (root) => {
          if (this.finalized) return;
          this.context.stage.addDialogue({
            id: this.id,
            type: "dialogue",
            layer: "screen",
            label: `Dialogue @${this.placement.start}`,
            document: root,
            revealed: 0,
            x: this.x,
            y: this.y,
            w: this.w,
            h: this.h,
            unit: this.unit,
            confirm: null,
          });
        },
        setReveal: (revealed) => {
          if (this.finalized) return;
          this.context.stage.updateDialogueReveal(this.id, revealed);
        },
      },
      this.phases,
      {
        clock: {
          now: () => Date.now(),
          nextFrame: () => this.nextFrame(),
        },
        phase: {
          reach: () => this.reachPhase(),
        },
      },
      this.charsPerSecond,
    ).then(
      () => {
        if (this.finalized) return;
        this.context.stage.enableDialogueConfirmation(this.id, this.confirm);
      },
      (error: unknown) => {
        if (this.finalized) return;
        this.records[this.started - 1].reject(error);
      },
    );
  }

  private async reachPhase(): Promise<void> {
    if (this.finalized) {
      await new Promise<void>(() => {});
      return;
    }
    const index = this.reached;
    this.reached += 1;
    this.records[index].resolve();
    await this.records[index + 1].gate.promise;
  }

  private nextFrame(): Promise<number> {
    if (this.finalized) {
      return new Promise<number>(() => {});
    }
    return new Promise<number>((resolve) => {
      this.frameTimer = setTimeout(() => {
        this.frameTimer = undefined;
        resolve(Date.now());
      }, 16);
    });
  }

  private clearFrame(): void {
    if (this.frameTimer === undefined) {
      return;
    }
    clearTimeout(this.frameTimer);
    this.frameTimer = undefined;
  }

  private readonly confirm = (): void => {
    if (this.finalized) return;
    this.finalized = true;
    this.clearFrame();
    this.context.stage.remove(this.id);
    this.context.report(`Dialogue advanced: ${this.placement.id} at t=${this.context.time()}`);
    this.records[this.records.length - 1].resolve();
  };
}

function createDialogueData(length: number): DialogueData {
  return {
    message: DEFAULT_DIALOGUE_MESSAGE,
    ...DEFAULT_DIALOGUE_GEOMETRY,
    charsPerSecond: DEFAULT_DIALOGUE_CHARS_PER_SECOND,
    arguments: {},
    phaseLengths: [length],
    phaseMarkers: [],
  };
}

const dialogue: BlockDefinitionSpec<DialogueData> = {
  kind: "dialogue",
  label: "Dialogue",
  color: "#2563eb",
  icon: "MessageSquare",
  fields: [
    messageField,
    geometry.x,
    geometry.y,
    geometry.w,
    geometry.h,
    speedInput,
    rectGeometryUnitField<DialogueData>(),
    {
      kind: "note",
      section: "block",
      key: "note",
      label: "Note",
      text: "Dialogue completes with the OK button.",
    },
  ],
  dynamicFields: (data) =>
    parseDialogueMarkup(data.message).variables.map(argumentField),
  validate: (data) => messageError(data.message),
  createData: (length) => createDialogueData(length),
  convertFrom: (_carry, length) => createDialogueData(length),
  phases: dialoguePhases,
  timelineGesture: dialogueGesture,
  minimumLength: (data) => data.phaseLengths.length,
  onLengthChange: onDialogueLengthChange,
  onSpaceInsert: onDialogueSpaceInsert,
  createExecution: (context, block) => new DialogueExecution(block, context),
};

export default dialogue;
