import type { Stage } from "../lib/stages";

export type { Stage };
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email";
export type FollowUpState = "overdue" | "coming_up" | "later" | "done" | null;

/** A signed-in user, as named on the records they added or changed. */
export interface UserRef {
  id: string;
  name: string;
}

/** Who added a record and who last changed it. Null for the sample data. */
export interface AddedBy {
  created_by: UserRef | null;
  updated_by: UserRef | null;
}

export interface Organization extends AddedBy {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  contact_count: number;
  open_deal_count: number;
  open_pipeline_value: number;
}

export interface Contact extends AddedBy {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
}

export interface Deal extends AddedBy {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string | null;
  is_late: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  deals: Deal[];
}

export interface Activity extends AddedBy {
  kind: "activity";
  at: string;
  id: number;
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  follow_up_state: FollowUpState;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
}

export interface StageChange {
  kind: "stage_change";
  at: string;
  id: number;
  deal_id: number;
  deal_name: string;
  from_stage: Stage;
  to_stage: Stage;
}

export type TimelineItem = Activity | StageChange;

export type DeleteImpact = Record<string, number>;

export interface StageTotals {
  stage: Stage;
  count: number;
  value: number;
  expected: number;
}

export interface PipelineColumn extends StageTotals {
  deals: Deal[];
}

export interface Pipeline {
  today: string;
  board: { count: number; value: number; expected: number };
  columns: PipelineColumn[];
}

export interface Dashboard {
  today: string;
  headline: {
    revenue_12m: number;
    revenue_this_month: number;
    revenue_last_month: number;
    change_pct: number | null;
    open_value: number;
    open_count: number;
    open_expected: number;
    win_rate_pct: number | null;
    won_12m: number;
    lost_12m: number;
  };
  revenue_by_month: { month: string; revenue: number }[];
  won_count_by_month: { month: string; count: number }[];
  funnel: { stage: Stage; count: number; value: number }[];
  pipeline_by_stage: StageTotals[];
  follow_ups: { overdue: Activity[]; coming_up: Activity[] };
  recent_activity: TimelineItem[];
}

export interface FieldErrorItem {
  field: string | null;
  message: string;
}

/** Bodies sent to the API. Optional fields may be null to clear them. */
export interface OrganizationInput {
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
}

export interface ContactInput {
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  status: ContactStatus;
}

export interface DealInput {
  name: string;
  organization_id: number;
  main_contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
}

export interface ActivityInput {
  type: ActivityType;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  contact_id: number | null;
  deal_id: number | null;
  done: boolean;
}
