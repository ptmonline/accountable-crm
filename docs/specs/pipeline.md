# Spec: Pipeline

The stage rules are in `deals.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Decisions

7. **Board totals.** The board's header counts open deals only (New to Negotiation). The Won and Lost columns still show their own totals.

## The board

- Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost.
- A card shows the deal's name, organization, value, probability and close date. A late card turns black (near-white in dark mode), with a "Late" badge (black text on yellow, with a clock icon) and its close date in bold.
- Clicking a card opens the deal's page.
- **Drag between columns:** the deal changes stage and takes that stage's probability. Moving to Won or Lost sets the close date to today. A stage-change entry is written.
- **Drag within a column:** the card moves to where it was dropped. It can be dropped anywhere, including above or below other cards, and it stays there after a refresh.
- **Optimistic update:** the card moves, and the totals change, as soon as it's dropped. If the save fails, the card goes back and a message says so.
- **Others' changes:** cards moved by someone else show up when the board is opened again or the window regains focus. If two people move the same card, the last move wins (decision 13).
- **Totals:** the board's header shows the count, total value and expected revenue of the open deals. Each column's header shows its count, total value and expected revenue.
- **Add a deal in a column:** an "Add deal" button at the foot of each column opens the deal form at that stage. The new card goes at the bottom of the column.
- **Drop target:** the column under the pointer, including the empty space below its cards, so a card dropped below the last card lands in that column.
- Drag also works with the keyboard: space picks up a card, each arrow press moves it to the next drop target, and space drops it. Enter opens the deal.

## Positions

Each deal has a `position` within its stage. A drop sends the deal's new stage and the ids of the cards above and below where it landed, and the backend sets a position between theirs. Positions are fractional numbers. When the gap between two positions gets too small, the backend renumbers that column. Cards are ordered by position, and only by position.
