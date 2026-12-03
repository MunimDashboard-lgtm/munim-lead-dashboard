# Munim — Lead Marketing & Sales Dashboard

Live dashboard: **https://munimdashboard-lgtm.github.io/munim-lead-dashboard/**

Open to anyone with the link — no GitHub account, no login.

A single-page dashboard over the monthly lead export. No server, no build step,
nothing to run. The page reads the data itself every time it loads.

| File | What it is |
|---|---|
| `index.html` | the page: layout, styles, section shells |
| `app.js` | all logic — filters, compare, charts, tables |
| `loader.js` | reads the feed spreadsheet, applies the rules, builds the cross-tabs |

`RefreshDashboard.gs` is the older Apps Script route. It is kept for reference only
and is **not used** — no GitHub token and no script setup are needed any more.

## How the data gets here

1. **Raw data sheet** (private — holds names, emails, phone numbers)
   `Munim — Lead Raw Data (month-wise dashboard input)`
   One tab per month, named `OCT'26`, `NOV'26`, … Paste the export into the tab.

2. **Feed sheet** (link-viewable — no personal data)
   `Munim — Dashboard Feed (auto, no personal data)`
   A single formula pulls ten columns out of every month tab: month, source, stage,
   workflow, owner, onboard date, registered status, state, city, campaign.
   Names, emails, phone numbers, addresses, company names and remarks are never
   copied into it.

3. **This dashboard** fetches the feed on every page load and rebuilds its figures.

**So the whole refresh procedure is: paste a month into the raw sheet, reload the
dashboard.** Nothing else.

## Rules applied on every load

**Excluded entirely**
- lead stage `IPT moved`, `FST moved`
- lead source `FST CREATED LEAD`
- lead workflow `Renewal GST`

**Stage groups**
- **Sales stage** — one bucket: Verify Payment + Unverified Payment + Verified + Unverified Customer + Success
- **Potential** — Qualified Lead + Demo Scheduled + Demo Done + Negotiation
- **Contacted** — Connected
- **New** — Lead
- **Untouched** — Not Connected
- **Churn** — one number; click to split into its four reasons

Cities with fewer than 8 leads are grouped as *Other cities*. A month whose last
recorded lead date falls before the end of that month is flagged *partial*.
Months appear in the filter only once they contain data.

## Dashboard controls

- Sections are click-to-open; **Expand all** opens everything.
- Multi-select **Month**, **Lead source** and **Lead stage**; single-select Workflow, Campaign, State.
- Tick two or more of month / source / stage, pick **Compare by** in the nav row, then
  **⇄ Compare** on any section — side-by-side with best, worst, total and spread.
- **Month comparison** has its own two-month picker plus by-source, by-campaign and
  by-lead-stage month-on-month tables.

## Known gap

`Plan Name` and `Plan Amount` are empty in the source export, so there is no revenue
anywhere in this dashboard — every figure is a lead count. Populate those two columns
and value can be added to the Sales stage section.

## If the dashboard shows no data

The page will say so at the top. Check that the feed sheet is still shared as
*Anyone with the link — Viewer*, and that the month tab is named in the
`MON'YY` form, e.g. `NOV'26`.
