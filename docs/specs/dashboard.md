# Spec: Dashboard

The dashboard's look is under "Screens" in `design.md`. Decision numbers run across the whole spec, and `docs/spec.md` lists where each one lives.

## Contents

From top to bottom:

1. **Headline figures:**
   - revenue won over the past 12 months (US$), the largest figure on the page
   - revenue won this month (US$), with the change from last month
   - open pipeline value (US$) with the open deal count
   - expected revenue of open deals (US$)
   - win rate over the past 12 months: won ÷ (won + lost), by count
2. **Revenue won by month:** a line chart of revenue won per month for the past 12 months, by close date. It sits with the first two figures, as one panel.
3. **Deals won by month:** a bar chart of the number of deals won per month for the past 12 months.
4. **Sales funnel:** one horizontal band per open stage plus Won, in stage order, sized by the total value in that stage. Each band shows its stage, deal count and value. The Won band counts deals won in the past 12 months, like the headline figure. Lost isn't part of the funnel.
5. **Pipeline by stage:** a stacked bar of the open pipeline's value by stage, with expected revenue beside it.
6. **Follow-ups:** open follow-ups (not done) in two groups, Overdue (before today, each date in a black "Overdue" badge with yellow text) and Coming up (today and the next 14 days). Each row shows the date, the activity, and the contact or deal as a link, with a "Done" checkbox that removes it from the list.
7. **Recent activity:** the 10 newest activities and stage changes across all records, each with its record as a link.

The figures come from the backend, which works them out from the database on every request. The dashboard reloads its figures when it's opened, so a deal marked Won or a new follow-up shows up there next time.
