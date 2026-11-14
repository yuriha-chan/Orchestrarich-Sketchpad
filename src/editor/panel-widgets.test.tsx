import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Slot } from "../core/slots/numeric-slots";
import { DEFAULT_TRACKS, type Track } from "./model";

const mocked = vi.hoisted(() => ({
  state: {
    slots: [] as Slot[],
    tracks: [] as Track[],
    setSlotBinding: vi.fn(),
  },
}));

vi.mock("./store", () => ({
  useExperimentStore: (selector: (state: typeof mocked.state) => unknown) =>
    selector(mocked.state),
}));

import {
  SlotPropertyField,
  StringPropertyField,
} from "./panel-widgets";

function resetStore(): void {
  mocked.state.slots = [];
  mocked.state.tracks = DEFAULT_TRACKS.map((track) => ({ ...track }));
  mocked.state.setSlotBinding.mockClear();
}

beforeEach(resetStore);

let nextSlotId = 1;

function addSlot(
  trackId: string | null,
  type: "number" | "string",
  name: string,
): string {
  const id = `slot-${nextSlotId}`;
  nextSlotId += 1;
  if (type === "string") {
    mocked.state.slots.push({
      id,
      trackId,
      type: "string",
      name,
      initializations: [],
    });
  } else {
    mocked.state.slots.push({
      id,
      trackId,
      type: "number",
      name,
      initializations: [],
    });
  }
  return id;
}

function renderNumber(
  boundSlotId: string | undefined,
  editable = true,
  trackId: string = DEFAULT_TRACKS[0].id,
): string {
  return renderToStaticMarkup(
    <SlotPropertyField
      placementId="placement-1"
      field="x"
      label="X"
      value={2}
      min={0}
      max={10}
      step={1}
      valueKey="limits"
      boundSlotId={boundSlotId}
      trackId={trackId}
      editable={editable}
      ariaLabel="X"
      onCommit={() => {}}
    />,
  );
}

function renderString(
  boundSlotId: string | undefined,
  editable = true,
  slotEnabled = true,
  trackId: string = DEFAULT_TRACKS[0].id,
): string {
  return renderToStaticMarkup(
    <StringPropertyField
      placementId="placement-1"
      field="message"
      slotEnabled={slotEnabled}
      label="Message"
      value="lazy dog"
      valueKey="lazy dog"
      boundSlotId={boundSlotId}
      trackId={trackId}
      editable={editable}
      ariaLabel="Message"
      onCommit={() => {}}
    />,
  );
}

describe("numeric slot property field", () => {
  it("renders a blue Number badge, name, literal value and unselected variable control", () => {
    const html = renderNumber(undefined);

    expect(html).toContain('class="typed-badge is-number"');
    expect(html).toContain(">Number</span>");
    expect(html).toContain(">X</span>");
    expect(html).toContain('value="2"');
    expect(html).toContain('aria-label="X source"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("slot-source-toggle is-selected");
  });

  it("offers local and shared number slots plus the literal source without changing on a disabled field", () => {
    const localId = addSlot(DEFAULT_TRACKS[0].id, "number", "slot-1");
    const sharedId = addSlot(null, "number", "shared-speed");

    const html = renderNumber(undefined, false);

    expect(html).toContain('class="slot-source-menu"');
    expect(html).toContain('role="menuitemradio"');
    expect(html).toContain('aria-label="X source"');
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain(">Number</button>");
    expect(html).toContain("Track slots");
    expect(html).toContain("Shared slots");
    expect(html).toContain("slot-1");
    expect(html).toContain("shared-speed");
    expect(html).toContain(`data-slot-id="${localId}"`);
    expect(html).toContain(`data-slot-id="${sharedId}"`);
    expect(html).toContain('class="inspector-number"');
    expect(html).toContain("disabled");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>.*?<svg/s);
  });

  it("shows the selected slot name instead of the literal with a selected variable control", () => {
    const slotId = addSlot(DEFAULT_TRACKS[0].id, "number", "slot-1");

    const html = renderNumber(slotId);

    expect(html).toContain("slot-1");
    expect(html).not.toContain('value="2"');
    expect(html).toContain("slot-source-toggle is-selected");
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain(`data-slot-id="${slotId}"`);
    expect(html).toContain(`aria-checked="true" data-slot-id="${slotId}"`);
  });

  it("keeps an unavailable binding visible and selected", () => {
    const html = renderNumber("slot-missing");

    expect(html).toContain("slot-missing (unavailable)");
    expect(html).not.toContain('value="2"');
    expect(html).toContain("slot-source-toggle is-selected");
    expect(html).toContain('aria-checked="true" data-slot-id="slot-missing"');
  });
});

describe("string slot property field", () => {
  it("renders a purple String badge, name, literal value and variable control", () => {
    const html = renderString(undefined);

    expect(html).toContain('class="typed-badge is-string"');
    expect(html).toContain(">String</span>");
    expect(html).toContain(">Message</span>");
    expect(html).toContain('value="lazy dog"');
    expect(html).toContain('aria-label="Message source"');
    expect(html).toContain(">Text</button>");
    expect(html).not.toContain("slot-source-toggle is-selected");
  });

  it("shows the selected string slot and its purple selected control", () => {
    const localId = addSlot(DEFAULT_TRACKS[0].id, "string", "greeting");
    const sharedId = addSlot(null, "string", "shared-text");

    const html = renderString(localId);

    expect(html).toContain("greeting");
    expect(html).not.toContain('value="lazy dog"');
    expect(html).toContain("slot-source-toggle is-selected");
    expect(html).toContain("Shared slots");
    expect(html).toContain("shared-text");
    expect(html).toContain(`data-slot-id="${sharedId}"`);
    expect(html).toContain(`aria-checked="true" data-slot-id="${localId}"`);
  });

  it("keeps a non-slot string as a literal text field without a variable control", () => {
    const html = renderString(undefined, true, false);

    expect(html).toContain('class="typed-badge is-string"');
    expect(html).toContain('value="lazy dog"');
    expect(html).not.toContain("slot-source-toggle");
  });
});
