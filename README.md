# Meeting Cost Calculator

A self-contained, static web page that makes the cost of a meeting visible.
Enter a few facts about a meeting and see its cost update live as you type —
per meeting, per attendee, annualized over a recurrence, and the cost of
waiting on a late start.

The tone is neutral and numbers-forward: the tool reports the cost and how it
is derived. It does not editorialize about whether a meeting is "expensive".

## Who it's for

Anyone scheduling or attending work meetings who wants to understand their
real cost — managers, individual contributors, and ops/finance folks. The tool
makes a usually-invisible cost visible so people can decide whether a meeting
is worth it; it does not make that decision for them.

## How to run / host

No build step, no backend, no external runtime dependencies. The calculator
works offline.

- **Run locally:** open `index.html` in any modern browser (double-click or
  `File > Open`). That's it.
- **Host it:** copy `index.html`, `styles.css`, and `app.js` to any static
  host (GitHub Pages, Netlify, S3, an internal file server, etc.). No
  server-side code is required.

### Host on GitHub Pages (automatic)

This repo includes a GitHub Actions workflow (`.github/workflows/deploy.yml`)
that builds and publishes the site to GitHub Pages on every push to the
default branch. To enable it:

1. Push the repo to GitHub (`git push -u origin main`).
2. In the repo, go to **Settings → Pages → Build and deployment**.
3. Set **Source** to **GitHub Actions** (not "Deploy from a branch").
4. The workflow runs on the next push and publishes the site at
   `https://<your-username>.github.io/<repo-name>/`.

Asset paths in `index.html` are relative (`styles.css`, `app.js`), so the site
works correctly at the project subpath without any base-URL configuration.

## Files

- `index.html` — semantic, accessible markup and default inputs.
- `styles.css` — calm typography, responsive two-column layout (stacks on
  mobile), accessible color contrast.
- `app.js` — a pure, DOM-free calculation engine plus the DOM wiring that
  renders live results. The engine is exposed as `window.MeetingCost` for
  testing and reuse.

## Inputs

| Field | Default | Notes |
| --- | --- | --- |
| Attendee count | 6 | Integer, `min=1`. |
| Fully-loaded hourly cost per attendee (USD) | 75 | Includes salary + benefits + payroll tax + overhead. See assumption below. |
| Duration (minutes) | 30 | Integer, `min=1`. |
| Recurring frequency | Weekly | one-off / daily / weekly / biweekly / monthly / quarterly. |
| Overhead cost per meeting (USD, optional) | 0 | Flat cost added once per meeting (room, catering, tooling, licenses). |
| Minutes waiting / late start (optional) | 0 | When > 0, a "Cost of waiting" row appears in results. |

## Outputs

All outputs are formatted as USD with thousands separators and 2 decimals.
Invalid or incomplete inputs show an em dash placeholder, never `NaN`.

- **Cost of this meeting** — per-minute cost × duration + overhead.
- **Cost per attendee** — cost of this meeting ÷ attendee count.
- **Annualized recurring cost** — cost of this meeting × occurrences per year.
- **Cost per minute** — attendee count × hourly cost ÷ 60.
- **Cost of waiting / late start** — cost per minute × minutes waited (shown
  only when minutes waiting > 0).

## Formula

In plain language: the fully-loaded hourly cost per attendee is multiplied by
the attendee count and the meeting length in hours, then the optional overhead
is added once per meeting. That per-meeting cost is annualized by multiplying
it by the recurrence's occurrences per year. Separately, the late-start/waiting
cost is the cost per minute multiplied by the minutes people waited.

```
costPerMinute      = attendeeCount × fullyLoadedHourlyRate ÷ 60
costOfThisMeeting  = costPerMinute × durationMinutes + overhead
costPerAttendee    = costOfThisMeeting ÷ attendeeCount
annualizedCost     = costOfThisMeeting × occurrencesPerYear
costOfWaiting      = costPerMinute × minutesWaited
```

## Recurrence → occurrences per year

| Frequency   | Occurrences per year |
| --- | --- |
| One-off     | 1 |
| Daily       | 260 (US workdays; ~52 weeks × 5 days) |
| Weekly      | 52 |
| Biweekly    | 26 |
| Monthly     | 12 |
| Quarterly   | 4 |

The "daily" choice uses **260 workdays** rather than 365 calendar days because
most recurring work meetings happen on working days. To use calendar days,
change `OCCURRENCES_PER_YEAR.daily` in `app.js` to 365 and update this table.

## Fully-loaded rate assumption

The default hourly cost is **USD 75 per attendee per hour**. This is a
fully-loaded figure (salary plus benefits, payroll tax, and overhead), not
take-home pay. As a rough reference: a USD 130,000 salary plus ~30% load for
benefits, payroll tax, and overhead divided by ~2,000 working hours per year
yields about USD 75/hour. Adjust to match your organization's actual cost.

## Accessibility

- All inputs have associated `<label for>` elements and `aria-describedby`
  help text where relevant.
- The results panel uses `aria-live="polite"` so screen-reader users hear
  updates as numbers change.
- Keyboard-navigable: every input and the `<details>` transparency note are
  reachable and operable without a mouse.
- A "Skip to results" link is provided.
- Color contrast targets WCAG AA.

## Known limitations / out of MVP scope

The following are intentionally **not** in the MVP (parked for later):

- Per-attendee itemized rates and named attendees (MVP uses a blended rate).
- Permalink / shareable URL encoding state in the query string.
- CSV export and print-friendly summary card.
- Currency selection, per-country currency and salary-standard switching, and
  role-based rate presets. (USD is the default for the MVP; per-country support
  is a planned follow-up, since compensation norms differ by country.)
- Calendar integrations, persistence, and org-wide dashboards.
- Backend, accounts, and analytics.

No data leaves the browser; there is no network usage at runtime.