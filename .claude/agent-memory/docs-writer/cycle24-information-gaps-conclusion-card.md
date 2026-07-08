---
name: cycle24-information-gaps-conclusion-card
description: Added information gaps to per-analysis AnalysisConclusionCard (warning-colored tags, capped at 5)
metadata:
  type: project
---

Information gaps added to the per-analysis `AnalysisConclusionCard` in `AnalysisView.jsx`. Gaps appear as `--warning`-colored tags (distinct from `--danger`-colored key risks), capped at 5 items with "+N more" for overflow. The `activeAnalysisConclusion` useMemo in `App.jsx` now includes `information_gaps` in its `hasConclusion` check, so the card renders even when an analysis only has gaps data.

**Why:** Information gaps are action-critical context ("what documents do I still need?"). Previously they were only visible in the project-level `ProjectConclusion` bar at the top of the page, forcing the analyst to look away from the analysis they were reading.

**How to apply:** The per-analysis card shows gap labels only (no document upload suggestions, which remain in the project-level bar). Information gaps now appear in two locations: per-analysis warning-colored tags in `AnalysisConclusionCard` and the project-level `ProjectConclusion` gaps bar. When documenting conclusion card contents, always list: credit rating, risk level, recommendation, key risks (danger), information gaps (warning), financial metrics (accent).

No backend changes required — `information_gaps` data already flows from conclusion parser through DB and API.