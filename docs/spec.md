# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it behaves and how it looks. It's the authority on the product. This file is a short summary of the whole product with an index, and the detail lives in one file per area in `docs/specs/`. Each change has its own intent and plan in `docs/changes/<branch name>/`, and a change that alters the product updates this file and the area files it affects in the same change. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`), except for colors, which use the black, white and yellow palette in decision 2.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for a small team, shared on the web: a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

- **Users:** a small sales team. Everyone signs in with an email and password and works on the same organizations, contacts and deals, and each record shows who added it. People are added in Supabase's dashboard; there's no sign-up page.
- **Other systems:** Supabase, for the database (Postgres) and sign-in, and Render, which runs the app on the web.
- **Running it:** Render runs it as one web service at its onrender.com address. On a computer, one command starts it on Mac, Linux and Windows, against Supabase, so it needs an internet connection. The tests need neither Supabase nor the internet. Every change is kept across refreshes and restarts, and one command resets the data to the sample data.

## Scope

**In:** sign-in with an email and password, the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record with who added and last changed each, activities with follow-ups, automatic stage-change entries, search across organizations, contacts and deals, a user menu with the theme (light, dark or system) and signing out, sample data, persistence in Postgres on Supabase, the npm commands, and deployment to Render.

**Not in the product yet:**

- roles and permissions: everyone can do everything
- a sign-up page, a password reset, and signing in with Google or a magic link
- a full history of who changed what: only who added a record and who last changed it are kept
- live updates: changes by someone else show up when a page is opened again or the window regains focus
- a phone layout
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags and custom fields
- changing the pipeline stages
- importing and exporting data

## Areas

| File | Covers |
|---|---|
| [`specs/access.md`](specs/access.md) | Signing in and out, sessions, users and their names, the user menu, and who added and changed each record |
| [`specs/records.md`](specs/records.md) | What the four kinds of record share: common fields (including who added and changed it), the tables, record pages, deleting, validation and errors, money, numbers and dates |
| [`specs/organizations.md`](specs/organizations.md) | Organizations: fields, table and record page |
| [`specs/contacts.md`](specs/contacts.md) | Contacts: fields, table with status filter, and record page |
| [`specs/deals.md`](specs/deals.md) | Deals: fields, stages and stage rules, stage changes, the main contact, table and record page |
| [`specs/activities.md`](specs/activities.md) | Activities, follow-ups and the timeline |
| [`specs/pipeline.md`](specs/pipeline.md) | The pipeline board: columns, cards, drag and drop, positions and totals |
| [`specs/search.md`](specs/search.md) | The search box in the top bar |
| [`specs/dashboard.md`](specs/dashboard.md) | The dashboard's figures, charts, follow-ups and recent activity |
| [`specs/theme.md`](specs/theme.md) | Light, dark and system: how the theme is chosen in the user menu, kept and applied |
| [`specs/design.md`](specs/design.md) | The look: principles, chosen mockup, typography, colors, shapes, layout, screens and tone |
| [`specs/platform.md`](specs/platform.md) | Running it: settings, persistence, migrations, the npm commands, sample data and deploying to Render |
| [`specs/architecture.md`](specs/architecture.md) | Backend, sign-in checks, API endpoints, frontend and tests |

## Decisions

These are settled choices about how the product behaves. Each keeps its number across the whole spec, and its full text is in the area file named here.

| # | Decision | In |
|---|---|---|
| 1 | Brand source | `specs/design.md` |
| 2 | Colors: black, white and yellow (an experiment) | `specs/design.md` |
| 3 | Stage colors | `specs/design.md` |
| 4 | Stage changes in the timeline | `specs/deals.md` |
| 5 | Stage and probability changed in one save | `specs/deals.md` |
| 6 | Main contact | `specs/deals.md` |
| 7 | Board totals | `specs/pipeline.md` |
| 8 | Dates | `specs/records.md` |
| 9 | Bundled fonts | `specs/platform.md` |
| 10 | Sample data and the calendar | `specs/platform.md` |
| 11 | Dark mode flips black, not yellow | `specs/theme.md` |
| 12 | System by default, remembered in the browser | `specs/theme.md` |
| 13 | One shared workspace | `specs/access.md` |
| 14 | The user comes from the token | `specs/access.md` |
| 15 | Names come from Supabase | `specs/access.md` |
| 16 | Tests sign in without Supabase | `specs/access.md` |
