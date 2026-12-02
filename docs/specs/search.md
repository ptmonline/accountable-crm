# Spec: Search

The search box in the top bar finds any organization, contact or deal. The tables keep their own search boxes (`records.md`). The look is under "Screens" in `design.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Behavior

- The search box sits on the left of the top bar on every page, with a search icon and the placeholder "Search organizations, contacts and deals".
- As you type, results appear in a dropdown under the box, after a short pause so not every keystroke is a request. Nothing shows while the box is empty or holds only spaces.
- **What matches:** the record's name contains the text typed, ignoring case. The text is matched as written: spaces at either end are ignored, and characters such as `%` and `_` have no special meaning. Search ignores case the same way on SQLite and on Postgres.
- **Results** come in three groups, in this order, each under its heading: Organizations, Contacts and Deals. Each group shows up to 5 matches: names that start with the text first, then the rest, each alphabetically. A group with no matches is left out.
- **Each result shows:**
  - an organization: its name and industry
  - a contact: their name and organization
  - a deal: its name, its organization and its stage badge
- The part of the name that matches is in bold.
- When nothing matches: "Nothing matches "acme"."
- **Keyboard:** the down and up arrows move through the results across the groups, wrapping from the last to the first and back, Enter opens the one highlighted (with none highlighted, Enter does nothing), and Escape closes the dropdown, then clears the box on a second press. Clicking a result opens it too. Opening a result closes the dropdown and clears the box.
- The dropdown closes when the box loses focus.
- While a new search loads, the previous results stay in the dropdown until the new ones arrive, so it doesn't flash shut as you type. They keep the bold of the text they answer, and the arrows and Enter skip them: only results for the text in the box can be highlighted and opened.
- It's an ARIA combobox named "Search" (the placeholder is only a hint): the box announces how many results there are, and each result its kind and name, such as "Contact, Maria Lopez, Northwind Traders".
- If the search fails, the dropdown says "Couldn't search. Try again." instead of the results.

## The endpoint

`GET /api/search?q=<text>` answers with the three groups, each a list of up to 5 records with what the dropdown shows. An empty `q` answers with three empty lists.
