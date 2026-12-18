# PoC-1 … PoC-5 status check (week 3 gate)

- Date: 2026-12-18
- Commit: 594dbbe
- Environment: Cloud dev container (Linux x86_64), Node v22.23.5, npm 10.9.9; no physical phone
- Gate rule (proposal §3.5, defense slide 8): every PoC must pass on a **physical phone** before week-4 feature work.

| PoC | Exit criterion | Status | Evidence / reason |
|---|---|---|---|
| PoC-1 RN + Expo | Boots on physical device, multi-tab navigation | **NOT RUN** (device) | Code ready; Android bundle compiles ([build record](../build/2026-12-18-android-bundle-export.md)); 5-tab navigation exercised in web preview only. Needs the user's phone with Expo Go. |
| PoC-2 Supabase | 401 on invalid JWT, RLS CRUD, JPEG in Storage | **BLOCKED** | Account/data-access security is delivered by the security owner. API has the verifier slot and 401 behaviour with dev tokens (unit tests); Supabase JWT verifier, RLS and Storage bucket not delivered. |
| PoC-3 Camera & barcode | Photo < 1 MB; ≥ 5 real barcodes decoded | **NOT RUN** (device) | "Device checks" screen in the app logs original/compressed size and every decoded barcode. Needs phone + 5 retail food packages. |
| PoC-4 Gemini | Valid structured JSON < 10 s; graceful fallback | **NOT RUN** (no API key) | Fallback logic tested with test doubles (unit record). Real run: `apps/api/scripts/poc-gemini.ts` needs `GEMINI_API_KEY` and sample photos. |
| PoC-5 Local notifications | Fires while backgrounded; cancel by ID | **NOT RUN** (device) | "Device checks" screen schedules 15 s / 60 s test alerts, cancels by ID and lists remaining. Needs phone. |

Result: gate **not passed**. No PoC is marked passed without a device or real-service run.
Follow-up: user runs the device checks (README "Run on your phone") and supplies a Gemini key; each run gets its own dated record.
