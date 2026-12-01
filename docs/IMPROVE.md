# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and the "What changed during the build" section of the change's `plan.md`. To tell whether a mistake has happened before, read the earlier "Review of" sections in `docs/STATUS.md` and the notes in `docs/REVIEW.md`.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date.
4. Add a "Review of the <branch> branch" section to `docs/STATUS.md` with the findings, how each was fixed, and the harness changes made here, so the next round can tell what has happened before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
