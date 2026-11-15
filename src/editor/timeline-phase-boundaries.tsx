export function TimelinePhaseBoundaries({
  phasePositions,
}: {
  readonly phasePositions: readonly number[];
}) {
  return (
    <>
      {phasePositions.map((position, index) => (
        <span
          key={index}
          className="block-phase-boundary is-editable"
          data-boundary={index}
          style={{ left: `${position}px` }}
          title="Drag to move phase boundary"
          aria-hidden="true"
        />
      ))}
    </>
  );
}
