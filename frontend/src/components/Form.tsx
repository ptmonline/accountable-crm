import { useEffect, type ReactNode } from "react";
import type {
  FieldValues,
  Path,
  UseFormSetError,
  UseFormSetFocus,
} from "react-hook-form";
import { ApiError } from "../api/client";
import { Icon } from "./Icon";
import styles from "./Form.module.css";

export { styles as formStyles };

/** A labelled field, with its message under it. */
export function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required && <span className={styles.required}>Required</span>}
      </label>
      {children}
      {hint && !error && <span className={styles.hint}>{hint}</span>}
      {error && (
        <span className={styles.error} id={`${id}-error`} role="alert">
          <Icon name="warning" size={14} />
          {error}
        </span>
      )}
    </div>
  );
}

/** Props that link an input to its error message. */
export function invalid(id: string, error?: string) {
  return error
    ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` }
    : {};
}

export function FormButtons({
  saving,
  label,
  onCancel,
}: {
  saving: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className={styles.buttons}>
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving…" : label}
      </button>
      <button type="button" className="btn" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/**
 * Shows the backend's 422 messages under their fields. Returns true when the error was
 * handled that way; otherwise the caller shows a toast.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): boolean {
  if (!(error instanceof ApiError) || error.status !== 422) return false;
  let shown = false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    if (fields.includes(field)) {
      setError(field as Path<T>, { type: "server", message });
      shown = true;
    }
  }
  return shown;
}

/** Turns a blank input into null. */
export function orNull(value: string | undefined | null): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}

/**
 * Moves focus to the field the user starts with once the form appears in its panel. The panel
 * is a dialog, and a dialog takes focus when it opens; this picks the field rather than the
 * panel's first button. The form may appear after the panel opens, once its lists have loaded.
 */
export function useFocusWhenOpened<T extends FieldValues>(
  setFocus: UseFormSetFocus<T>,
  field: Path<T>,
): void {
  useEffect(() => setFocus(field), [setFocus, field]);
}
