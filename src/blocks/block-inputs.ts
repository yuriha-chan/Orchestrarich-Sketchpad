import type { BlockOutputs } from "../core/execution/timeline-runner";
import type {
  NumberPanelField,
  OutputPanelField,
  StringPanelField,
  ValuePanelField,
} from "./block-definition";
import type { Placement } from "../core/blocks/placement.ts";

export type NumberInputSpec<T> = NumberPanelField<T> & {
  readonly section: "input";
  readonly slot: true;
};

export type StringInputSpec<T> = StringPanelField<T> & {
  readonly section: "input";
  readonly slot: true;
};

export type ValueInputSpec<T> = ValuePanelField<T> & {
  readonly section: "input";
  readonly slot: true;
};

export function numberInput<T>(
  spec: NumberInputSpec<T>,
): NumberInputSpec<T> & {
  resolve(block: Placement<T>, readSlot: (id: string) => number | string): number;
} {
  return {
    ...spec,
    resolve(block, readSlot) {
      const slotId = block.slotBindings?.[spec.key];
      if (slotId === undefined) {
        return spec.value(block.data);
      }
      const value = readSlot(slotId);
      if (typeof value !== "number") {
        throw new Error(`Slot "${slotId}" does not hold a numeric value`);
      }
      return value;
    },
  };
}

export function stringInput<T>(
  spec: StringInputSpec<T>,
): StringInputSpec<T> & {
  resolve(block: Placement<T>, readSlot: (id: string) => number | string): string;
} {
  return {
    ...spec,
    resolve(block, readSlot) {
      const slotId = block.slotBindings?.[spec.key];
      if (slotId === undefined) {
        return spec.value(block.data);
      }
      const value = readSlot(slotId);
      if (typeof value !== "string") {
        throw new Error(`Slot "${slotId}" does not hold a string value`);
      }
      return value;
    },
  };
}

export function valueInput<T>(
  spec: ValueInputSpec<T>,
): ValueInputSpec<T> & {
  resolve(
    block: Placement<T>,
    readSlot: (id: string) => number | string,
  ): number | string;
} {
  return {
    ...spec,
    resolve(block, readSlot) {
      const slotId = block.slotBindings?.[spec.key];
      if (slotId === undefined) {
        return spec.value(block.data);
      }
      return readSlot(slotId);
    },
  };
}

export function numberOutput<T>(
  spec: OutputPanelField<T>,
): OutputPanelField<T> & {
  readonly type: "number";
  emit(value: number): BlockOutputs;
} {
  return {
    ...spec,
    type: "number",
    emit(value) {
      return { [spec.key]: value };
    },
  };
}

export function stringOutput<T>(
  spec: OutputPanelField<T>,
): OutputPanelField<T> & {
  readonly type: "string";
  emit(value: string): BlockOutputs;
} {
  return {
    ...spec,
    type: "string",
    emit(value) {
      return { [spec.key]: value };
    },
  };
}
