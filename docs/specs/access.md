# Spec: Access

Signing in and out, who the users are, the user menu, and how the app records who added and changed each record. The theme items in the menu are in `theme.md`, and the look of the sign-in screen, the top bar and the menu is under "Screens" in `design.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

13. **One shared workspace.** Everyone who can sign in sees and changes the same organizations, contacts, deals and activities. There are no roles or permissions: everyone can do everything, including deleting. When two people change the same record, the last save wins.
14. **The user comes from the token.** The browser signs in with Supabase Auth and sends its access token with every API request. The backend checks the token on every request (its signature, its issuer and that it hasn't expired) and takes the user from it. It never takes the user from anything else in the request, such as a field in the body.
15. **Names come from Supabase.** Each user's display name is set in Supabase, in the user's metadata under `display_name`, and reaches the app inside the token. A user with no display name is shown by their email. The app keeps its own copy of each user's id, name and email, refreshed whenever that user makes a request, so it can name people who aren't signed in. A name changed in Supabase shows in the app after that person's next sign-in or token refresh.
16. **Tests sign in without Supabase.** The end-to-end tests, the unit tests and ui-check sign in as made-up users through a test sign-in that the backend provides itself. It works only when the database is a SQLite file, so it can never be turned on against Supabase, and the backend refuses to start if it's asked to. No real password and no secret is needed, and CI has none.

## Signing in

- Signed out, every page shows the sign-in screen, at whatever address was asked for. After signing in, that page opens.
- The sign-in screen has the Accountable wordmark and tagline, Email and Password fields, and a "Sign in" button. Both fields are required: "Enter your email" and "Enter your password".
- A wrong email or password says "That email and password don't match." under the form, without saying which one was wrong.
- If Supabase can't be reached, the form says "Couldn't reach the sign-in service. Check your connection and try again."
- There's no sign-up, password reset or other way to sign in. Under the form a line says "No account? Ask whoever runs Accountable to add you."
- People are added, and their display names set, in Supabase's dashboard. Sign-ups are turned off there.

## Sessions

- The browser keeps the session, so a reload, a new tab or a restart stays signed in until the user signs out or the session ends. The browser refreshes the token before it runs out.
- If the API refuses a request because the session has ended, the app shows the sign-in screen with "Your session has ended. Sign in again." under the "Sign in" button, where a failed sign-in's message goes. Unsaved form input is lost.
- Signing out ends the session in the browser and on Supabase, clears every record the app was holding in memory, and shows the sign-in screen. The theme choice stays (`theme.md`).
- Every API route refuses a request with no valid token, answering 401 with "Sign in to continue". The only routes open without a token are `GET /api/health`, which Render uses to check the app is up, `GET /api/auth/config`, which tells the sign-in screen how to reach Supabase, and, only when the test sign-in is on (decision 16), `POST /api/auth/test-sign-in`.

## The top bar and the user menu

- A top bar runs across the main area, beside the sidebar, on every page: the search box (`search.md`) on the left and the user's initials on the right.
- **Initials:** the first letter of the first and last words of the display name, such as "ML" for "Maria Lopez", or the one letter of a one-word name. With no display name, the first letter of the email. Always in capitals.
- Clicking the initials, or Enter or Space on them, opens the menu. From top to bottom:
  - the user's display name and email, as text, not a menu item; with no display name, just the email
  - "Theme", with three choices, Light, Dark and System, the current one checked (`theme.md`)
  - "Sign out"
- The menu is a real menu for keyboards and screen readers: the arrow keys move through it, Escape closes it, and the button announces "Account menu for Maria Lopez", or the email when there's no display name. Picking a theme or "Sign out" closes the menu.

## Who added and changed each record

- Each organization, contact, deal and activity records who added it and who last changed it, alongside the created and updated times it already had.
- **Who added it** is the signed-in user who created it. **Who last changed it** is the user whose save last changed it: an edit, a drag on the board, marking a follow-up done, or a change the app made because of what they did, such as a main contact cleared when a contact moved to another organization (decision 6), or a link cleared by a delete. A delete marks every record whose link it clears as last changed by the person who deleted: the contacts of a deleted organization, the deals whose main contact was a deleted contact, the activities of a deleted contact, and the activities of a deleted deal (including the deals deleted with their organization). Renumbering the positions in a pipeline column isn't a change to those deals.
- A new record's "last changed" is its creator and its created time.
- Records from the sample data have no user. They show "Sample data" as who added them, until someone changes them.
- Where it shows: in the details panel of every record page (`records.md`), and on every activity in the timeline (`activities.md`). Stage-change entries don't record a user.
- A user deleted in Supabase keeps their name on the records they added, from the app's own copy (decision 15).
