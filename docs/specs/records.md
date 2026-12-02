# Spec: Records

What organizations, contacts, deals and activities share. Each kind of record's own fields, table columns and page are in its own file: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`. Who added and changed a record, and why, is in `access.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

8. **Dates.** "Today", "late" and "overdue" use the date where the backend runs: the computer's local date when it runs on a computer, and the time zone set for the service (the `TZ` setting) on Render. Follow-up dates and close dates have no time. Activities record a date and time.

## Common fields

Every record also has an id, a created time and an updated time.

Organizations, contacts, deals and activities also have:

| Field | Type | Required | Notes |
|---|---|---|---|
| added by | user | | The user who created it. Empty for the sample data, shown as "Sample data". |
| last changed by | user | | The user whose save last changed it. Set to who added it when it's created. |

The backend sets both from the signed-in user (decision 14). A request can't set them, and the API ignores them if they're sent.

## Tables

Organizations, Contacts and Deals each have a table with:

- a search box that matches any text column as you type, ignoring case
- sorting by clicking a column heading: ascending, then descending, then off
- an "Add" button that opens a form in a side panel
- edit and delete on each row, in an actions menu at the row's end
- a click on the row (outside the actions) to open the record's page
- a row count below the table, such as "28 deals"
- an empty state when nothing matches: "No deals match "acme"."

All records load into the table at once, and searching and sorting happen in the browser. That's fine at today's size of hundreds of records.

## Record pages

Every record page's details panel ends with who added the record and who last changed it, each with the date: "Added by Maria Lopez, 12 Mar 2026" and "Last changed by Sam Okafor, 27 Nov 2026". When nobody has changed it since it was added, only the first line shows. Sample data shows "Added by Sample data", with the date the sample data was loaded.

## Deleting

Deleting always asks first. The dialog names the record and says, with counts, what happens to linked records. For example: "Delete Northwind Traders? Its 4 contacts will be kept with no organization. Its 3 deals and 11 activities linked only to them will be deleted."

| Deleting | Contacts | Deals | Activities | Stage changes |
|---|---|---|---|---|
| Organization | Kept, organization cleared | Deleted | Those linked only to its deals are deleted. Those also linked to a contact stay with the contact, without the deal. | Of its deals, deleted |
| Contact | | Kept, main contact cleared | Those linked only to the contact are deleted. Those also linked to a deal stay on the deal. | |
| Deal | | | Those linked only to the deal are deleted. Those also linked to a contact stay on the contact. | Deleted |
| Activity | | | That activity only | |

A delete happens in one database transaction. Anyone signed in can delete any record (decision 13).

## Validation and errors

- Forms check required fields and formats before saving and show the message under the field, such as "Enter a name".
- The backend checks the same rules and answers 422 with the field and message, which the form shows the same way.
- A failed request shows a short message in a toast at the bottom right, such as "Couldn't save the deal. Try again."
- A request refused because the session ended shows the sign-in screen instead of a toast (`access.md`).
- A record someone else deleted answers 404, and its page shows the not-found page.
- Nothing throws an uncaught error in the browser's console in normal use.

## Money, numbers and dates

- Money is always shown with its currency, as `US$ 48,500` in tables and cards. Large figures on the dashboard tiles may be shortened to `US$ 1.2M`, with the full value in a tooltip.
- Values are whole dollars, stored as integers.
- Numbers, money and dates use JetBrains Mono, with tabular figures so columns line up.
- Dates show as `12 Mar 2026`, and dates and times as `12 Mar 2026, 14:30`.
