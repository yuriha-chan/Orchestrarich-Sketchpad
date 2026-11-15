import type { BlockDefinition } from "./block-definition";
import {
  effectiveSlotProperties,
  packBlockDefinition,
} from "./block-definition";
import type {
  BoundSlotProperty,
  SlotDirection,
} from "../core/blocks/contracts.ts";
import type { Placement } from "../core/blocks/placement.ts";
import dialogue from "./dialogue";
import camera from "./camera";
import sound from "./sound";
import animation from "./animation";
import wait from "./wait";
import rectangle from "./rectangle";
import addition from "./addition";
import calculate from "./calculate";
import format from "./format";

export const BLOCK_DEFINITIONS: readonly BlockDefinition[] = [
  packBlockDefinition(dialogue),
  packBlockDefinition(camera),
  packBlockDefinition(sound),
  packBlockDefinition(animation),
  packBlockDefinition(wait),
  packBlockDefinition(rectangle),
  packBlockDefinition(addition),
  packBlockDefinition(calculate),
  packBlockDefinition(format),
];

export function blockDefinition(kind: string): BlockDefinition {
  const definition = BLOCK_DEFINITIONS.find((entry) => entry.kind === kind);
  if (definition === undefined) {
    throw new Error(`Unknown block kind "${kind}"`);
  }
  return definition;
}

export function boundSlotProperties(
  placement: Placement,
  direction: SlotDirection,
): readonly BoundSlotProperty[] {
  const bindings = placement.slotBindings;
  if (bindings === undefined) {
    return [];
  }
  const bound: BoundSlotProperty[] = [];
  const definition = blockDefinition(placement.kind);
  for (const property of effectiveSlotProperties(definition, placement.data)) {
    if (property.direction !== direction) {
      continue;
    }
    const slotId = bindings[property.key];
    if (slotId !== undefined) {
      bound.push({ key: property.key, slotId, type: property.type });
    }
  }
  return bound;
}
