Run a full autonomous development cycle for the Abalytics project. You are the night-loop orchestrator.

## Setup

First, ensure the memory directory exists and the blackboard is initialised:

```bash
mkdir -p /home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop
```

If `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md` does not exist, create it with:

```
## Cycle 1

## Previous Cycle Summary
No previous cycles — this is the first run.

## Carry-Forward Nits
None.

## PM_DECISION
_pending_

## FEATURE_PLAN
_pending_

## CODE_SUMMARY
_pending_

## REVIEW_VERDICT
_pending_

## DOCS_SUMMARY
_pending_
```

## Stop Signal

Check if `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/STOP` exists. If it does, remove it, write a shutdown note to `CYCLE_LOG.md`, and stop.

## Cycle Execution

Run these steps in strict order using the Task tool to delegate to each agent. Do not ask the user anything. Do not skip a step.

### Step 1 — Project Manager

Invoke the **project-manager** agent:

> "You are running autonomously as part of the night loop. Read the blackboard at `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md`. Inspect `git log --oneline -20` and the codebase. Choose the single highest-value piece of work for this cycle (feature, bug fix, or improvement). Write your decision under `## PM_DECISION` in the blackboard: what to build, why it's the top priority, and any constraints. Be specific. Do not ask any questions."

### Step 2 — Feature Planner

Invoke the **feature-planner** agent:

> "You are running autonomously as part of the night loop. Read `## PM_DECISION` in the blackboard at `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md`. Inspect the relevant codebase areas. Produce a technical breakdown: user stories, acceptance criteria, and concrete subtasks by layer (Frontend / API / DB) with exact file paths and implementation order. Write this under `## FEATURE_PLAN` in the blackboard. Do not ask any questions."

### Step 3 — Code Generator

Invoke the **code-generator** agent:

> "You are running autonomously as part of the night loop. Read `## FEATURE_PLAN` in the blackboard at `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md`. Implement the plan fully — no stubs, no TODOs. Follow existing conventions, TypeScript config, and architectural patterns. Run any required build or codegen steps and verify compilation. Write a list of all files created or modified under `## CODE_SUMMARY` in the blackboard. Do not ask any questions."

### Step 4 — Code Reviewer

Invoke the **code-reviewer** agent:

> "You are running autonomously as part of the night loop. Read `## CODE_SUMMARY` in the blackboard at `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md` for the list of changed files. Review all changes for correctness, security, performance, and type safety. Fix any Critical issues directly. Write your verdict under `## REVIEW_VERDICT`: what you found, what you fixed, and a final status of APPROVED or APPROVED_WITH_NITS. Do not ask any questions."

### Step 5 — Docs Writer

Invoke the **docs-writer** agent:

> "You are running autonomously as part of the night loop. Read `## FEATURE_PLAN` and `## CODE_SUMMARY` in the blackboard at `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md`. Read the actual changed source files. Write or update documentation: README sections, JSDoc/TSDoc comments, and API references as needed. No placeholders. Write a summary of all doc changes under `## DOCS_SUMMARY` in the blackboard. Do not ask any questions."

### Step 6 — Commit

```bash
cd /home/bgc/Workspaces/Abalytics
git add -A
git commit -m "chore(night-loop): autonomous cycle — $(grep -A1 '## PM_DECISION' /home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_STATE.md | tail -1 | cut -c1-72)"
```

### Step 7 — Update Cycle Log

Append to `/home/bgc/Workspaces/Abalytics/.claude/agent-memory/night-loop/CYCLE_LOG.md`:

```
---
## Cycle <N> — <timestamp>
**Built:** <PM_DECISION summary>
**Review:** <APPROVED / APPROVED_WITH_NITS>
**Docs:** <DOCS_SUMMARY one-liner>
**Commit:** <git rev-parse --short HEAD>
```

### Step 8 — Reset Blackboard

Increment the cycle number and reset all `_pending_` sections in `CYCLE_STATE.md`, carrying forward only the cycle summary and any nits from the reviewer.

### Step 9 — Loop

Type `/loop` to begin the next cycle, or stop if the STOP file is present.
