# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it behaves and how it looks. It's the authority on the product. This file is a short summary of the whole product with an index, and the detail lives in one file per area in `docs/specs/`. Each change has its own intent and plan in `docs/changes/<branch name>/`, and a change that alters the product updates this file and the area files it affects in the same change. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand`), except for colors, which use the black, white and yellow palette in decision 2.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well, and feels sharp, modern and professional.

- **Users:** one salesperson, using it on their own computer every day. The rest of the sales team joins later.
- **Other systems:** none.
- **Running it:** one command starts it on Mac, Linux and Windows, with no internet connection needed once it's installed. Every change is kept across refreshes and restarts, and one command resets the data to the sample data.

## Scope

**In:** the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, activities with follow-ups, automatic stage-change entries, sample data, persistence in a local SQLite file, light and dark mode, and the three npm commands.

**Not in the product yet:**

- sign-in, accounts and more than one user
- following the computer's own dark mode setting
- a phone layout
- AI features
- email, calendar or phone integrations
- currencies other than US dollars
- reports beyond the dashboard
- tags and custom fields
- changing the pipeline stages
- importing and exporting data
- a record of who did what, and access from beyond the computer it runs on

## Areas

| File | Covers |
|---|---|
| [`specs/records.md`](specs/records.md) | What the four kinds of record share: common fields, the tables, deleting, validation and errors, money, numbers and dates |
| [`specs/organizations.md`](specs/organizations.md) | Organizations: fields, table and record page |
| [`specs/contacts.md`](specs/contacts.md) | Contacts: fields, table with status filter, and record page |
| [`specs/deals.md`](specs/deals.md) | Deals: fields, stages and stage rules, stage changes, the main contact, table and record page |
| [`specs/activities.md`](specs/activities.md) | Activities, follow-ups and the timeline |
| [`specs/pipeline.md`](specs/pipeline.md) | The pipeline board: columns, cards, drag and drop, positions and totals |
| [`specs/dashboard.md`](specs/dashboard.md) | The dashboard's figures, charts, follow-ups and recent activity |
| [`specs/theme.md`](specs/theme.md) | Light and dark mode: how the mode is chosen, kept and applied |
| [`specs/design.md`](specs/design.md) | The look: principles, chosen mockup, typography, colors, shapes, layout, screens and tone |
| [`specs/platform.md`](specs/platform.md) | Running it: persistence, the npm commands, sample data and working offline |
| [`specs/architecture.md`](specs/architecture.md) | Backend, API endpoints, frontend and tests |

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
| 9 | No internet | `specs/platform.md` |
| 10 | Sample data and the calendar | `specs/platform.md` |
| 11 | Dark mode flips black, not yellow | `specs/theme.md` |
| 12 | Light mode by default, remembered in the browser | `specs/theme.md` |
