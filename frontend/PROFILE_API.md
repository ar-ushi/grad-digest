# Profile UI API contract

The UI is in one component: `src/components/profile.jsx`. It uses the existing
shadcn Field, FieldGroup, FieldSet, Input, NativeSelect, Textarea, and Accordion
components with their default styles. `src/lib/profile.js`
contains field definitions, payload conversion, and the two API requests.
`profileFields`, `educationFields`, and `workFields` are the arrays to edit when
adding a form field. The page uses one shared `.map()` renderer for their controls
and one section loop for repeatable entries.

## Backend setup

Supabase provides Auth and hosted PostgreSQL. The existing
`public.save_profile(payload jsonb)` function saves the full profile in one
transaction. Its SQL definition is kept in `supabase/migrations/001_save_profile.sql`
for version history; it executes inside Supabase, not in Python.

Both routes use the authenticated client returned by `get_current_user`. GET reads
nested education/work entries; PUT validates the form and calls `client.rpc`.
The function uses `auth.uid()` and `SECURITY INVOKER` to preserve own-user RLS.

Python and Vite use `SUPABASE_URL` and `SUPABASE_KEY` from the root `.env` or
process environment. The key must be a publishable/anon key because these two
values are explicitly passed to browser code. No database URL or Python storage
layer is needed for profile requests. Restart both servers after configuring them.

Saving does not mark a profile complete. Users can save with optional fields
blank or with only some education/work details entered and finish them later.
The UI asks for a name; the API also permits a null name. Each PUT sends the
whole current form, including both arrays. Missing arrays are rejected;
explicit empty arrays mean remove all entries in that section.

## Authentication

Both endpoints receive `Authorization: Bearer <Supabase access token>`.
Derive ownership from the verified token; never accept a client user_id.

## GET /api/profile

Return the basic profile fields at the top level, plus `education` and
`work_experience` arrays. Return all entries, not a paginated or truncated list.
A user with no profile should receive status 404 and exactly
`{"detail":"Profile not found"}`. A missing API route should retain FastAPI's
normal 404 detail, `Not Found`; the UI treats that as an unavailable backend.

Example (fictional values):

```json
{
  "user_id": "the-verified-user-uuid",
  "display_name": "Alex",
  "citizenship_countries": ["India"],
  "target_intake_year": 2027,
  "target_intake_term": "Fall",
  "education": [],
  "work_experience": []
}
```

## PUT /api/profile

One Save profile action sends the full editable state:

- `display_name` (trimmed nonempty string, at most 100 characters)
- `citizenship_countries` (array of strings or null)
- `target_intake_year` (integer or null)
- `target_intake_term` (string or null)
- `education` (complete array of degree entries)
- `work_experience` (complete array of roles)

Entry fields match the supplied SQL. Blank optional fields become null. Existing
entries retain `id`; new entries omit it. UI-only keys, email, user_id, and
created/updated timestamps are never submitted. Work is_current is boolean/null;
current roles always submit end_date=null. No hours_per_week, residency_country,
target_subjects, or target_degree_level fields are submitted.

Validate the whole request before writing. Save the profile and both child lists
atomically in one database transaction. An existing child ID must belong to the
verified user; reject attempts to submit someone else's ID. Reconcile each list:
update retained IDs, insert new entries, and remove that user's omitted entries.
Do not delete another user's rows or treat an absent list as an empty one.
This UI does not submit test_scores: leave any test records untouched.
The RPC commits only after the entire save succeeds and rolls back on any
exception. Child updates and deletions filter by the authenticated user ID.

Return status 200 and the complete saved object in the GET shape, including
assigned child IDs. The UI does not report success until it gets this response.
If a transaction fails, return an error without applying partial changes.

## UX behavior

- New users: name first, then the optional details. Continue only changes screens;
  the final Save profile sends one request. No writes happen during field edits.
- Existing users: load their profile directly into the editable form.
- Existing child removals require confirmation and take effect only on Save.
- No browser storage is used for personal profile drafts. A navigation warning
  is enabled while edits are unsaved; leaving the page can discard those edits.
- Expired auth, unavailable backend, and failed saves show errors. Failed saves
  retain the draft. A token refresh does not overwrite the draft.

Test scores were omitted because the latest schema supplied did not include that
table. Add its fields after its final schema is agreed.
