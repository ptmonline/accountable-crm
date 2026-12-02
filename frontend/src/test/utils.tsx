import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import type { Contact, Deal, Organization } from "../api/types";
import { ToastProvider } from "../components/Toast";

export interface Call {
  method: string;
  path: string;
  /** The JSON object sent, or an empty object when the request has no body. */
  body: Record<string, unknown>;
}

/** A canned response, or a function that makes one from the request. */
type Handler = unknown | ((body: Call["body"], call: Call) => unknown);

/**
 * Replaces fetch with a fake API. Routes are keyed "METHOD /path" (or just "/path" for GET).
 * A handler may return `{ status, body }` via `reply()` to send an error.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = url.replace(/^\/api/, "");
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      const call: Call = { method, path, body };
      calls.push(call);
      const handler =
        routes[`${method} ${path}`] ??
        (method === "GET" ? routes[path] : undefined);
      if (handler === undefined)
        return {
          ok: false,
          status: 404,
          json: async () => ({
            errors: [{ field: null, message: "Not found" }],
          }),
        };
      const result =
        typeof handler === "function"
          ? (handler as (b: Call["body"], c: Call) => unknown)(body, call)
          : handler;
      if (result instanceof Reply)
        return {
          ok: result.status < 400,
          status: result.status,
          json: async () => result.body,
        };
      return {
        ok: true,
        status: method === "POST" ? 201 : 200,
        json: async () => result,
      };
    }),
  );
  return calls;
}

class Reply {
  constructor(
    public status: number,
    public body: unknown,
  ) {}
}

export const reply = (status: number, body: unknown) => new Reply(status, body);

export function renderWithProviders(
  ui: ReactElement,
  { route = "/" }: { route?: string } = {},
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

export const ORGS: Organization[] = [
  {
    id: 1,
    name: "Northwind Traders",
    website: null,
    industry: "Retail",
    notes: null,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    contact_count: 2,
    open_deal_count: 0,
    open_pipeline_value: 0,
  },
  {
    id: 2,
    name: "Contoso",
    website: null,
    industry: "Software",
    notes: null,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    contact_count: 1,
    open_deal_count: 0,
    open_pipeline_value: 0,
  },
];

const contact = (
  id: number,
  name: string,
  organization_id: number | null,
): Contact => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id,
  organization_name: ORGS.find((o) => o.id === organization_id)?.name ?? null,
  status: "lead",
  created_at: "",
  updated_at: "",
  created_by: null,
  updated_by: null,
});

export const CONTACTS = [
  contact(10, "Ada Lovelace", 1),
  contact(11, "Bob Stone", 1),
  contact(12, "Carl Contoso", 2),
  contact(13, "Dee Freelance", null),
];

export const DEAL: Deal = {
  id: 5,
  name: "Renewal",
  organization_id: 1,
  organization_name: "Northwind Traders",
  main_contact_id: 10,
  main_contact_name: "Ada Lovelace",
  stage: "Qualified",
  value: 48500,
  probability: 25,
  expected_revenue: 12125,
  close_date: "2027-01-15",
  is_late: false,
  position: 1024,
  created_at: "",
  updated_at: "",
  created_by: null,
  updated_by: null,
};
