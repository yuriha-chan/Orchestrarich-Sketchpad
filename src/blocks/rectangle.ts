import type { BlockDefinitionSpec } from "./block-definition";
import { TimedExecution, type ExecutionContext } from "../core/blocks/runtime.ts";
import type { Placement } from "../core/blocks/placement.ts";
import type { RectGeometry, Vec3 } from "../core/blocks/geometry.ts";
import {
  DEFAULT_RECT_GEOMETRY,
  RECT_GEOMETRY_NOTE,
  rectGeometryInputs,
  rectGeometryUnitField,
} from "./rect-geometry-data";
export { DEFAULT_RECT_GEOMETRY } from "./rect-geometry-data";
import {
  durationCarry,
  durationField,
  durationFromCarry,
  onDurationLengthChange,
  type DurationData,
} from "./duration-data";
export const DEFAULT_RECT_COLOR: Vec3 = [219, 39, 119];

export interface RectangleData extends DurationData, RectGeometry {
  color: Vec3;
}

const duration = durationField<RectangleData>();
const geometry = rectGeometryInputs<RectangleData>();

class RectangleExecution extends TimedExecution {
  constructor(block: Placement<RectangleData>, context: ExecutionContext) {
    super(
      block,
      context,
      duration.resolve(block.data, { length: block.length, bpm: context.bpm }) * 1000,
    );
    const data = block.data;
    context.stage.addRectangle({
      id: this.id,
      type: "rectangle",
      layer: "screen",
      x: geometry.x.resolve(block, context.readSlot),
      y: geometry.y.resolve(block, context.readSlot),
      w: geometry.w.resolve(block, context.readSlot),
      h: geometry.h.resolve(block, context.readSlot),
      unit: data.rectUnit,
      color: data.color,
    });
  }

  override terminate(): void {
    super.terminate();
    this.context.stage.remove(this.id);
  }
}

function commitColor(data: RectangleData, color: Vec3): RectangleData {
  if (!color.every(Number.isFinite)) {
    return data;
  }
  return {
    ...data,
    color: [
      clampColorChannel(color[0]),
      clampColorChannel(color[1]),
      clampColorChannel(color[2]),
    ],
  };
}

const rectangle: BlockDefinitionSpec<RectangleData> = {
  kind: "rectangle",
  label: "Rectangle",
  color: "#db2777",
  icon: "Square",
  fields: [
    geometry.x,
    geometry.y,
    geometry.w,
    geometry.h,
    {
      kind: "color",
      section: "block",
      key: "color",
      label: "Color",
      value: (data) => data.color,
      commit: commitColor,
    },
    duration,
    rectGeometryUnitField<RectangleData>(),
    {
      kind: "note",
      section: "block",
      key: "note",
      label: "Note",
      text: RECT_GEOMETRY_NOTE,
    },
  ],
  createData: (length) => ({
    duration: length,
    durationUnit: "beats",
    syncBeatsToCellSpan: false,
    ...DEFAULT_RECT_GEOMETRY,
    color: [...DEFAULT_RECT_COLOR] as Vec3,
  }),
  carryOver: durationCarry,
  convertFrom: (carry, length) => ({
    ...durationFromCarry(carry, length),
    ...DEFAULT_RECT_GEOMETRY,
    color: [...DEFAULT_RECT_COLOR] as Vec3,
  }),
  onLengthChange: onDurationLengthChange,
  createExecution: (context, block) => new RectangleExecution(block, context),
};

function clampColorChannel(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)));
}

export default rectangle;
