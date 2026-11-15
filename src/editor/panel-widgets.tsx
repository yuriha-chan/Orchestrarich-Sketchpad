import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AudioLines, Clock, Variable } from "lucide-react";
import {
  acceptsSlotType,
  type Slot,
  type SlotType,
  type SlotValueType,
} from "../core/slots/numeric-slots";
import type {
  DurationPanelField,
  EntryContext,
  FadesPanelField,
} from "../blocks/block-definition";
import type { DurationUnit, Placement, Track, Vec3 } from "./model";
import { useExperimentStore } from "./store";

export function PropertyNumber({
  value,
  min,
  max,
  step = 1,
  disabled,
  ariaLabel,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled: boolean;
  ariaLabel?: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useLayoutEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number.parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    onCommit(clamp(parsed, min, max));
    setDraft(String(value));
  };

  return (
    <input
      type="number"
      className="inspector-number"
      aria-label={ariaLabel}
      value={draft}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          commit();
          event.currentTarget.blur();
        }
      }}
    />
  );
}

export function DurationFields<T>({
  field,
  block,
  context,
  editable,
  update,
}: {
  field: DurationPanelField<T>;
  block: Placement<T>;
  context: EntryContext;
  editable: boolean;
  update: (change: (data: T) => T) => void;
}) {
  const { value, unit, synced, limits } = field.read(block.data, context);

  const setUnit = (next: DurationUnit) => {
    update((current) =>
      field.commit(current, { kind: "unit", unit: next }, context),
    );
  };

  return (
    <>
      <div className="inspector-field">
        <span>Duration</span>
        <div className="duration-control">
          <PropertyNumber
            key={`duration-${block.id}-${unit}`}
            value={roundTo(value, 3)}
            min={limits.min}
            max={limits.max}
            step={limits.step}
            ariaLabel="Duration"
            disabled={!editable || synced}
            onCommit={(next) =>
              update((current) =>
                field.commit(current, { kind: "value", value: next }, context),
              )
            }
          />
          <div className="unit-toggle" role="group" aria-label="Duration unit">
            <button
              type="button"
              className={unit === "beats" ? "is-active" : ""}
              aria-pressed={unit === "beats"}
              disabled={!editable || synced}
              onClick={() => setUnit("beats")}
            >
              <AudioLines size={12} aria-hidden="true" />
              Beats
            </button>
            <button
              type="button"
              className={unit === "seconds" ? "is-active" : ""}
              aria-pressed={unit === "seconds"}
              disabled={!editable || synced}
              onClick={() => setUnit("seconds")}
            >
              <Clock size={12} aria-hidden="true" />
              Seconds
            </button>
          </div>
        </div>
      </div>
      <label className="inspector-check">
        <input
          type="checkbox"
          checked={synced}
          disabled={!editable}
          onChange={(event) =>
            update((current) =>
              field.commit(
                current,
                { kind: "sync", enabled: event.target.checked },
                context,
              ),
            )
          }
        />
        Sync beats to cell span
      </label>
    </>
  );
}

export function FadeFields<T>({
  field,
  block,
  context,
  editable,
  update,
}: {
  field: FadesPanelField<T>;
  block: Placement<T>;
  context: EntryContext;
  editable: boolean;
  update: (change: (data: T) => T) => void;
}) {
  const { fadeIn, fadeOut } = field.read(block.data);
  return (
    <>
      <label className="inspector-field">
        <span>Fade in</span>
        <PropertyNumber
          key={`fade-in-${block.id}`}
          value={fadeIn}
          min={0}
          max={block.length}
          step={1}
          ariaLabel="Fade in"
          disabled={!editable}
          onCommit={(value) =>
            update((current) =>
              field.commit(current, { kind: "fadeIn", value }, context),
            )
          }
        />
      </label>
      <label className="inspector-field">
        <span>Fade out</span>
        <PropertyNumber
          key={`fade-out-${block.id}`}
          value={fadeOut}
          min={0}
          max={block.length}
          step={1}
          ariaLabel="Fade out"
          disabled={!editable}
          onCommit={(value) =>
            update((current) =>
              field.commit(current, { kind: "fadeOut", value }, context),
            )
          }
        />
      </label>
    </>
  );
}

export function ColorField({
  label,
  value,
  disabled,
  onCommit,
}: {
  label: string;
  value: Vec3;
  disabled: boolean;
  onCommit: (value: Vec3) => void;
}) {
  return (
    <div className="inspector-field">
      <span>{label}</span>
      <div className="rect-color">
        <span
          className="rect-color-swatch"
          style={{
            background: `rgb(${value[0]}, ${value[1]}, ${value[2]})`,
          }}
          aria-hidden="true"
        />
        <div className="rect-color-fields">
          {(["R", "G", "B"] as const).map((channel, index) => (
            <label key={channel} className="inspector-field">
              <span>{channel}</span>
              <PropertyNumber
                key={`color-${channel}-${index}`}
                value={value[index]}
                min={0}
                max={255}
                step={1}
                ariaLabel={`${label} ${channel}`}
                disabled={disabled}
                onCommit={(next) => {
                  const color: Vec3 = [...value];
                  color[index] = next;
                  onCommit(color);
                }}
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

interface SlotChoice {
  slot: Slot;
  name: string;
}

function useSlotSource(
  trackId: string,
  type: SlotValueType,
  boundSlotId: string | undefined,
) {
  const slots = useExperimentStore((state) => state.slots);
  const tracks = useExperimentStore((state) => state.tracks);
  const setSlotBinding = useExperimentStore((state) => state.setSlotBinding);
  const { local, shared } = slotChoices(slots, tracks, trackId, type);
  const selected = [...local, ...shared].find(
    ({ slot }) => slot.id === boundSlotId,
  );
  return {
    local,
    shared,
    selected,
    missingBound: boundSlotId !== undefined && selected === undefined,
    setSlotBinding,
  };
}

function SlotSourcePicker({
  label,
  type,
  boundSlotId,
  local,
  shared,
  missingBound,
  editable,
  onSelect,
}: {
  label: string;
  type: SlotValueType;
  boundSlotId: string | undefined;
  local: readonly SlotChoice[];
  shared: readonly SlotChoice[];
  missingBound: boolean;
  editable: boolean;
  onSelect: (slotId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const bound = boundSlotId !== undefined;

  useEffect(() => {
    if (!editable) {
      setOpen(false);
    }
  }, [editable]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    menuRef.current
      ?.querySelector<HTMLButtonElement>(
        '[role="menuitemradio"]:not(:disabled)',
      )
      ?.focus();
  }, [open]);

  const choose = (slotId: string | null) => {
    onSelect(slotId);
    setOpen(false);
    toggleRef.current?.focus();
  };

  const moveFocus = (offset: number) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitemradio"]:not(:disabled)',
      ) ?? [],
    );
    if (items.length === 0) {
      return;
    }
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      current === -1
        ? offset > 0
          ? 0
          : items.length - 1
        : (current + offset + items.length) % items.length;
    items[next]?.focus();
  };

  const optionClass = (selected: boolean) =>
    `slot-source-option${selected ? " is-selected" : ""}`;

  return (
    <span
      ref={rootRef}
      className={`slot-source is-${type === "number|string" ? "value" : type}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          toggleRef.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (
          open &&
          !event.currentTarget.contains(event.relatedTarget as Node | null)
        ) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className={`slot-source-toggle${bound ? " is-selected" : ""}`}
        aria-label={`${label} source`}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!editable}
        onClick={() => setOpen((current) => !current)}
      >
        <Variable size={14} aria-hidden="true" />
      </button>
      <div
        ref={menuRef}
        className="slot-source-menu"
        role="menu"
        aria-label={`${label} source`}
        hidden={!open}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            moveFocus(1);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            moveFocus(-1);
          }
        }}
      >
        <button
          type="button"
          role="menuitemradio"
          aria-checked={!bound}
          className={optionClass(!bound)}
          onClick={() => choose(null)}
        >
          {type === "number|string"
            ? "Literal"
            : type === "string"
              ? "Text"
              : "Number"}
        </button>
        {local.length > 0 ? (
          <div
            className="slot-source-group"
            role="group"
            aria-label="Track slots"
          >
            <span className="slot-source-heading" aria-hidden="true">
              Track slots
            </span>
            {local.map(({ slot, name }) => (
              <button
                key={slot.id}
                type="button"
                role="menuitemradio"
                aria-checked={boundSlotId === slot.id}
                data-slot-id={slot.id}
                className={optionClass(boundSlotId === slot.id)}
                onClick={() => choose(slot.id)}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}
        {shared.length > 0 ? (
          <div
            className="slot-source-group"
            role="group"
            aria-label="Shared slots"
          >
            <span className="slot-source-heading" aria-hidden="true">
              Shared slots
            </span>
            {shared.map(({ slot, name }) => (
              <button
                key={slot.id}
                type="button"
                role="menuitemradio"
                aria-checked={boundSlotId === slot.id}
                data-slot-id={slot.id}
                className={optionClass(boundSlotId === slot.id)}
                onClick={() => choose(slot.id)}
              >
                {name}
              </button>
            ))}
          </div>
        ) : null}
        {missingBound ? (
          <button
            type="button"
            role="menuitemradio"
            aria-checked
            data-slot-id={boundSlotId}
            className={optionClass(true)}
            disabled
          >
            {`${boundSlotId} (unavailable)`}
          </button>
        ) : null}
      </div>
    </span>
  );
}

export function SlotPropertyField({
  placementId,
  field,
  label,
  value,
  min,
  max,
  step,
  valueKey,
  boundSlotId,
  trackId,
  editable,
  ariaLabel,
  onCommit,
}: {
  placementId: string;
  field: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueKey: string;
  boundSlotId: string | undefined;
  trackId: string;
  editable: boolean;
  ariaLabel: string;
  onCommit: (value: number) => void;
}) {
  const source = useSlotSource(trackId, "number", boundSlotId);
  const boundName =
    source.selected?.name ??
    (boundSlotId === undefined ? undefined : `${boundSlotId} (unavailable)`);

  return (
    <div
      className="inspector-field slot-value-field is-number"
      role="group"
      aria-label={ariaLabel}
    >
      <div className="slot-value-header">
        <span className="typed-badge is-number">Number</span>
        <span className="slot-value-label">{label}</span>
      </div>
      <div className="slot-value-row">
        {boundSlotId === undefined ? (
          <PropertyNumber
            key={`property-${field}-${placementId}-${valueKey}`}
            value={roundTo(value, 3)}
            min={min}
            max={max}
            step={step}
            ariaLabel={ariaLabel}
            disabled={!editable}
            onCommit={onCommit}
          />
        ) : (
          <span className="slot-value-name">{boundName}</span>
        )}
        <SlotSourcePicker
          label={ariaLabel}
          type="number"
          boundSlotId={boundSlotId}
          local={source.local}
          shared={source.shared}
          missingBound={source.missingBound}
          editable={editable}
          onSelect={(slotId) =>
            source.setSlotBinding(placementId, field, slotId)
          }
        />
      </div>
    </div>
  );
}

export function StringPropertyField({
  placementId,
  field,
  slotEnabled,
  label,
  value,
  valueKey,
  boundSlotId,
  trackId,
  editable,
  ariaLabel,
  onCommit,
}: {
  placementId: string;
  field: string;
  slotEnabled: boolean;
  label: string;
  value: string;
  valueKey: string;
  boundSlotId: string | undefined;
  trackId: string;
  editable: boolean;
  ariaLabel: string;
  onCommit: (value: string) => void;
}) {
  const source = useSlotSource(trackId, "string", boundSlotId);
  const boundName =
    source.selected?.name ??
    (boundSlotId === undefined ? undefined : `${boundSlotId} (unavailable)`);
  const [draft, setDraft] = useState(value);

  useLayoutEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    onCommit(draft);
    setDraft(value);
  };

  return (
    <div
      className="inspector-field slot-value-field is-string"
      role="group"
      aria-label={ariaLabel}
    >
      <div className="slot-value-header">
        <span className="typed-badge is-string">String</span>
        <span className="slot-value-label">{label}</span>
      </div>
      <div className="slot-value-row">
        {slotEnabled && boundSlotId !== undefined ? (
          <span className="slot-value-name">{boundName}</span>
        ) : (
          <input
            id={`property-${placementId}-${field}-value`}
            key={`property-${field}-${placementId}-${valueKey}`}
            type="text"
            className="inspector-number"
            aria-label={ariaLabel}
            value={draft}
            disabled={
              !editable || (slotEnabled && boundSlotId !== undefined)
            }
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commit();
                event.currentTarget.blur();
              }
            }}
          />
        )}
        {slotEnabled ? (
          <SlotSourcePicker
            label={ariaLabel}
            type="string"
            boundSlotId={boundSlotId}
            local={source.local}
            shared={source.shared}
            missingBound={source.missingBound}
            editable={editable}
            onSelect={(slotId) =>
              source.setSlotBinding(placementId, field, slotId)
            }
          />
        ) : null}
      </div>
    </div>
  );
}

export function ValuePropertyField({
  placementId,
  field,
  label,
  value,
  valueKey,
  boundSlotId,
  trackId,
  editable,
  ariaLabel,
  onCommit,
}: {
  placementId: string;
  field: string;
  label: string;
  value: number | string;
  valueKey: string;
  boundSlotId: string | undefined;
  trackId: string;
  editable: boolean;
  ariaLabel: string;
  onCommit: (value: number | string) => void;
}) {
  const source = useSlotSource(trackId, "number|string", boundSlotId);
  const boundName =
    source.selected?.name ??
    (boundSlotId === undefined ? undefined : `${boundSlotId} (unavailable)`);
  const bound = boundSlotId !== undefined;
  const [draft, setDraft] = useState(String(value));

  useLayoutEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitText = () => {
    onCommit(draft);
    setDraft(String(value));
  };

  return (
    <div
      className="inspector-field slot-value-field is-value"
      role="group"
      aria-label={ariaLabel}
    >
      <div className="slot-value-header">
        <span className="typed-badge is-value">Number | String</span>
        <span className="slot-value-label">{label}</span>
      </div>
      <div className="slot-value-row">
        {bound ? (
          <span className="slot-value-name">{boundName}</span>
        ) : typeof value === "number" ? (
          <PropertyNumber
            key={`property-${field}-${placementId}-${valueKey}`}
            value={roundTo(value, 3)}
            min={-Number.MAX_SAFE_INTEGER}
            max={Number.MAX_SAFE_INTEGER}
            step={1}
            ariaLabel={ariaLabel}
            disabled={!editable}
            onCommit={onCommit}
          />
        ) : (
          <input
            id={`property-${placementId}-${field}-value`}
            key={`property-${field}-${placementId}-${valueKey}`}
            type="text"
            className="inspector-number"
            aria-label={ariaLabel}
            value={draft}
            disabled={!editable}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commitText}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
          />
        )}
        <SlotSourcePicker
            label={ariaLabel}
            type="number|string"
            boundSlotId={boundSlotId}
            local={source.local}
            shared={source.shared}
            missingBound={source.missingBound}
            editable={editable}
            onSelect={(slotId) =>
              source.setSlotBinding(placementId, field, slotId)
            }
        />
      </div>
    </div>
  );
}

export function TextField({
  placementId,
  field,
  label,
  value,
  error,
  editable,
  onCommit,
}: {
  placementId: string;
  field: string;
  label: string;
  value: string;
  error: string | null;
  editable: boolean;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useLayoutEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    onCommit(draft);
    setDraft(value);
  };

  return (
    <div className="inspector-field">
      <label htmlFor={`property-${placementId}-${field}-text`}>{label}</label>
      <input
        id={`property-${placementId}-${field}-text`}
        type="text"
        className="inspector-number"
        aria-label={label}
        aria-invalid={error !== null}
        value={draft}
        disabled={!editable}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
      />
      {error === null ? null : (
        <p className="field-validation" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function OutputSlotField({
  placementId,
  field,
  label,
  type = "number",
  trackId,
  boundSlotId,
  editable,
}: {
  placementId: string;
  field: string;
  label: string;
  type?: SlotType;
  trackId: string;
  boundSlotId: string | undefined;
  editable: boolean;
}) {
  const slots = useExperimentStore((state) => state.slots);
  const tracks = useExperimentStore((state) => state.tracks);
  const setSlotBinding = useExperimentStore((state) => state.setSlotBinding);
  const { local, shared } = slotChoices(slots, tracks, trackId, type);
  const missingBound =
    boundSlotId !== undefined &&
    ![...local, ...shared].some(({ slot }) => slot.id === boundSlotId);

  return (
    <div className="inspector-field">
      <label htmlFor={`property-${placementId}-${field}-output`}>{label}</label>
      <select
        id={`property-${placementId}-${field}-output`}
        className="rect-source"
        aria-label={`${label} slot`}
        value={boundSlotId ?? ""}
        disabled={!editable}
        onChange={(event) => {
          const next = event.target.value;
          setSlotBinding(placementId, field, next === "" ? null : next);
        }}
      >
        <option value="">None</option>
        {local.length > 0 ? (
          <optgroup label="Track slots">
            {local.map(({ slot, name }) => (
              <option key={slot.id} value={slot.id}>
                {name}
              </option>
            ))}
          </optgroup>
        ) : null}
        {shared.length > 0 ? (
          <optgroup label="Shared slots">
            {shared.map(({ slot, name }) => (
              <option key={slot.id} value={slot.id}>
                {name}
              </option>
            ))}
          </optgroup>
        ) : null}
        {missingBound ? (
          <option value={boundSlotId}>{`${boundSlotId} (unavailable)`}</option>
        ) : null}
      </select>
    </div>
  );
}

export function slotChoices(
  slots: readonly Slot[],
  tracks: readonly Track[],
  trackId: string,
  type: SlotValueType,
): {
  local: { slot: Slot; name: string }[];
  shared: { slot: Slot; name: string }[];
} {
  const available = slots
    .map((slot, index) => ({ slot, name: slotDisplayName(slot, index, tracks) }))
    .filter(
      ({ slot }) =>
        acceptsSlotType(type, slot.type) &&
        (slot.trackId === null || slot.trackId === trackId),
    );
  return {
    local: available.filter(({ slot }) => slot.trackId !== null),
    shared: available.filter(({ slot }) => slot.trackId === null),
  };
}

export function slotDisplayName(
  slot: Slot,
  index: number,
  tracks: readonly Track[],
): string {
  const configured = slot.name?.trim();
  if (configured !== undefined && configured !== "") {
    return configured;
  }
  if (slot.trackId === null) {
    return `Shared slot ${index + 1}`;
  }
  const track = tracks.find((candidate) => candidate.id === slot.trackId);
  return track === undefined
    ? `Slot ${index + 1}`
    : `Slot ${index + 1} on ${track.label}`;
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}
