## Cycle 19

## Previous Cycle Summary
Cycle 18: Added auth+ownership to /api/experiments/[id]/progress GET and POST. Last unauthenticated child-data route now secured. 712 tests pass (+4 new). Review: APPROVED. Commit: 067074c.

## Carry-Forward Nits
1. "should update existing progress" uses toHaveBeenCalled() without verifying the update payload (from Cycle 1).
2. $transaction mock always resolves, never tests rollback for progress route (from Cycle 1).
3. Overly detailed mock data in GET 403 test in children-id.test.ts (from Cycle 2).
4. NextResponse.json mock pattern does not capture response headers from init object (from Cycle 3, pre-existing).
5. Several SM-2 update-path tests don't assert totalReviews increment (from Cycle 4).
6. Clamping test doesn't assert correctReviews increment for HARD rating (from Cycle 4).
7. Mild redundancy between totalReviews fallback and masteryPercentage=0 tests (from Cycle 5).
8. Redundant XP transaction assertion across two tests in experiments-progress.test.ts (from Cycle 6).
9. ~~Untested edge case: completed:true when scienceExperiment.findUnique returns null~~ (RESOLVED in Cycle 16).
10. Null content untested in modules-lessons route (from Cycle 10).
11. Errors.rateLimited() mock in signup test has signup-specific message (from Cycle 12).
12. ~~Errors.notFound() without argument in avatar POST is generic~~ (RESOLVED in Cycle 15).

## PM_DECISION
**Add admin-role authentication to POST /api/experiments**

This is the last unauthenticated write endpoint in the entire API. Every other mutating route (16 endpoints across Cycles 15-18) now requires `auth()` + ownership. Experiments POST is the sole gap: anyone can create science experiments with no authentication at all.

The infrastructure is already in place -- the `User` model has a `role` field (default "PARENT"), and `session.user.role` is already populated via the JWT/session callbacks in `src/lib/auth.ts`. No schema migration needed.

Implementation plan:
1. Add `auth()` call at the top of the POST handler (same pattern as all other routes)
2. Check `session.user.role === "ADMIN"` -- return 403 Forbidden if not admin
3. Return 401 Unauthorized if no session (consistent with other routes)
4. Update tests: add auth mock, add 401 test (no session), add 403 test (non-admin role)
5. Leave GET handler unauthenticated (it is a public content catalog, like /api/subjects)

Constraints:
- Do NOT change the Prisma schema or add new roles -- the "ADMIN" role value already fits in the existing `role: String @default("PARENT")` column
- Do NOT add auth to the GET handler -- it serves a public catalog of experiments (same as subjects/lessons)
- Follow the exact auth pattern used in the other secured routes (auth() + session check + error via `Errors.unauthorized()` / `Errors.forbidden()`)
- All 712 existing tests must continue to pass

## FEATURE_PLAN

### Goal
Add admin-role authentication to POST /api/experiments. This is the last unauthenticated write endpoint in the API. GET handler stays public (content catalog, same as /api/subjects).

### User Stories

**US-1: Unauthenticated users cannot create experiments**
As an unauthenticated visitor, when I POST to /api/experiments, I receive a 401 Unauthorized response so that only logged-in users can create content.

**US-2: Non-admin authenticated users cannot create experiments**
As an authenticated parent user, when I POST to /api/experiments, I receive a 403 Forbidden response so that only administrators can create science experiments.

**US-3: Admin users can create experiments**
As an authenticated admin user, when I POST to /api/experiments with valid data, the experiment is created and I receive a 200 response, exactly as before.

**US-4: Public experiment catalog remains accessible**
As any visitor, when I GET /api/experiments?moduleId=X, I receive the same public catalog response as before, with no authentication required.

### Acceptance Criteria

- AC-1: POST /api/experiments returns 401 `{ error: { code: "UNAUTHORIZED", message: "Authentication required" } }` when no session exists
- AC-2: POST /api/experiments returns 403 `{ error: { code: "FORBIDDEN", message: "Admin access required" } }` when session exists but `session.user.role !== "ADMIN"`
- AC-3: POST /api/experiments returns 200 with `{ experiment }` when session exists and `session.user.role === "ADMIN"` (behavior unchanged from current)
- AC-4: GET /api/experiments remains fully unauthenticated (no auth() call, no behavior change)
- AC-5: All 712 existing tests continue to pass
- AC-6: Two new test cases are added: 401 (no session) and 403 (non-admin role)

### Implementation Plan

#### Layer 1: API (route handler)

**File:** `/home/bgc/Workspaces/Abalytics/eduquest/src/app/api/experiments/route.ts`

**Step 1a — Add import for auth (line 1 area)**

Current imports (lines 1-4):
```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { experimentCreateSchema, formatZodErrors } from "@/lib/validations";
import { Errors, logError, sanitizeErrorMessage } from "@/lib/api-errors";
```

Add after line 4:
```typescript
import { auth } from "@/lib/auth";
```

**Step 1b — Insert auth check at the top of POST handler body (line 119-120 area)**

Current POST handler opening (lines 118-120):
```typescript
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
```

Insert auth+role check between the `try {` and `const body = await request.json();`:
```typescript
    const session = await auth();
    if (!session?.user?.id) {
      return Errors.unauthorized();
    }
    if (session.user.role !== "ADMIN") {
      return Errors.forbidden("Admin access required");
    }
```

The `Errors.forbidden("Admin access required")` call uses the custom-message overload of `Errors.forbidden()`, which is defined at `/home/bgc/Workspaces/Abalytics/eduquest/src/lib/api-errors.ts` line 131: `forbidden: (message = "You don't have permission to access this resource")`. Passing the string overrides the default message while still returning code `FORBIDDEN` and status 403.

**Step 1c — Update POST JSDoc comment (lines 82-117)**

Change line 86 from:
```
 * **Unauthenticated** — does not call `auth()`.  Auth/admin gating is
 * planned but not yet enforced.
```
To:
```
 * **Authenticated + Admin-only** — calls `auth()` and requires
 * `session.user.role === "ADMIN"`. Returns 401 if unauthenticated,
 * 403 if non-admin.
```

Add to the `@returns` block (after line 114):
```
 * @returns 401 `{ error: { code: "UNAUTHORIZED", message: "Authentication required" } }` — no valid session.
 * @returns 403 `{ error: { code: "FORBIDDEN", message: "Admin access required" } }` — authenticated but not an admin.
```

**Step 1d — No changes to GET handler** (lines 28-80 remain untouched)

#### Layer 2: Tests

**File:** `/home/bgc/Workspaces/Abalytics/eduquest/src/__tests__/api/experiments.test.ts`

**Step 2a — Add auth mock (after line 16)**

Current mock block ends at line 15. Add after line 15 (before the `jest.mock("next/server"` block at line 19):
```typescript
jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));
```

**Step 2b — Import auth (line 28 area)**

After the existing imports, add:
```typescript
import { auth } from "@/lib/auth";
```

**Step 2c — Set default auth mock in POST describe beforeEach (line 234-236)**

Current:
```typescript
describe("POST /api/experiments", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
```

Change to:
```typescript
describe("POST /api/experiments", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (auth as jest.Mock).mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } });
  });
```

This makes all existing POST tests pass because the default mock session has role "ADMIN" — the auth check succeeds and falls through to the existing validation/business logic unchanged.

**Step 2d — Add 401 test (insert after line 236, before the first existing POST test at line 238)**

Insert a new describe block or two new tests at the top of the POST describe:

```typescript
  it("should return 401 when not authenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);

    const request = makePostRequest({
      moduleId: "mod-1",
      title: "Test",
      type: "observation",
    });
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(401);
    expect(data.error).toEqual({ code: "UNAUTHORIZED", message: "Authentication required" });
  });

  it("should return 403 when authenticated as non-admin", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "user-1", role: "PARENT" } });

    const request = makePostRequest({
      moduleId: "mod-1",
      title: "Test",
      type: "observation",
    });
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.error).toEqual({ code: "FORBIDDEN", message: "Admin access required" });
  });
```

These two tests must be placed **before** the existing validation/business tests so they exercise the early-return auth paths. The `jest.clearAllMocks()` in beforeEach resets these overrides for subsequent tests.

**Step 2e — Update the comment on line 17**

Change:
```typescript
// No auth mock — neither handler calls auth()
```
To:
```typescript
// Auth mock added for POST handler (admin-only); GET remains unauthenticated
```

#### Layer 3: DB

No changes. The `User` model at `/home/bgc/Workspaces/Abalytics/eduquest/prisma/schema.prisma` line 68 already has `role String @default("PARENT")` — the "ADMIN" value fits in the existing column without migration.

### Implementation Order

1. **API route** (`route.ts`): Add `import { auth }` + auth/role check in POST handler + update JSDoc. This is the core change.
2. **Tests** (`experiments.test.ts`): Add auth mock + import + default mock + 401/403 tests + update comment. These validate the route change.
3. **Run full test suite** to confirm all 712 existing tests pass + 2 new tests pass (714 total).

### Exact Insertion Point Summary

| File | Line | Action |
|------|------|--------|
| `src/app/api/experiments/route.ts` | After L4 | Add `import { auth } from "@/lib/auth";` |
| `src/app/api/experiments/route.ts` | After L119 (after `try {`) | Insert 6 lines: `const session = await auth();` + null check + role check |
| `src/app/api/experiments/route.ts` | L86 | Update JSDoc from "Unauthenticated" to "Authenticated + Admin-only" |
| `src/app/api/experiments/route.ts` | After L114 | Add `@returns 401` and `@returns 403` to JSDoc |
| `src/__tests__/api/experiments.test.ts` | After L15 | Add `jest.mock("@/lib/auth", ...)` |
| `src/__tests__/api/experiments.test.ts` | After L28 | Add `import { auth } from "@/lib/auth";` |
| `src/__tests__/api/experiments.test.ts` | L17 | Update comment about auth mock |
| `src/__tests__/api/experiments.test.ts` | L235-236 | Add `(auth as jest.Mock).mockResolvedValue(...)` to beforeEach |
| `src/__tests__/api/experiments.test.ts` | After L236 | Insert 401 test + 403 test |

## CODE_SUMMARY

### Modified files

1. **`/home/bgc/Workspaces/Abalytics/eduquest/src/app/api/experiments/route.ts`**
   - Added `import { auth } from "@/lib/auth"` (line 5)
   - POST handler: inserted `auth()` call + session null check (`Errors.unauthorized()`) + role check (`Errors.forbidden("Admin access required")`) after `try {` and before `const body = await request.json();`
   - Updated POST JSDoc: "Unauthenticated" -> "Authenticated + Admin-only" with 401/403 return docs
   - GET handler: untouched (still unauthenticated)

2. **`/home/bgc/Workspaces/Abalytics/eduquest/src/__tests__/api/experiments.test.ts`**
   - Added `jest.mock("@/lib/auth", ...)` block (lines 17-20)
   - Added `import { auth } from "@/lib/auth"` (line 32)
   - Updated comment on line 17 from "No auth mock" to "Auth mock added for POST handler (admin-only)"
   - POST beforeEach: added `(auth as jest.Mock).mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } })` so all existing tests pass with admin session
   - Added 401 test: `auth` returns `null`, asserts status 401 + UNAUTHORIZED error
   - Added 403 test: `auth` returns `{ user: { id: "user-1", role: "PARENT" } }`, asserts status 403 + FORBIDDEN error with "Admin access required"

### Verification
- `npx jest`: 714 tests pass (712 existing + 2 new)
- `npx tsc --noEmit`: no new TS errors (pre-existing errors in unrelated files unchanged)

## REVIEW_VERDICT

### Findings

1. **Auth check** — PASS: `auth()` called first in POST handler, 401 if no session, 403 if role !== "ADMIN". Correct order.

2. **Role check** — PASS: `session.user.role !== "ADMIN"` returns `Errors.forbidden("Admin access required")`. Specific message distinguishes admin-forbidden from owner-forbidden. This is the first admin-role gate in the API — precedent set for future admin routes.

3. **GET handler** — PASS: Left unauthenticated (public catalog). Correct.

4. **JSDoc** — PASS: Updated to "Authenticated + Admin-only" with 401/403 documented.

5. **Tests** — PASS: 714 tests (2 new: 401 no-session, 403 non-admin). All existing POST tests updated with admin session mock.

6. **TypeScript** — PASS: No new errors.

7. **Minor note**: `Errors.forbidden("Admin access required")` differs from the default message "You don't have permission to access this resource". The custom message is clearer for an admin gate — acceptable.

### Status: APPROVED

## DOCS_SUMMARY

### Changes made

1. **CLAUDE.md** (line 131, API Routes table) — Updated the `/api/experiments` entry:
   - Old: `**Unauthenticated** (no auth() call)` applied to both GET and POST.
   - New: GET described as **unauthenticated** (public content catalog, no `auth()` call); POST described as **admin-only** — calls `auth()` and requires `session.user.role === "ADMIN"`; returns 401 if unauthenticated, 403 if non-admin.
   - Updated POST status codes from `200/400/500` to `401/403/200/400/500` to reflect the two new early-return auth statuses.

2. **README.md** (line 179, Content & Learning table) — Updated the `/api/experiments` entry:
   - Old: `**Unauthenticated** (no auth() call). List or create science experiments.`
   - New: `GET is **unauthenticated** (public content catalog). POST is **admin-only** — calls auth() and requires session.user.role === "ADMIN"; returns 401 if unauthenticated, 403 if non-admin.`
   - Added 401/403 status documentation for POST alongside the existing 400 validation-error note.

3. **JSDoc in `src/app/api/experiments/route.ts`** — Already updated by code generator (confirmed by reading the file). POST JSDoc now says "Authenticated + Admin-only" with `@returns 401` and `@returns 403` entries. No doc-writer changes needed.

### No changes needed

- **README.md Error Responses table**: The 401 and 403 rows already exist with correct factory methods (`Errors.unauthorized()`, `Errors.forbidden()`). The experiments POST route uses these existing patterns — no new error codes were introduced.
- **README.md Authentication section**: The general statement "All API routes follow REST conventions and require authentication unless noted" remains accurate since the experiments route is now noted.