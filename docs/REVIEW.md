# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` for the areas it touches, and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Described by the spec:** flag any code whose behavior neither `docs/spec.md` nor an area file in `docs/specs/` describes.
- **Spec kept up to date:** flag an area file the change should have updated and didn't, a new area with no file of its own or no row in `docs/spec.md`'s index, an index in `docs/spec.md` (areas or decisions) that no longer matches the area files, and a decision whose number changed.
- **Follows STANDARDS.md:** the change follows the coding standards in `docs/STANDARDS.md`. In particular, flag tests that pin exact color values, token names or the page's structure (such as a parent locator) instead of what the user gets: this has happened on two changes. Also flag code that only tests call, and comments the change has made untrue.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
