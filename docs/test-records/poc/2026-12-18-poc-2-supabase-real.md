# PoC-2 — real Supabase project run

- Date: 2026-12-18 (script run 14:58:52 UTC; phone checks ~15:00–15:07 UTC)
- Commit under test: 3b06ab5 (PR 2 branch `claude/project-thread-zzfw8s` with PR 1 merged in locally)
- Environment: Windows 11, Node v22.16.0; Supabase free project in Southeast Asia region (project ref `ismodamhrjyszglxblui`), Data API on; JWT signing key ECC P-256 (JWKS shows one ES256 key); migrations `0001_business_tables.sql` + `0002_rls_and_storage.sql` run in the SQL Editor by the user; 2 test users created with Auto Confirm
- Secrets: only the project URL and publishable key were used; the `sb_secret_` key was never read or used. Test-account passwords are only in the git-ignored `apps/api/.env`.

## Part 1 — automated check (`cd apps/api && npm run poc:supabase`)

Raw output: [raw/2026-12-18/poc2/poc2-run1-output.txt](../raw/2026-12-18/poc2/poc2-run1-output.txt); results JSON (emails masked): [raw/2026-12-18/poc2/poc2-2026-12-18T14-59-05-781Z.json](../raw/2026-12-18/poc2/poc2-2026-12-18T14-59-05-781Z.json)

**29/29 checks passed**:

| Group | Checks | Result |
|---|---|---|
| auth | JWKS publishes an asymmetric key (ES256); two test accounts sign in with distinct ids | 2/2 |
| api-jwt | no token → 401; tampered signature → 401; publishable key used as token → 401; valid token A → 200 | 4/4 |
| api-crud | A creates (201), reads (200), updates (200) an item | 3/3 |
| api-isolation | B's list excludes A's item; B read/update/delete A's item → 404; B's profile ≠ A's | 5/5 |
| rls-direct | B select/update/delete A's row → 0 rows; B insert row owned by A → RLS error; B select A profile → 0 rows; B write barcode cache → RLS error; anon select → permission denied; A's row unchanged | 8/8 |
| storage | A uploads JPEG to own folder and downloads same bytes; B download → not found; B upload into A's folder → RLS error; anon download → not found; public URL → HTTP 400; API recognition stores photo under A's folder | 7/7 |

## Part 2 — phone sign-in checks (guide step 7)

Setup: API restarted with `AUTH_MODE=supabase`, `DATA_BACKEND=supabase` (log line `auth=supabase, data=supabase`); `apps/mobile/.env` given the project URL and publishable key; `npx expo start -c`. Device: HONOR REA-AN00, Android 15, Expo Go SDK 58.

| Step | Expected | Result |
|---|---|---|
| Sign-in screen | No "Development sign-in" notice | PASS — **tester-reported, no screenshot** |
| Account A signs in, adds an item | Item saved | PASS — tester-reported, no screenshot |
| Close and reopen app | Still signed in (session persisted) | PASS — tester-reported, no screenshot |
| Sign out, account B signs in | A's item not visible | PASS — tester-reported, no screenshot |

The tester (project owner) ran all four steps and reported "all passed" but chose not to take screenshots. These rows rest on that report only; the cross-account isolation itself is independently shown by Part 1.

## Verdict

**PoC-2 PASS** — invalid JWTs are rejected with 401 and valid ones accepted; RLS-protected CRUD works and isolates accounts both through the API and directly against PostgREST; JPEG upload to the private Storage bucket works and is not readable by other users or anonymously. App-side session persistence is tester-reported without screenshots.

Not covered: self-service sign-up with e-mail confirmation (optional step); iOS.
