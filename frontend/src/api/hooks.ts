import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type {
  Activity,
  ActivityInput,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealInput,
  DeleteImpact,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  Pipeline,
  Stage,
  TimelineItem,
} from "./types";

export type RecordKind = "organizations" | "contacts" | "deals";

export const keys = {
  list: (kind: RecordKind) => [kind] as const,
  one: (kind: RecordKind, id: number) => [kind, id] as const,
  timeline: (kind: "contacts" | "deals", id: number) =>
    [kind, id, "timeline"] as const,
  impact: (kind: RecordKind, id: number) =>
    [kind, id, "delete-impact"] as const,
  pipeline: ["pipeline"] as const,
  dashboard: ["dashboard"] as const,
};

// --- Reading ---------------------------------------------------------------------------------

export const useOrganizations = () =>
  useQuery({
    queryKey: keys.list("organizations"),
    queryFn: () => api.get<Organization[]>("/organizations"),
  });

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: keys.one("organizations", id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });

export const useContacts = () =>
  useQuery({
    queryKey: keys.list("contacts"),
    queryFn: () => api.get<Contact[]>("/contacts"),
  });

export const useContact = (id: number) =>
  useQuery({
    queryKey: keys.one("contacts", id),
    queryFn: () => api.get<ContactDetail>(`/contacts/${id}`),
  });

export const useDeals = () =>
  useQuery({
    queryKey: keys.list("deals"),
    queryFn: () => api.get<Deal[]>("/deals"),
  });

export const useDeal = (id: number) =>
  useQuery({
    queryKey: keys.one("deals", id),
    queryFn: () => api.get<Deal>(`/deals/${id}`),
  });

export const useTimeline = (kind: "contacts" | "deals", id: number) =>
  useQuery({
    queryKey: keys.timeline(kind, id),
    queryFn: () => api.get<TimelineItem[]>(`/${kind}/${id}/timeline`),
  });

export const useDeleteImpact = (
  kind: RecordKind,
  id: number,
  enabled: boolean,
) =>
  useQuery({
    queryKey: keys.impact(kind, id),
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled,
    staleTime: 0,
    gcTime: 0,
  });

export const usePipeline = () =>
  useQuery({
    queryKey: keys.pipeline,
    queryFn: () => api.get<Pipeline>("/pipeline"),
  });

/** The dashboard always refetches when it's opened. */
export const useDashboard = () =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => api.get<Dashboard>("/dashboard"),
    refetchOnMount: "always",
    staleTime: 0,
  });

// --- Saving ----------------------------------------------------------------------------------

/**
 * After any change, refresh every cached list and detail that could show it. At the MVP's
 * size, refreshing everything is simple and never leaves a stale screen behind.
 */
function useRefreshAll() {
  const client = useQueryClient();
  return () => client.invalidateQueries();
}

function useSave<TBody, TResult>(save: (body: TBody) => Promise<TResult>) {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: save, onSuccess: () => refresh() });
}

export const useCreateOrganization = () =>
  useSave((body: OrganizationInput) =>
    api.post<Organization>("/organizations", body),
  );
export const useUpdateOrganization = (id: number) =>
  useSave((body: Partial<OrganizationInput>) =>
    api.patch<Organization>(`/organizations/${id}`, body),
  );

export const useCreateContact = () =>
  useSave((body: ContactInput) => api.post<Contact>("/contacts", body));
export const useUpdateContact = (id: number) =>
  useSave((body: Partial<ContactInput>) =>
    api.patch<Contact>(`/contacts/${id}`, body),
  );

export const useCreateDeal = () =>
  useSave((body: Partial<DealInput>) => api.post<Deal>("/deals", body));
export const useUpdateDeal = (id: number) =>
  useSave((body: Partial<DealInput>) => api.patch<Deal>(`/deals/${id}`, body));

export const useCreateActivity = () =>
  useSave((body: Partial<ActivityInput>) =>
    api.post<Activity>("/activities", body),
  );
export const useUpdateActivity = () =>
  useSave(({ id, ...body }: Partial<ActivityInput> & { id: number }) =>
    api.patch<Activity>(`/activities/${id}`, body),
  );
export const useDeleteActivity = () =>
  useSave((id: number) => api.delete(`/activities/${id}`));

/**
 * Deleting a record. After the delete, the caller leaves the record's page and then calls
 * `forget`, which drops the record's own queries (so nothing asks for it again) and refreshes
 * everything else.
 */
export const useDeleteRecord = (kind: RecordKind) => {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: (id: number) => api.delete(`/${kind}/${id}`),
  });
  const forget = (id: number) => {
    client.removeQueries({ queryKey: keys.one(kind, id) });
    return client.invalidateQueries();
  };
  return { ...mutation, forget };
};

export interface MoveRequest {
  id: number;
  stage: Stage;
  before_id: number | null;
  after_id: number | null;
}

/** Saves a drop on the board. The board itself handles the optimistic move and the rollback. */
export const useMoveDeal = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: MoveRequest) =>
      api.post<Deal>(`/deals/${id}/move`, body),
    onSettled: () => client.invalidateQueries(),
  });
};
