# Spec: Activities and the timeline

What the four kinds of record share (deleting, validation, formats) is in `records.md`, and stage changes are in `deals.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Fields

| Record | Field | Type | Required | Notes |
|---|---|---|---|---|
| Activity | type | note, call or email | yes | |
| | contact | link | one of the two | |
| | deal | link | one of the two | |
| | description | long text | yes | |
| | occurred at | date and time | yes | Defaults to now |
| | follow-up date | date | | |
| | done | yes or no | | Only meaningful with a follow-up date |

Activities also have who added them and who last changed them (`records.md`).

## Timeline and activities

- A contact's and a deal's pages have a timeline of activities and stage changes, newest first by when they happened.
- A contact's timeline shows its activities. A deal's timeline shows its activities and its stage changes.
- An activity linked to both a contact and a deal shows on both timelines, with a link to the other record.
- "Log activity" sits at the top of the timeline. Its form has the type, description, when it happened (defaulting to now), an optional follow-up date, and the other link, which is optional. On a deal, the contact picker suggests the deal's organization's contacts first.
- Each activity shows who added it beside when it happened, such as "Call · 12 Mar 2026, 14:30 · Added by Maria Lopez", or "Added by Sample data" for the sample data.
- Each activity has Edit and Delete, for anyone signed in, whoever added it. An activity with a follow-up date has a "Done" checkbox.
- Stage-change entries show "Moved from Proposal to Negotiation" with the date. They have no Edit or Delete (decision 4).
