import type { SlotValueType } from "../slots/numeric-slots.ts";

export type SlotDirection = "input" | "output";

export interface SlotProperty {
  readonly key: string;
  readonly label: string;
  readonly direction: SlotDirection;
  readonly type: SlotValueType;
}

export interface BoundSlotProperty {
  readonly key: string;
  readonly slotId: string;
  readonly type: SlotValueType;
}

export interface LoopRegion {
  readonly start: number;
  readonly end: number;
}
