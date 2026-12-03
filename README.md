# Munim — Lead Marketing & Sales Dashboard

Live dashboard: **https://USERNAME.github.io/REPO/**

A single-page dashboard over the monthly lead export. No server, no build step —
three static files that GitHub Pages serves directly.

| File | What it is |
|---|---|
| `index.html` | the page: layout, styles, section shells |
| `app.js` | all logic — filters, compare, charts, tables |
| `data.js` | the data, as compact dictionary-encoded cross-tabs |

Only `data.js` changes between refreshes.

## Refreshing the data

`RefreshDashboard.gs` lives in the Google Sheet (Extensions → Apps Script). It reads
every month tab, applies the rules below, and commits a new `data.js` here. Pages
redeploys within about a minute.

Paste a month into its tab → **Dashboard → Refresh dashboard now** → done.

## Rules applied to every refresh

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
