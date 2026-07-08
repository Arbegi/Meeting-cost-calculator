/*
 * Meeting Cost Calculator — calculation engine + DOM wiring.
 *
 * The engine (below) is pure and DOM-free so it can be unit-tested in
 * isolation or reused in other hosts. The DOM wiring at the bottom of the
 * file reads inputs and renders results into the page.
 *
 * All money math uses plain Numbers in USD. We format with
 * Intl.NumberFormat for thousands separators and 2 decimals.
 */

(function () {
  "use strict";

  /* ------------------------------------------------------------------ */
  /* Recurrence -> occurrences per year                                 */
  /* ------------------------------------------------------------------ */
  /*
   * Mapping choice (documented in README):
   *   one-off  = 1
   *   daily    = 260   (US workdays, excluding weekends; ~52 weeks * 5)
   *   weekly   = 52
   *   biweekly = 26
   *   monthly  = 12
   *   quarterly = 4
   *
   * We pick 260 workdays for "daily" rather than 365 because most recurring
   * work meetings happen on working days. If you want calendar days, switch
   * the value to 365 here and update the README.
   */
  const OCCURRENCES_PER_YEAR = {
    "one-off": 1,
    daily: 260,
    weekly: 52,
    biweekly: 26,
    monthly: 12,
    quarterly: 4,
  };

  /* ------------------------------------------------------------------ */
  /* Pure calculation engine (no DOM access)                             */
  /* ------------------------------------------------------------------ */

  /**
   * Cost accrued per minute of meeting time, across all attendees.
   *
   * @param {number} attendeeCount    Number of attendees (>= 0).
   * @param {number} hourlyRatePerAttendee  Fully-loaded USD hourly cost per attendee.
   * @returns {number} USD per minute.
   */
  function costPerMinute(attendeeCount, hourlyRatePerAttendee) {
    return (attendeeCount * hourlyRatePerAttendee) / 60;
  }

  /**
   * Total cost of a single meeting, including overhead.
   *
   * @param {number} attendeeCount
   * @param {number} hourlyRatePerAttendee  Fully-loaded USD hourly cost per attendee.
   * @param {number} durationMinutes
   * @param {number} overheadCost           Flat USD cost added once per meeting.
   * @returns {number} USD.
   */
  function meetingCost(
    attendeeCount,
    hourlyRatePerAttendee,
    durationMinutes,
    overheadCost
  ) {
    const perMinute = costPerMinute(attendeeCount, hourlyRatePerAttendee);
    return perMinute * durationMinutes + overheadCost;
  }

  /**
   * Cost of a single meeting spread over its attendees.
   *
   * @param {number} totalMeetingCost  Output of meetingCost().
   * @param {number} attendeeCount
   * @returns {number} USD per attendee.
   */
  function costPerAttendee(totalMeetingCost, attendeeCount) {
    if (attendeeCount <= 0) return 0;
    return totalMeetingCost / attendeeCount;
  }

  /**
   * Annualized cost given a per-meeting cost and a recurrence frequency.
   *
   * @param {number} totalMeetingCost
   * @param {string} frequency  One of OCCURRENCES_PER_YEAR's keys.
   * @returns {number} USD per year. Unknown frequencies default to one-off (1).
   */
  function annualizedCost(totalMeetingCost, frequency) {
    const occurrences = OCCURRENCES_PER_YEAR[frequency] ?? 1;
    return totalMeetingCost * occurrences;
  }

  /**
   * Cost of attendees waiting for a late start or overrun.
   *
   * @param {number} perMinute  Output of costPerMinute().
   * @param {number} minutesWaited
   * @returns {number} USD.
   */
  function lateStartCost(perMinute, minutesWaited) {
    return perMinute * minutesWaited;
  }

  /*
   * Worked examples (hand-checked):
   *
   * Example A — 6 attendees, $75/hr, 30 min, weekly, no overhead:
   *   costPerMinute(6, 75)                    = 6 * 75 / 60          = 7.5
   *   meetingCost(6, 75, 30, 0)                = 7.5 * 30 + 0         = 225
   *   costPerAttendee(225, 6)                  = 225 / 6              = 37.5
   *   annualizedCost(225, "weekly")            = 225 * 52            = 11700
   *   lateStartCost(7.5, 0)                    = 0
   *
   * Example B — 10 attendees, $100/hr, 60 min, one-off, $50 overhead:
   *   costPerMinute(10, 100)                   = 10 * 100 / 60        = 16.6667
   *   meetingCost(10, 100, 60, 50)             = 16.6667 * 60 + 50   = 1050
   *   costPerAttendee(1050, 10)                = 1050 / 10           = 105
   *   annualizedCost(1050, "one-off")          = 1050 * 1            = 1050
   *
   * Example C — 4 attendees, $80/hr, 45 min, monthly, 5 min late start:
   *   costPerMinute(4, 80)                     = 4 * 80 / 60         = 5.3333
   *   meetingCost(4, 80, 45, 0)                = 5.3333 * 45         = 240
   *   annualizedCost(240, "monthly")           = 240 * 12           = 2880
   *   lateStartCost(5.3333, 5)                 = 5.3333 * 5         = 26.6667
   */

  /* ------------------------------------------------------------------ */
  /* Formatting helpers                                                  */
  /* ------------------------------------------------------------------ */

  const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  /** Formats a Number as USD; returns null for non-finite / invalid input. */
  function formatUSD(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return usd.format(value);
  }

  /** Parses a string from a number input into a finite Number, or NaN. */
  function parseNumber(value) {
    if (value === "" || value === null || value === undefined) return NaN;
    const n = Number(value);
    return Number.isFinite(n) ? n : NaN;
  }

  /* ------------------------------------------------------------------ */
  /* DOM wiring                                                          */
  /* ------------------------------------------------------------------ */

  const els = {
    attendees: document.getElementById("attendees"),
    hourlyRate: document.getElementById("hourly-rate"),
    duration: document.getElementById("duration"),
    frequency: document.getElementById("frequency"),
    overhead: document.getElementById("overhead"),
    minutesWaiting: document.getElementById("minutes-waiting"),
    resultMeetingCost: document.getElementById("result-meeting-cost"),
    resultCostPerAttendee: document.getElementById("result-cost-per-attendee"),
    resultAnnualized: document.getElementById("result-annualized"),
    resultCostPerMinute: document.getElementById("result-cost-per-minute"),
    resultLateRow: document.getElementById("result-late-row"),
    resultLateStart: document.getElementById("result-late-start"),
    placeholder: document.getElementById("placeholder"),
    form: document.getElementById("meeting-form"),
  };

  /** Renders one result, using a placeholder dash if value is null/invalid. */
  function setResult(el, value) {
    const formatted = formatUSD(value);
    el.textContent = formatted === null ? "—" : formatted;
  }

  function recalculate() {
    const attendees = parseNumber(els.attendees.value);
    const hourlyRate = parseNumber(els.hourlyRate.value);
    const duration = parseNumber(els.duration.value);
    const overhead = Math.max(0, parseNumber(els.overhead.value) || 0);
    const minutesWaiting = parseNumber(els.minutesWaiting.value) || 0;
    const frequency = els.frequency.value;

    // Core inputs not yet provided / invalid -> show gentle placeholder.
    const coreReady =
      Number.isFinite(attendees) &&
      attendees > 0 &&
      Number.isFinite(hourlyRate) &&
      hourlyRate >= 0 &&
      Number.isFinite(duration) &&
      duration > 0;

    if (!coreReady) {
      [
        els.resultMeetingCost,
        els.resultCostPerAttendee,
        els.resultAnnualized,
        els.resultCostPerMinute,
        els.resultLateStart,
      ].forEach((el) => (el.textContent = "—"));
      els.resultLateRow.hidden = true;
      els.placeholder.hidden = false;
      return;
    }

    els.placeholder.hidden = true;

    const perMinute = costPerMinute(attendees, hourlyRate);
    const total = meetingCost(attendees, hourlyRate, duration, overhead);
    const perAttendee = costPerAttendee(total, attendees);
    const annual = annualizedCost(total, frequency);

    setResult(els.resultMeetingCost, total);
    setResult(els.resultCostPerAttendee, perAttendee);
    setResult(els.resultAnnualized, annual);
    setResult(els.resultCostPerMinute, perMinute);

    if (minutesWaiting > 0) {
      setResult(els.resultLateStart, lateStartCost(perMinute, minutesWaiting));
      els.resultLateRow.hidden = false;
    } else {
      els.resultLateRow.hidden = true;
    }
  }

  // Live updates: any input or change on the form triggers recalculation.
  els.form.addEventListener("input", recalculate);
  els.form.addEventListener("change", recalculate);

  // Initial render using default values in the HTML.
  recalculate();

  // Expose engine for testing / reuse without polluting global scope much.
  // (A single namespace object is intentional and minimal.)
  window.MeetingCost = {
    costPerMinute,
    meetingCost,
    costPerAttendee,
    annualizedCost,
    lateStartCost,
    OCCURRENCES_PER_YEAR,
    formatUSD,
  };
})();