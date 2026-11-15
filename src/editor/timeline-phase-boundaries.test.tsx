import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { TimelineFadeSurface } from "./timeline-fades";
import { TimelinePhaseBoundaries } from "./timeline-phase-boundaries";

const BOUNDARY = /<span[^>]*class="block-phase-boundary is-editable"[^>]*>/g;

function boundaries(markup: string): string[] {
  return Array.from(markup.matchAll(BOUNDARY), (match) => match[0]);
}

function renderBoundaries(phasePositions: readonly number[]): string {
  return renderToStaticMarkup(
    <TimelinePhaseBoundaries phasePositions={phasePositions} />,
  );
}

describe("TimelinePhaseBoundaries markup", () => {
  it("renders no handles when a block has no phase boundaries", () => {
    const markup = renderBoundaries([]);

    expect(boundaries(markup)).toHaveLength(0);
    expect(markup).not.toContain("block-phase-boundary");
  });

  it("renders a single editable handle at its pixel position", () => {
    const markup = renderBoundaries([17]);

    const markers = boundaries(markup);
    expect(markers).toHaveLength(1);
    expect(markers[0]).toContain('data-boundary="0"');
    expect(markers[0]).toContain("left:17px");
    expect(markers[0]).toContain('title="Drag to move phase boundary"');
    expect(markers[0]).toContain('aria-hidden="true"');
  });

  it("preserves index and pixel position for nonuniform phase boundaries", () => {
    const markup = renderBoundaries([5, 17, 41]);

    const markers = boundaries(markup);
    expect(markers).toHaveLength(3);
    expect(markers[0]).toContain('data-boundary="0"');
    expect(markers[0]).toContain("left:5px");
    expect(markers[1]).toContain('data-boundary="1"');
    expect(markers[1]).toContain("left:17px");
    expect(markers[2]).toContain('data-boundary="2"');
    expect(markers[2]).toContain("left:41px");
  });
});

describe("TimelineFadeSurface phase handle ownership", () => {
  const phasePositions = [10, 40];

  function renderSurface(): string {
    return renderToStaticMarkup(
      <TimelineFadeSurface
        fades={{ fadeIn: 1, fadeOut: 1 }}
        length={6}
        width={60}
        phasePositions={phasePositions}
      />,
    );
  }

  it("renders its surface without phase handles", () => {
    const markup = renderSurface();

    expect(boundaries(markup)).toHaveLength(0);
    expect(markup).not.toContain("block-phase-boundary");
  });

  it("keeps fade-in, fade-out, and body geometry", () => {
    const markup = renderSurface();

    expect(markup).toMatch(/class="block-fade block-fade-in"[^>]*style="width:10px;/);
    expect(markup).toMatch(/class="block-fade block-fade-out"[^>]*style="width:20px;/);
    expect(markup).toMatch(/class="block-body-surface"[^>]*style="left:10px;width:30px"/);
  });

  it("composes with the fade surface as a single set of handles", () => {
    const markup = renderToStaticMarkup(
      <>
        <TimelinePhaseBoundaries phasePositions={phasePositions} />
        <TimelineFadeSurface
          fades={{ fadeIn: 1, fadeOut: 1 }}
          length={6}
          width={60}
          phasePositions={phasePositions}
        />
      </>,
    );

    const markers = boundaries(markup);
    expect(markers).toHaveLength(phasePositions.length);
    expect(markers[0]).toContain('data-boundary="0"');
    expect(markers[0]).toContain("left:10px");
    expect(markers[1]).toContain('data-boundary="1"');
    expect(markers[1]).toContain("left:40px");
    expect(markup).toContain('class="block-fade block-fade-in"');
    expect(markup).toContain('class="block-fade block-fade-out"');
    expect(markup).toContain('class="block-body-surface"');
  });
});
