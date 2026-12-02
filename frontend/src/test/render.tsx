import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { vi } from "vitest";
import { AppRoutes } from "../App";
import type {
  Activity,
  Contact,
  Deal,
  Organization,
  StageChange,
} from "../api/types";
import { FakeSessionProvider } from "../auth/testing";
import { ToastProvider } from "../components/Toast";

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

class Failure {
  constructor(
    public status: number,
    public body: unknown,
  ) {}
}

/** A handler's answer that sends an error status, such as a 404 or a 422. */
export const failure = (status: number, body: unknown = {}) =>
  new Failure(status, body);

/** A handler's answer that never arrives, so the page stays loading. */
export const NEVER = Symbol("never");

/** A handler's answer that fails as if the server couldn't be reached. */
export const OFFLINE = Symbol("offline");

type Handler = unknown | ((call: ApiCall) => unknown);

/**
 * Replaces fetch with a fake API. Routes are keyed "METHOD /path", or just "/path" for a GET.
 * A route that isn't listed answers 404. Returns the list of calls made, for checking what was sent.
 */
export function fakeApi(routes: Record<string, Handler>): ApiCall[] {
  const calls: ApiCall[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const path = url.replace(/^\/api/, "");
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined;
      const call = { method, path, body };
      calls.push(call);
      const key = `${method} ${path}`;
      const handler =
        key in routes
          ? routes[key]
          : method === "GET" && path in routes
            ? routes[path]
            : undefined;
      const result =
        handler === undefined
          ? failure(404, { errors: [{ field: null, message: "Not found" }] })
          : typeof handler === "function"
            ? (handler as (c: ApiCall) => unknown)(call)
            : handler;
      if (result === NEVER) return new Promise(() => {});
      if (result === OFFLINE) throw new TypeError("Failed to fetch");
      if (result instanceof Failure)
        return {
          ok: false,
          status: result.status,
          json: async () => result.body,
        };
      if (method === "DELETE")
        return { ok: true, status: 204, json: async () => null };
      return {
        ok: true,
        status: method === "POST" ? 201 : 200,
        json: async () => result,
      };
    }),
  );
  return calls;
}

/** Shows where the app is, so a test can check where a click led. */
function WhereAmI() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname}
      {location.search}
    </output>
  );
}

/** Renders the whole app, routes and all, at a path, signed in as the test user. */
export function renderApp(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <FakeSessionProvider>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
            <WhereAmI />
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </FakeSessionProvider>,
  );
}

// --- Records ---------------------------------------------------------------------------------

export const anOrganization = (
  extra: Partial<Organization> = {},
): Organization => ({
  id: 1,
  name: "Northwind Traders",
  website: "https://www.northwind.example/",
  industry: "Retail",
  notes: "Buys every spring.",
  created_at: "2026-01-01T09:00:00",
  updated_at: "2026-01-01T09:00:00",
  created_by: null,
  updated_by: null,
  contact_count: 1,
  open_deal_count: 1,
  open_pipeline_value: 48500,
  ...extra,
});

export const aContact = (extra: Partial<Contact> = {}): Contact => ({
  id: 10,
  name: "Ada Lovelace",
  email: "ada@northwind.example",
  phone: "+1 555 0100",
  job_title: "Buyer",
  organization_id: 1,
  organization_name: "Northwind Traders",
  status: "lead",
  created_at: "2026-01-01T09:00:00",
  updated_at: "2026-01-01T09:00:00",
  created_by: null,
  updated_by: null,
  ...extra,
});

export const aDeal = (extra: Partial<Deal> = {}): Deal => ({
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
  created_at: "2026-01-01T09:00:00",
  updated_at: "2026-01-01T09:00:00",
  created_by: null,
  updated_by: null,
  ...extra,
});

export const anActivity = (extra: Partial<Activity> = {}): Activity => ({
  kind: "activity",
  at: "2026-11-20T09:00:00",
  id: 30,
  type: "call",
  description: "Talked about the renewal",
  occurred_at: "2026-11-20T09:00:00",
  follow_up_date: null,
  done: false,
  follow_up_state: null,
  contact_id: 10,
  contact_name: "Ada Lovelace",
  deal_id: 5,
  deal_name: "Renewal",
  created_by: null,
  updated_by: null,
  ...extra,
});

export const aStageChange = (
  extra: Partial<StageChange> = {},
): StageChange => ({
  kind: "stage_change",
  at: "2026-11-25T16:30:00",
  id: 40,
  deal_id: 5,
  deal_name: "Renewal",
  from_stage: "New",
  to_stage: "Qualified",
  ...extra,
});
