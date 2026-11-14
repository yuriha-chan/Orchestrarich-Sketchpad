import type { BlockSnapshot, BlockStartResult } from "../core/execution/timeline-runner.ts";
import type { BlockDefinitionSpec, NumberPanelField } from "./block-definition";
import { stringInput } from "./block-inputs";
import { ExecutionInstance, type ExecutionContext } from "../core/blocks/runtime.ts";
import type { Placement } from "../core/blocks/placement.ts";
import type { RectGeometry } from "../core/blocks/geometry.ts";
import {
  rectGeometryInputs,
  rectGeometryUnitField,
} from "./rect-geometry-data";

export const DEFAULT_DIALOGUE_MESSAGE = "lazy dog jumps ...";
export const DEFAULT_DIALOGUE_CHARS_PER_SECOND = 30;
const DEFAULT_DIALOGUE_GEOMETRY: RectGeometry = {
  x: 1,
  y: 5,
  w: 14,
  h: 3,
  rectUnit: "span",
};

export interface DialogueData extends RectGeometry {
  message: string;
  charsPerSecond: number;
}

const messageInput = stringInput<DialogueData>({
  kind: "string",
  section: "input",
  key: "message",
  label: "Message",
  slot: true,
  value: (data) => data.message,
  commit: (data, value) => ({ ...data, message: value }),
});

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

class DialogueExecution extends ExecutionInstance {
  private readonly message: string;
  private readonly characters: readonly string[];
  private readonly charsPerSecond: number;
  private readonly x: number;
  private readonly y: number;
  private readonly w: number;
  private readonly h: number;
  private readonly unit: DialogueData["rectUnit"];
  private revealTimer: ReturnType<typeof setInterval> | undefined;
  private revealed = 0;
  private resolveExecution!: () => void;

  constructor(
    block: Placement<DialogueData>,
    private readonly context: ExecutionContext,
  ) {
    super(block);
    this.message = messageInput.resolve(block, context.readSlot);
    this.characters = Array.from(this.message);
    this.charsPerSecond = block.data.charsPerSecond;
    this.x = geometry.x.resolve(block, context.readSlot);
    this.y = geometry.y.resolve(block, context.readSlot);
    this.w = geometry.w.resolve(block, context.readSlot);
    this.h = geometry.h.resolve(block, context.readSlot);
    this.unit = block.data.rectUnit;
  }

  startPhase(block: BlockSnapshot): BlockStartResult {
    const total = this.characters.length;
    this.revealed = 0;
    this.context.stage.addDialogue({
      id: this.id,
      type: "dialogue",
      layer: "screen",
      label: `Dialogue @${block.start}`,
      text: this.message,
      revealed: this.revealed,
      x: this.x,
      y: this.y,
      w: this.w,
      h: this.h,
      unit: this.unit,
      confirm: this.confirm,
    });
    if (total > 0) {
      this.startTypewriter();
    }
    return {
      execution: new Promise<void>((resolve) => {
        this.resolveExecution = resolve;
      }),
    };
  }

  terminatePhase(_block: BlockSnapshot): void {
    this.stopTypewriter();
  }

  terminate(): void {
    this.stopTypewriter();
    this.context.stage.remove(this.id);
  }

  private readonly confirm = (): void => {
    this.stopTypewriter();
    this.context.stage.remove(this.id);
    this.context.report(`Dialogue advanced: ${this.placement.id} at t=${this.context.time()}`);
    this.resolveExecution();
  };

  private startTypewriter(): void {
    this.stopTypewriter();
    this.revealTimer = setInterval(() => {
      const next = Math.min(this.revealed + 1, this.characters.length);
      this.revealed = next;
      this.context.stage.updateDialogueReveal(this.id, next);
      if (next >= this.characters.length) {
        this.stopTypewriter();
      }
    }, 1000 / this.charsPerSecond);
  }

  private stopTypewriter(): void {
    if (this.revealTimer === undefined) {
      return;
    }
    clearInterval(this.revealTimer);
    this.revealTimer = undefined;
  }
}

const dialogue: BlockDefinitionSpec<DialogueData> = {
  kind: "dialogue",
  label: "Dialogue",
  color: "#2563eb",
  icon: "MessageSquare",
  fields: [
    messageInput,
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
  createData: () => ({
    message: DEFAULT_DIALOGUE_MESSAGE,
    ...DEFAULT_DIALOGUE_GEOMETRY,
    charsPerSecond: DEFAULT_DIALOGUE_CHARS_PER_SECOND,
  }),
  convertFrom: () => ({
    message: DEFAULT_DIALOGUE_MESSAGE,
    ...DEFAULT_DIALOGUE_GEOMETRY,
    charsPerSecond: DEFAULT_DIALOGUE_CHARS_PER_SECOND,
  }),
  createExecution: (context, block) => new DialogueExecution(block, context),
};

export default dialogue;
