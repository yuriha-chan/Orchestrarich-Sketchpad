import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
  type SyntheticEvent,
} from "react";

import { toInteger, type Integer } from "./model";

export function parseInsertionAmount(draft: string): Integer | null {
  const value = Number(draft);
  if (!Number.isInteger(value) || value <= 0) {
    return null;
  }
  return toInteger(value);
}

export interface InsertSpaceDialogProps {
  readonly position: Integer;
  readonly editable: boolean;
  readonly onInsert: (position: Integer, amount: Integer) => boolean;
  readonly onClose: () => void;
}

export function InsertSpaceDialog({
  position,
  editable,
  onInsert,
  onClose,
}: InsertSpaceDialogProps): ReactElement {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const countId = useId();
  const [draft, setDraft] = useState("1");
  const amount = parseInsertionAmount(draft);
  const canSubmit = editable && amount !== null;

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    if (onInsert(position, amount)) {
      onClose();
    }
  };

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="insert-space-dialog"
      aria-labelledby={titleId}
      onCancel={handleCancel}
    >
      <form className="insert-space-dialog-form" onSubmit={handleSubmit}>
        <h2 id={titleId} className="insert-space-dialog-title">
          Insert space at t={position}
        </h2>
        <label className="insert-space-dialog-field" htmlFor={countId}>
          Count
        </label>
        <input
          id={countId}
          className="insert-space-dialog-count"
          type="number"
          min={1}
          step={1}
          value={draft}
          autoFocus
          disabled={!editable}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="insert-space-dialog-actions">
          <button
            type="button"
            className="insert-space-dialog-button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="insert-space-dialog-button is-primary"
            disabled={!canSubmit}
          >
            Insert space
          </button>
        </div>
      </form>
    </dialog>
  );
}
