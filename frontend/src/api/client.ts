import type { FieldErrorItem } from "./types";

/** An error from the API, with the field-level messages from a 422. */
export class ApiError extends Error {
  status: number;
  errors: FieldErrorItem[];

  constructor(status: number, errors: FieldErrorItem[]) {
    super(errors[0]?.message ?? `Request failed (${status})`);
    this.status = status;
    this.errors = errors;
  }

  /** Errors that belong to a form field, keyed by field name. */
  get fieldErrors(): Record<string, string> {
    const result: Record<string, string> = {};
    for (const e of this.errors) if (e.field) result[e.field] ??= e.message;
    return result;
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, [
      { field: null, message: "Couldn't reach Accountable's server." },
    ]);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const errors: FieldErrorItem[] = data?.errors ?? [
      { field: null, message: `Request failed (${response.status})` },
    ];
    throw new ApiError(response.status, errors);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
