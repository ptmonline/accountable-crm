# Spec: Contacts

What the four kinds of record share (tables, deleting, validation, formats) is in `records.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives. How a contact's organization affects deals' main contact is decision 6, in `deals.md`.

## Fields

| Record | Field | Type | Required | Notes |
|---|---|---|---|---|
| Contact | name | text | yes | |
| | email | text | | Checked for a valid address if filled in |
| | phone | text | | |
| | job title | text | | |
| | organization | link | | |
| | status | lead, qualified or customer | yes | New contacts default to lead |

## Table

Columns: name, job title, organization, status, email, phone. Above the table: status filter chips for All, Lead, Qualified and Customer, each with its count.

## Record page

Its details, its organization as a link, its deals as main contact, and its timeline (`activities.md`). The details panel ends with who added the contact and who last changed it (`records.md`).
