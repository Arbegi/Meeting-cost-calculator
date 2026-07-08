# Project Brief: Meeting Cost Calculator

## 1. State of the repository

The working directory `/home/bgc/Workspaces/meeting_calculator/` is a blank slate. There is no git repository initialized, no source files, no README, and no chosen tech stack. Only a `.claude/` configuration directory exists. This brief defines the plan from zero.

**Assumption (tech stack):** The MVP ships as a self-contained static web page (HTML + CSS + vanilla JS, no build step). Rationale: the user wants a tool to host/share on a website that makes meeting costs clear; a static page is the cheapest path to something hostable, embeddable, and shareable, with zero backend complexity. This assumption should be confirmed with the user before build agents invest in a richer stack.

---

## 2. Product vision

**What it is:** A web page that lets someone enter a few facts about a meeting and immediately see what that meeting actually costs — per meeting, per attendee, and over time if it recurs. The goal is *clarity*: make a usually-invisible cost visible and easy to understand, so people can decide whether a meeting is worth it.

**Who it's for:** Anyone scheduling or attending work meetings who wants to understand their real cost — managers, ICs, ops/finance folks.

**Core jobs to be done:**
- "How much does this one meeting cost me/my org?"
- "If this meeting repeats weekly/monthly, what's it costing us per year?"
- "How much are we burning when the meeting starts late or runs over?"
- "What's the per-attendee share?" (so people can see whose time is most expensive / whether the right people are in the room)

### Inputs (core)
- **Attendees:** count, plus optional per-attendee or blended hourly cost (compensation). Support a simple "blended rate" default and an "itemized attendees" mode.
- **Meeting duration:** length in minutes (or start + end times).
- **Recurring frequency:** one-off, daily, weekly, biweekly, monthly, quarterly (drives annualized cost).
- **Overhead / venue cost:** optional flat cost per meeting (room booking, catering, tooling/licenses, etc.).

### Outputs (core)
- **Cost of this meeting** (total).
- **Cost per attendee** (total / attendee count).
- **Annualized recurring cost** (total × occurrences per year, given frequency).
- **Cost of waiting / late start:** cost-per-minute × minutes lost, to surface the "tax" of people waiting on a late joiner.

### Outputs (nice-to-haves)
- Cost-of-overrun (running long past scheduled end).
- Shareable link / permalink encoding the inputs (so a manager can send "here's what our standup costs").
- CSV export of the cost breakdown.
- Print-friendly summary card.
- Currency selection.
- "Role-based" blended rate presets (e.g., engineering, sales, exec).

---

## 3. MVP scope vs. nice-to-haves

### MVP (ship first)
1. Single static page: `index.html`, `styles.css`, `app.js` — no build, no backend, no deps.
2. Inputs: attendee count, blended hourly rate (with editable default), duration (minutes), recurring frequency (one-off / weekly / biweekly / monthly / quarterly / daily), optional flat overhead cost.
3. Live calculation as the user types (no submit button needed — instant feedback reinforces "clarity").
4. Outputs: per-meeting total, cost per attendee, annualized recurring cost, cost-per-minute (enables the waiting-cost readout).
5. Late-start cost: a small input for "minutes people waited" → shows the wasted cost. This is the highest-value clarity lever and stays in MVP.
6. Clear, plain-language labels and a short "how this is calculated" note, so the number is trustworthy, not a black box.
7. Responsive, accessible (semantic HTML, labels for inputs, keyboard-navigable), works offline (no external CDNs required for the calculator to function).

### Explicitly out of MVP (nice-to-haves, parked)
- Per-attendee itemized rates / named attendees (use blended rate for MVP).
- Permalink / shareable URL encoding state.
- CSV export, print card, currency switching beyond a single default.
- Role-based rate presets, integrations with calendar tools, persisted history, org-wide dashboards.
- Backend, accounts, analytics.

**Scope guardrail:** The user's core need is *clarity*, not breadth. If a feature doesn't make the cost clearer for a single meeting, it's out of MVP.

---

## 4. Prioritized work items (for build agents)

Ordered for the chain feature-planner → code-generator → code-reviewer → docs-writer. Each item is sized to be pickable as one ticket.

### P0 — Foundation
- **[MVP-01] Scaffold static site.** Create `index.html`, `styles.css`, `app.js` in the repo root. Add a minimal README with how to run (open `index.html` in a browser) and that the stack is static HTML/CSS/JS by design. Initialize git repo and an initial commit. *Acceptance: page loads and shows a heading; README explains the stack and how to run; `git init` done.*
- **[MVP-02] Build the input form (UI).** Semantic, accessible form with labeled fields: attendee count (number), fully-loaded hourly cost per attendee (number, USD-prefixed, with a short help text/tooltip noting it includes benefits + payroll tax + overhead), duration in minutes (number), recurring frequency (select: one-off / daily / weekly / biweekly / monthly / quarterly), overhead cost (number, optional, USD), minutes-waiting / late start (number, optional). Use `<label>` + `for`, sensible defaults, `min`/`step` on numeric fields. *Acceptance: all MVP fields render, are keyboard-navigable, and are labeled for screen readers.*
- **[MVP-03] Layout & base styling.** Clean, readable layout: form on the left, live results on the right (stacks on mobile). Calm typography, generous spacing, accessible color contrast. No framework. *Acceptance: usable and legible at mobile and desktop widths; results panel is visually distinct from inputs.*

### P0 — Core logic
- **[MVP-04] Cost calculation engine (pure functions).** Pure JS functions with no DOM access: `costPerMinute(attendeeCount, blendedHourlyRate)`, `meetingCost(...)`, `annualizedCost(meetingCost, frequency)`, `lateStartCost(costPerMinute, minutesWaited)`, `costPerAttendee(meetingCost, attendeeCount)`. Unit-testable in isolation. *Acceptance: functions exist, are pure, and produce correct results for sample inputs (document 2-3 worked examples in comments/tests).*
- **[MVP-05] Wire form to engine with live updates.** On any input change, read values, call the engine, and render results into the results panel in real time. Handle empty/invalid inputs gracefully (show nothing or a gentle placeholder, never NaN). *Acceptance: typing changes the displayed cost immediately with no errors for empty fields.*
- **[MVP-06] Results panel content.** Show: per-meeting total, cost per attendee, annualized recurring cost, cost-per-minute, and late-start/waiting cost (only when minutes-waiting > 0). Format numbers as currency with thousands separators and 2 decimals. *Acceptance: all five outputs render correctly and update live; late-start row hides when not applicable.*
- **[MVP-07] Transparency note ("how this is calculated").** A short, plain-language explanation under the results stating the formula (e.g., "fully-loaded hourly cost per attendee × attendee count × hours, plus overhead; annualized by recurrence"). Neutral, factual tone — no editorializing. *Acceptance: a reader can understand how the number was derived without reading code.*

### P1 — Polish & handoff
- **[MVP-08] Default values & inputs doc.** Set sensible defaults (e.g., attendee count 6, blended rate a reasonable midpoint, duration 30 min, frequency weekly). Document the default choices and the recurrence→occurrences/year mapping in the README. *Acceptance: defaults make a sensible first-load example; mapping is documented.*
- **[MVP-09] Code review pass.** Reviewer checks: no globals leaking, no DOM-coupled logic in the pure engine, accessible markup, responsive behavior, NaN/empty handling, no external runtime dependencies. File issues for anything found. *Acceptance: review complete; critical issues fixed; engine remains pure and DOM-free.*
- **[MVP-10] README & user-facing docs.** Final README: what the tool is, how to run/host it (double-click or any static host), the calculation formula, the assumption that the hourly rate is *fully loaded* (incl. benefits, payroll tax, overhead), and known limitations / out-of-MVP list. *Acceptance: a new contributor or stakeholder can run and understand the tool from the README alone.*

### P2 — Parked / nice-to-haves (do not pick up in MVP cycle)
- Per-attendee itemized rates & named attendees.
- Permalink / shareable URL (encode state in query string).
- CSV export and print-friendly summary card.
- Currency selection / role-based rate presets.
- Per-country currency + salary-standard switching (USD default in MVP; per-country follow-up, since compensation norms differ by country).
- Calendar integrations, persistence, dashboards.

---

## 5. Decisions (confirmed by user)

1. **Blended rate definition:** Fully loaded — salary + benefits + payroll tax + overhead. This is the most credible number. The input field is labeled "fully-loaded hourly cost per attendee (incl. benefits, payroll tax, overhead)" with a short tooltip/help text explaining what's included.
2. **Currency:** USD is the default for the MVP. Per-country currency (and salary-standard) switching is a planned follow-up, *not* MVP — parked in P2.
3. **Hosting:** Static host (e.g., GitHub Pages, Netlify, or any static file host). No backend.
4. **Tone:** Neutral. Numbers-forward and factual, not editorializing ("this meeting is expensive"). Plain-language labels, no loaded framing.

---

*File: `/home/bgc/Workspaces/meeting_calculator/PROJECT_BRIEF.md`*