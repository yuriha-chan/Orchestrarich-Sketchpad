import type { ChoicePanelField, NumberLimits } from "./block-definition";
import { numberInput } from "./block-inputs";
import type { RectGeometry, RectUnit } from "../core/blocks/geometry.ts";
import { convertRectUnit } from "../core/blocks/geometry.ts";

type RectGeometryKey = "x" | "y" | "w" | "h";

export const DEFAULT_RECT_GEOMETRY: RectGeometry = {
  x: 0,
  y: 0,
  w: 1,
  h: 1,
  rectUnit: "span",
};

export const RECT_GEOMETRY_NOTE =
  "Span units follow the stage grid; pixels stay fixed when the stage resizes.";

function geometryLimits<T extends RectGeometry>(
  data: T,
  minimumSpan: number,
): NumberLimits {
  return data.rectUnit === "pixels"
    ? { min: minimumSpan === 0 ? 0 : 1, max: 4096, step: 1 }
    : { min: minimumSpan, max: 512, step: 0.25 };
}

function commitGeometry<T extends RectGeometry>(
  data: T,
  key: RectGeometryKey,
  value: number,
): T {
  if (!Number.isFinite(value)) {
    return data;
  }
  if (key === "x" || key === "y") {
    if (value < 0) {
      return data;
    }
    return key === "x" ? { ...data, x: value } : { ...data, y: value };
  }
  if (value <= 0) {
    return data;
  }
  return key === "w" ? { ...data, w: value } : { ...data, h: value };
}

function chooseGeometryUnit<T extends RectGeometry>(
  data: T,
  unit: RectUnit,
  stageSpan: number,
): T {
  if (data.rectUnit === unit || stageSpan <= 0) {
    return data;
  }
  return { ...data, ...convertRectUnit(data, unit, stageSpan) };
}

export function rectGeometryInputs<T extends RectGeometry>() {
  const x = numberInput<T>({
    kind: "number",
    section: "input",
    key: "x",
    label: "X",
    slot: true,
    min: 0,
    max: 512,
    step: 0.25,
    value: (data) => data.x,
    commit: (data, value) => commitGeometry(data, "x", value),
    limits: (data) => geometryLimits(data, 0),
  });

  const y = numberInput<T>({
    kind: "number",
    section: "input",
    key: "y",
    label: "Y",
    slot: true,
    min: 0,
    max: 512,
    step: 0.25,
    value: (data) => data.y,
    commit: (data, value) => commitGeometry(data, "y", value),
    limits: (data) => geometryLimits(data, 0),
  });

  const w = numberInput<T>({
    kind: "number",
    section: "input",
    key: "w",
    label: "Width",
    slot: true,
    min: 0.25,
    max: 512,
    step: 0.25,
    value: (data) => data.w,
    commit: (data, value) => commitGeometry(data, "w", value),
    limits: (data) => geometryLimits(data, 0.25),
  });

  const h = numberInput<T>({
    kind: "number",
    section: "input",
    key: "h",
    label: "Height",
    slot: true,
    min: 0.25,
    max: 512,
    step: 0.25,
    value: (data) => data.h,
    commit: (data, value) => commitGeometry(data, "h", value),
    limits: (data) => geometryLimits(data, 0.25),
  });

  return { x, y, w, h };
}

export function rectGeometryUnitField<T extends RectGeometry>(): ChoicePanelField<T> {
  return {
    kind: "choice",
    section: "block",
    key: "units",
    label: "Units",
    value: (data) => data.rectUnit,
    enabled: (context) => context.stageSpan > 0,
    choices: [
      {
        value: "span",
        label: "Span",
        icon: "Grid2x2",
        commit: (data, context) =>
          chooseGeometryUnit(data, "span", context.stageSpan),
      },
      {
        value: "pixels",
        label: "Pixels",
        icon: "Monitor",
        commit: (data, context) =>
          chooseGeometryUnit(data, "pixels", context.stageSpan),
      },
    ],
  };
}
