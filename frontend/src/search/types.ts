import type { Stage } from "../lib/stages";

/** What `GET /api/search?q=` answers: up to 5 matches in each group. */
export interface SearchResults {
  organizations: SearchOrganization[];
  contacts: SearchContact[];
  deals: SearchDeal[];
}

export interface SearchOrganization {
  id: number;
  name: string;
  industry: string | null;
}

export interface SearchContact {
  id: number;
  name: string;
  organization_name: string | null;
}

export interface SearchDeal {
  id: number;
  name: string;
  organization_name: string | null;
  stage: Stage;
}
