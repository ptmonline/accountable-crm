# Spec: Organizations

What the four kinds of record share (tables, deleting, validation, formats) is in `records.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Fields

| Record | Field | Type | Required | Notes |
|---|---|---|---|---|
| Organization | name | text | yes | |
| | website | text | | Shown as a link that opens in a new tab |
| | industry | text | | Free text, with existing values offered as suggestions |
| | notes | long text | | |

## Table

Columns: name, industry, website, contacts (count), open deals (count), open pipeline (US$).

## Record page

Its details with Edit and Delete, a contacts list, and a deals list with stage, value and close date. Each item links to its own page. "Add contact" and "Add deal" open forms with the organization already filled in. The details panel ends with who added the organization and who last changed it (`records.md`).
