# Grad Digest

Graduate application tracker with a React SPA and Python API. No Sites or paid AI.
This is a minimal runnable scaffold, not an implemented MVP.

## Development

Requires Python 3.12+, uv, and a current Node.js version supported by Vite.

Backend, from the repository root:

```sh
uv sync --locked
uv run uvicorn grad_digest.app:app --reload --host 127.0.0.1 --port 8000
```

Frontend, in a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. API documentation: http://127.0.0.1:8000/docs.

For a local UI demo without logging in, open http://localhost:5173/?demo.
This uses `demo@example.com` and an in-memory profile/program list. You can edit
the profile, add programs and toggle digest opt-in; refresh resets them. Demo mode skips Supabase and the backend and is
disabled in production builds. Use a real login to verify backend/RLS behavior.

Build frontend assets with `cd frontend && npm run build`.
Playwright is optional: `uv sync --locked --extra browser`, then
`uv run playwright install chromium` from the repository root.

## Structure

```text
frontend/                  React + Vite SPA
  src/main.jsx             Mounts the React app
  src/App.jsx              Email-link form and session/loading views
  src/components/ui/       shadcn controls and form layout components
  src/supabase.js           Environment-configured Supabase auth client
grad_digest/
  app.py                   Health and authenticated profile GET/PUT endpoints
  scraper.py               Empty: official HTML/PDF collection
  requirements.py          Empty: sourced extraction and personalization
  digest.py                Empty: Gmail digest generation and delivery
pyproject.toml / uv.lock    Python dependency configuration and lockfile
```

Email-link login uses Supabase Auth. Authenticated profile GET/PUT endpoints
read and save the profile, education, and work experience in hosted PostgreSQL.
The program form/list is implemented against the API contract below; its backend
routes, scraping, email digests, and scheduling remain to be implemented.
The scraper, requirements, and digest modules are intentionally empty for you to implement.
Streamlit has been replaced by React and FastAPI.

## Target architecture

Browser SPA → authenticated FastAPI API → hosted PostgreSQL.
A backend worker handles scraping; a hosted scheduled job handles digest delivery.
Supabase provides authentication and PostgreSQL; application deployment remains
to be configured.
For production, route `/api` to FastAPI on the same origin or configure an explicit
API origin/CORS policy. Vite's development proxy is not production routing.

Keep the profile, programs, requirements, source snapshots, and progress in the
private hosted database, outside GitHub. Keep runtime credentials in backend
hosting secrets (or ignored `.env` for local development). The previous database connection smoke check has been removed.
Do not put private credentials in frontend environment variables.

## Rough implementation plan

1. Choose hosted PostgreSQL and authentication. Add schema/migrations and enforce
   record ownership on every API operation before storing real personal data.
2. Add profile and program URL/intake endpoints, then their React screens.
3. Add background scraping: follow relevant official pages/FAQs/PDFs, retain source
   text, URL, retrieval time, and version hashes. Report inaccessible sources,
   outdated intake information, missing policies, and incomplete crawl coverage.
4. Add reviewable requirements across all categories. Preserve required/preferred/
   recommended/optional/conditional/unclear wording, conditions, exceptions, and
   alternatives. Cite passages. Keep university policy separate from personalized
   interpretation and flag missing profile context rather than assuming exemptions.
   Start with explicit rules and manual review; validate against real programs.
5. Add applying/submitted toggles and confirmed deadline types, dates, timezones,
   and sources. Rechecking sources or changing profile facts should flag affected
   interpretations for review.
6. Add a digest preview and Gmail delivery. Include opted-in, unsubmitted programs
   due in 5–30 days and an urgent section below 5 days; surface missing/unverified
   deadlines separately. Run a hosted job with a persisted 48-hour send guard,
   retries and duplicate prevention. No dependence on your laptop being on.

Thorough collection does not guarantee correct interpretation. Critical dates
and ambiguous conditions need review. A local model can be explored later but
is not required. Gmail app passwords need 2-Step Verification and are unavailable
for some accounts; OAuth is an alternative.

## References

- Vite: https://vite.dev/guide/
- FastAPI: https://fastapi.tiangolo.com/tutorial/first-steps/
- Gmail: https://support.google.com/accounts/answer/185833
- Playwright: https://playwright.dev/python/docs/intro

## Supabase login setup

1. Add `SUPABASE_URL` and `SUPABASE_KEY` to the ignored root `.env` yourself.
   Use your Supabase project URL and **publishable/anon key**, respectively.
   Python loads them for authentication; Vite explicitly exposes only these two
   values to the frontend. The key is public browser configuration: never use a
   secret/service-role key here. Restart both servers after changing the values.
2. In Supabase Authentication → Users, add your own account. Your hook should use
   `shouldCreateUser: false`, so signing in does not create accounts automatically.
   For a private single-user app, also disable new-user signups in Supabase's
   Authentication settings; the client option alone is not an access boundary.
3. In Authentication → URL Configuration, set your development Site URL and
   allowed redirect URL to `http://localhost:5173`. Use that exact origin when
   opening the app. Add your production origin when you deploy.
4. Implement the hook below, then keep the Email provider enabled, start the
   frontend, enter your email, and open the sign-in link in the same browser.

Supabase's default email sender has delivery restrictions (typically only project
team addresses) and rate limits. Use your project account email for development;
configure custom SMTP if you need other recipients. Auth emails are separate from
future Gmail application digests.

Both Python and Vite use `SUPABASE_URL` and `SUPABASE_KEY` from the root `.env`
(or process environment). Vite injects only these two values; database passwords
and other backend settings are not exposed. These public values remain visible
in the browser bundle even though their configuration is kept out of Git.

Profile GET uses the authenticated Supabase client. Profile PUT calls the existing
`public.save_profile(payload jsonb)` database function, which saves the profile,
education, and work entries together in one transaction under the user's RLS
policies. Its SQL definition is retained in `supabase/migrations/001_save_profile.sql`.
The Python storage layer and direct database connection are no longer used.
See `frontend/PROFILE_API.md` for the API contract.

FastAPI verifies access tokens before serving private profile data. Database
requests retain RLS enforcement and filter writes by the verified user ID.

Reference: https://supabase.com/docs/guides/auth/auth-email-passwordless

## Your task: write useAuth.js

Think of this hook as a small adapter between Supabase Auth and React. It owns
session state and auth requests; `App.jsx` owns the form, email input, and screen selection.
Create `frontend/src/hooks/useAuth.js` (not created for you).

Return this interface:

```js
{
  session,       // Supabase session or null
  loading,       // true until initial session restoration finishes
  busy,          // true while sending a link or signing out
  error,         // user-facing error string, initially ''
  message,       // confirmation string, initially ''
  isConfigured,  // Boolean(supabase)
  sendLink,      // async function sendLink(email)
  signOut,       // async function signOut()
}
```

Suggested sequence:

1. Import `supabase` from `../supabase`. Set up React state. If the client is
   null, report `isConfigured: false`, stop loading, and skip auth calls.
2. On mount, restore the session and subscribe to auth changes. Supabase sends
   an `INITIAL_SESSION` event; you can use that to finish initial loading.
   Keep the auth event callback synchronous. Unsubscribe on unmount and guard
   against state updates from any pending async work after unmount.
3. In `sendLink(email)`, clear old messages, set busy, then call
   `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false,
   emailRedirectTo: window.location.origin } })`. Handle both returned `error`
   values and thrown failures. Show a check-your-email message on success.
   Reset busy in `finally`. Do not manage DOM events inside the hook.
4. In `signOut()`, call `supabase.auth.signOut({ scope: 'local' })`, handle errors,
   and reset busy. Let auth events update the session; don't report success on
   a failed request. Do not manually store tokens or log them.
5. Wire it into `App.jsx`: import `useAuth`, change `App({ auth })` to `App()`, and
   add `const auth = useAuth();` before the existing destructuring. The UI is
   intentionally disabled until this wiring exists.

Check: initial loading finishes; link errors are visible; a valid link signs you
in; refresh restores the session; sign-out returns to the form; an unconfigured
client doesn't crash. No Supabase account changes or emails were sent during setup.

Tailwind uses the Vite plugin. The email-link and profile forms use shadcn Field/FieldGroup/FieldSet for
form structure, with Button, Input, NativeSelect, Textarea, and Accordion for
controls. Components keep their default styles; page classes handle layout only.
No additional form-state or validation library is needed. `components.json` and the `@/` alias are configured. No extra form library
or auth provider wrapper is needed.

Docs: https://supabase.com/docs/reference/javascript/auth-onauthstatechange

## Adding shadcn components

Run the CLI from `frontend/`; the project is already initialized:

```sh
cd frontend
npx shadcn@latest add dialog
```

Replace `dialog` with the component you need. Keep `components.json`,
`jsconfig.json`, and the Tailwind/Vite setup: these configure generated files
and imports. Components use the `cn` package directly; `src/lib/utils.js` is
only its standard one-line re-export for the configured utility alias.
No custom class-name helper implementation remains.

## Programs API handoff

The frontend's Programs screen uses these authenticated endpoints, all with
`Authorization: Bearer <access_token>`:

| Method | Path | Input | Success response |
| --- | --- | --- | --- |
| GET | `/api/programs` | None | 200: array of the user's rows, newest first |
| POST | `/api/programs` | `programme_name`, `website` | 201: the created row |
| PATCH | `/api/programs/{id}` | `apply_opt_in` boolean | 200: the updated row |

Return rows directly, without a `data` or `program` wrapper. Rows include `id`,
`programme_name`, `website`, `requirements`, `sources`, `last_scraped_at`, and
`apply_opt_in`, plus their database ownership/timestamps. The frontend submits
no user ID, requirements, sources or timestamps.

Use `get_current_user` to obtain the authenticated client and verified user ID.
Filter reads and updates by that ID, set it on insert, and return 404 for an
update with no matching row. Use a nonblank name and a Pydantic `HttpUrl` for
creation; serialize the URL with `model_dump(mode="json")` before insertion.
Only `apply_opt_in` is editable through PATCH for now. These are single-table
operations, so no RPC is needed. Saving a program does not scrape it yet.

The frontend adds two files: `src/components/programs.jsx` for the UI and
`src/lib/programs.js` for field definitions, API calls and local demo data.
