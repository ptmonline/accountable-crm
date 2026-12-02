# Spec: Deals

What the four kinds of record share (tables, deleting, validation, formats) is in `records.md`, and the pipeline board is in `pipeline.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

4. **Stage changes in the timeline** are their own kind of entry. They can't be edited or deleted, so the history stays honest, and they're deleted with their deal.
5. **Stage and probability changed in one save.** The probability the user typed wins. If only the stage changes, the deal takes the new stage's usual probability. The same goes for a close date typed in the same save as a move to Won or Lost: the typed date wins. The edit form sends only the fields that changed.
6. **Main contact.** The picker lists only contacts at the deal's organization. If the deal's organization changes, a main contact who doesn't belong to it is cleared. If a contact moves to another organization (or to none), they're cleared as main contact on deals at any other organization, and the contact form says so when the organization is changed.

## Fields

| Record | Field | Type | Required | Notes |
|---|---|---|---|---|
| Deal | name | text | yes | |
| | organization | link | yes | |
| | main contact | link | | Only contacts at the deal's organization |
| | stage | New, Qualified, Proposal, Negotiation, Won or Lost | yes | |
| | value | whole US dollars | yes | 0 or more |
| | probability | whole percent, 0 to 100 | yes | Set from the stage unless typed |
| | close date | date | | Expected while open, actual once Won or Lost |
| | position | number | yes | The card's place in its column. Not shown. |
| Stage change | deal | link | yes | Created by the app |
| | from stage, to stage | stage | yes | |
| | changed at | date and time | yes | |

Deals also have who added them and who last changed them (`records.md`). Stage changes don't record a user.

## Stage rules

- **Usual probability:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **Moving to a stage:** the deal's probability becomes the new stage's usual probability, unless the probability was also changed in the same save (decision 5).
- **Moving to Won or Lost:** the close date becomes today, unless one was typed in the same save (decision 5). It can be edited afterwards.
- **Created as Won or Lost:** a new deal in Won or Lost with no close date closes today, as a move to those stages does.
- **Moving out of Won or Lost:** the close date stays as it is. The user can edit it.
- **Every change of stage** writes a stage-change entry, "Moved from Proposal to Negotiation", whether the change came from the board or the edit form.
- **Late:** a deal is late when it's in an open stage (New to Negotiation) and its close date is before today.
- **Expected revenue:** value × probability. For a list of deals, it's the sum over those deals.

## Table

Columns: name, organization, main contact, stage, value, probability, expected revenue, close date. A late deal shows a "Late" badge (yellow text on black in light mode, black text on near-white in dark mode, with a clock icon) beside its close date, and its close date is in bold.

## Record page

Its details, organization and main contact as links, stage with a stage picker, value, probability, expected revenue and close date (with "Late" when late), and its timeline (`activities.md`). The details panel ends with who added the deal and who last changed it (`records.md`).
