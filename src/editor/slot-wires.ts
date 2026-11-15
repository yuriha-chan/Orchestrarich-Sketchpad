import type { SlotType } from "../core/slots/numeric-slots";
import type { Placement, SlotProperty } from "./model";
import { blockDefinition, boundSlotProperties } from "../blocks/builtin-blocks";
import { effectiveSlotProperties } from "../blocks/block-definition";
import { blockLoopEdges, type LoopNode } from "./loops";
import { rowTop, type TimelineRow } from "./timeline-rows";
import {
  anchorGapCenter,
  blockSpan,
  cellLeft,
  type TimelineLayout,
} from "./timeline-layout";

export interface SlotWireLayout {
  readonly layout: TimelineLayout;
  readonly blockInset: number;
  readonly trackHeight: number;
  readonly slotHeight: number;
  readonly loops: readonly LoopNode[];
}

export interface SlotWire {
  readonly key: string;
  readonly x: number;
  readonly blockBottomY: number;
  readonly slotY: number;
  readonly type: SlotType;
}

interface PendingBlock {
  readonly blockId: string;
  readonly trackIndex: number;
  readonly blockBottomY: number;
  readonly properties: readonly SlotProperty[];
  readonly bindings: Placement["slotBindings"];
}

function rowIndices(rows: readonly TimelineRow[]) {
  const trackRows = new Map<string, number>();
  const slotRows = new Map<string, { index: number; type: SlotType }>();
  rows.forEach((row, index) => {
    if (row.kind === "track") {
      trackRows.set(row.trackId, index);
    } else {
      slotRows.set(row.slotId, { index, type: row.type });
    }
  });
  return { trackRows, slotRows };
}

export function slotWires(
  rows: readonly TimelineRow[],
  blocks: readonly Placement[],
  layout: SlotWireLayout,
): readonly SlotWire[] {
  const { trackRows, slotRows } = rowIndices(rows);

  const columns = new Map<number, PendingBlock[]>();

  for (const block of blocks) {
    const properties = effectiveSlotProperties(
      blockDefinition(block.kind),
      block.data,
    ).filter((property) => property.direction === "input");
    if (properties.length === 0) {
      continue;
    }
    const trackIndex = trackRows.get(block.trackId)!;
    const entry: PendingBlock = {
      blockId: block.id,
      trackIndex,
      blockBottomY:
        rowTop(rows, trackIndex, layout.trackHeight, layout.slotHeight) +
        layout.trackHeight -
        layout.blockInset,
      properties,
      bindings: block.slotBindings,
    };
    const column = columns.get(block.start);
    if (column === undefined) {
      columns.set(block.start, [entry]);
    } else {
      column.push(entry);
    }
  }

  const laneWidth = layout.layout.cellWidth - 2 * layout.blockInset;
  const wires: SlotWire[] = [];

  for (const start of [...columns.keys()].sort((a, b) => a - b)) {
    const column = columns.get(start)!;
    column.sort((a, b) => a.trackIndex - b.trackIndex);
    const laneCount = column.reduce(
      (count, entry) => count + entry.properties.length,
      0,
    );
    const columnLeft = cellLeft(layout.layout, start) + layout.blockInset;
    let lane = 0;

    for (const entry of column) {
      for (const property of entry.properties) {
        const slotId = entry.bindings?.[property.key];
        const slotRow =
          slotId === undefined ? undefined : slotRows.get(slotId);
        if (slotId !== undefined && slotRow !== undefined) {
          wires.push({
            key: `${entry.blockId}:${property.key}`,
            x: columnLeft + (laneWidth * (lane + 1)) / (laneCount + 1),
            blockBottomY: entry.blockBottomY,
            slotY:
              rowTop(rows, slotRow.index, layout.trackHeight, layout.slotHeight) +
              layout.slotHeight / 2,
            type: slotRow.type,
          });
        }
        lane += 1;
      }
    }
  }

  return wires;
}

export interface OutputWire {
  readonly key: string;
  readonly blockRightX: number;
  readonly blockCenterY: number;
  readonly gapX: number;
  readonly slotY: number;
  readonly type: SlotType;
}

export function outputWires(
  rows: readonly TimelineRow[],
  blocks: readonly Placement[],
  layout: SlotWireLayout,
): readonly OutputWire[] {
  const { trackRows, slotRows } = rowIndices(rows);

  const wires: OutputWire[] = [];

  for (const block of blocks) {
    const outputs = boundSlotProperties(block, "output");
    if (outputs.length === 0) {
      continue;
    }
    const trackIndex = trackRows.get(block.trackId)!;
    const assignmentTime = block.start + block.length;
    const span = blockSpan(
      layout.layout,
      block.start,
      block.length,
      layout.blockInset,
      blockLoopEdges(layout.loops, block.start, block.length),
    );
    for (const { key, slotId } of outputs) {
      const slotRow = slotRows.get(slotId);
      if (slotRow === undefined) {
        continue;
      }
      wires.push({
        key: `${block.id}:${key}`,
        blockRightX: span.left + span.width,
        blockCenterY:
          rowTop(rows, trackIndex, layout.trackHeight, layout.slotHeight) +
          layout.trackHeight / 2,
        gapX: anchorGapCenter(layout.layout, assignmentTime),
        slotY:
          rowTop(rows, slotRow.index, layout.trackHeight, layout.slotHeight) +
          layout.slotHeight / 2,
        type: slotRow.type,
      });
    }
  }

  return wires;
}
