# Service usage

[Open the dashboard](https://service-usage-dashboard.pages.dev/)

Run `node server.js` with Node 20+ and open [localhost:3000](http://localhost:3000).
Run `node --test` for the ten tests. No install or build step.

## Morning review

The page opens on 24–30 Oct 2026 vs 17–23 Oct. Apply a service and inclusive dates
to change the view. Search filters the table only. Each headline compares with the
equally long period immediately before it. If that starts before 1 Oct, the page
shows “no earlier data”.

- **Error rate** measures reliability. Divide total errors by total requests.
  Changes use percentage points (pp). Search rose from 0.84% to 2.70%.
- **Median daily p95** tracks typical slow-request latency. Take the median of
  available service-day p95s. A true combined p95 would require request-level data.
  Comparisons require at least 5/7 coverage per service in both windows.
- **Cost per day** tracks spend without making a missing day look like savings.
  Sum cents per service and divide by days with valid cost. Add those daily averages
  for all services. If a service has no cost data, the combined cost is unavailable.

**Needs attention** checks each service over the seven days ending on the selected
end date vs the seven before. Flag error rate up at least 50% **and** 0.10 pp,
or median daily p95 up at least 25%. Each signal needs five valid days in each
week. From zero, use the absolute error threshold or any positive latency.

## Data notes

`src/clean.js` keeps 239 of 241 rows. The issue list uses one-based input row numbers.

- **3 cleaned**. Keep other fields when p95 is null (media-resize 5 Oct, auth-api
  15 Oct) or cost is negative (search −$130.28 on 9 Oct). Omit only that reading.
- **2 dropped**. Remove the exact payments-api duplicate on 12 Oct. On 19 Oct,
  `Payments-API` conflicts with an existing `payments-api` row. It occupies
  web-gateway’s usual slot between media-resize and ledger. Its 46 ms, 588,035
  requests and $147.03 fit web-gateway, but the identity is uncertain. Exclude it
  and report the web-gateway gap (6 of 7 days), without filling it.
- **Ordering**. Sort by date and service. The 25 Oct ledger row followed 26 Oct rows.

GET `/api/services` lists names. GET `/api/usage` (all days) and `/api/summary`
(latest week) accept `?service=search&from=2026-10-17&to=2026-10-23`.
GET `/api/issues` returns the full cleaning log.

The local Node server and Cloudflare Pages Function share the same API in `src/api.js`.

With more time, I’d refine the mobile layout and add separate charts for error rate, latency and daily cost so the team can see when a change began.
