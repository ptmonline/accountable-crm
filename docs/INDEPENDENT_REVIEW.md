# Independent review: `multi-user`

Read of the branch against `main` (commits through `9c79a85`), with the weight on code quality and readability. Line numbers are from that tree. The tests were not re-run.

The shape of the change is easy to follow. Sign-in is one backend (`frontend/src/auth/backends.ts`) with two implementations, the session sits above the app (`AuthProvider`, `AuthGate`), and who added a record is one helper (`backend/services/users.py`) that the services share. `backend/services/search.py` says why the match runs in Python. The theme split (`theme.ts` for the rules, `useTheme.ts` for sharing them) is the same kind of cut.

## Important

### The search dropdown can list another query’s rows

`frontend/src/search/useSearch.ts:27` keeps the previous response on screen while the next search is in flight (`placeholderData: keepPreviousData`). `SearchBox` treats `search.data` as the rows for the text that has settled:

```111:119:frontend/src/search/SearchBox.tsx
  const groups = useMemo(
    () => (search.data && !blank ? toGroups(search.data) : []),
    [search.data, blank],
  );
  const options = groups.flatMap((g) => g.options);
  const failed = search.isError;
  const showing =
    open && !blank && settled.trim() !== "" && (failed || !!search.data);
  const hasList = showing && !failed && options.length > 0;
```

`settled` is already the new text. The bold match and the “Nothing matches …” line use that text (`query={settled}`), while `groups` can still be the previous response. Arrow keys and Enter then move through and open those rows. The list should be empty, or the previous list should stay tied to the previous text, until the response for `settled` arrives. `isPlaceholderData` is the signal that the data belongs to another query; nothing in the box reads it.

## Readability

### The session update is hard to follow on a first read

`frontend/src/auth/session.tsx` is the densest new file. `follow` (lines 69–77) returns a state updater, and the call sites pass that straight to `setState` (`setState(follow(user))` at lines 97 and 132, and again from `signIn`). The name reads like “apply this user”, so the extra function is easy to miss, and the return type is left to inference.

`useSetup` (lines 112–144) then folds four jobs into one effect: load the config, connect the API client, restore a stored session, and cancel all of that on unmount. `signIn` (lines 150–165) has a second path that loads and installs the same setup when the first load failed. Each path is commented, and the cancellation flag is correct, but a reader has to hold both paths and the module-level `connectAuth` side effect (`client.ts`) to see when the token is attached. Naming the updater (`sessionUpdate(user)`) and giving the restore its own function would make the effect a sequence instead of a knot.

### The search box hides which query is on screen

The bug above is the same readability problem. `blank` is the input, `settled` is the debounced text, and `search.data` is whatever the query cache last held. Those three are combined into `showing` and `hasList` in one block (lines 110–119), with no name for “rows that belong to `settled`”. The keyboard handler then indexes into `options` with `active` (line 143), while `Result` recovers that index with `options.indexOf(option)` (`SearchBox.tsx:258`). The flat index and the grouped render are the same list, but the lookup makes the reader prove it.

`SearchBox` itself (lines 100–205) is one function for the query, the open state, the keyboard and the layout. `Dropdown` and `Result` are already split out; the derived flags are the part that still needs a name.

## Nits

1. **Theme rules written twice.** `frontend/index.html:13-29` and `savedChoice` / `modeFor` in `frontend/src/lib/theme.ts:19-52` both turn a stored value into light or dark, including the “anything else means System” rule. The script has to run before React, and the comment names `THEME_KEY`, but a change to the rule has to be made in both places.
2. **The user memo outlives the database it describes.** `backend/auth.py:91-102` skips the upsert when `_stored` already holds that user for that `DATABASE_URL`. `db.dispose_engines()` drops the engines and does not clear `_stored`. Tests avoid this because each one gets a new file URL. A later test, or a running process whose file was replaced at the same URL, would skip the insert and then fail the foreign key on `created_by`.
3. **Prefix ranking is a negated boolean.** `backend/services/search.py:36-38` sorts with `(not name.startswith(wanted), name, record["id"])`. `_best` says names that start with the text come first; the `not` is what makes that true, and it is the only part of the tuple with no name.
4. **A key handler that never runs.** `SearchBox.tsx:295-297` handles Enter on each option. The option is `tabIndex={-1}` and the comment above it says focus stays in the box, where `onKeyDown` on the input already opens the active row (lines 142–146).
5. **Two clears of the sign-in error.** `SignInPage.tsx:57-58` calls `setFailure(null)` and then `setFailure` with the result of `signIn`. The second call already clears the message on success.
