# PantryMate

AI-assisted food inventory and expiring-first recipe app (CAMT senior project, Dec 2026 – Mar 2027).
Core loop: **track inventory → local expiry reminders → AI ingredient recognition (you confirm) → recipes that use expiring food first.**

> Status (2026-12-18, week 3): app and API code for F1–F6 exist and pass automated tests. **No feature is verified on a physical phone yet**, Supabase Auth/JWT/RLS/Storage is implemented in-house and awaits a real run against the Supabase project (PoC-2, see docs/SUPABASE_SETUP_ZH.md), and the AI runs in clearly-labelled mock mode until a Gemini key is provided. See [PROJECT_PLAN.md](PROJECT_PLAN.md) and [docs/POC_REPORT.md](docs/POC_REPORT.md).

## Repository layout

| Path | What |
|---|---|
| `apps/mobile` | Expo SDK 58 + React Native + TypeScript + Expo Router + NativeWind app |
| `apps/api` | Node.js 22 + Express 5 + TypeScript + Zod 4 + Multer + Sharp REST API |
| `supabase/migrations` | `0001` business tables, `0002` RLS policies + private photo bucket |
| `docs/` | SRS, SDD, API spec, PoC report, test plan/records, traceability |

## Run the API

```bash
cd apps/api
npm install
cp .env.example .env        # AI_PROVIDER=mock and AUTH_MODE=dev by default
npm run dev                 # http://localhost:4000/health
npm test                    # unit + API tests
npm run test:coverage
```

- `AI_PROVIDER=mock` returns fixed demo data, and the app shows a "Demo AI data" banner. Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...` for real AI (primary), or `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY=...` for the Claude alternate (default model `claude-haiku-5-5`, see ADR-036).
- `AUTH_MODE=dev` accepts insecure `dev.<userId>` tokens and is refused when `NODE_ENV=production`.

## Run on your phone (Expo Go)

1. Install **Expo Go** (SDK 58) from the Play Store / App Store. Phone and computer on the same Wi-Fi.
2. Start the API (above). Find your computer's LAN IP (e.g. `192.168.1.20`).
3. ```bash
   cd apps/mobile
   npm install
   cp .env.example .env     # set EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:4000
   npx expo start
   ```
4. Scan the QR code with Expo Go (Android) or the Camera app (iOS).
5. For the PoC checks open **Profile → Device checks** and follow [docs/POC_REPORT.md](docs/POC_REPORT.md).

Local notifications work in Expo Go; remote push is not used by this project.

## Demo flow (current build)

Welcome → Create account → Dietary preferences → Add item (manual / barcode / photo) → Home dashboard (Expired / Expiring soon / Fresh) → Recipes (expiring items pre-selected) → Recipe detail → Save.

## Safety boundaries

PantryMate never says food is safe to eat and never predicts expiry dates from photos. AI only suggests ingredient names and categories, and every result is reviewed by the user. Recipes that conflict with allergies/diet are removed by a rule check after Zod validation; uncertain ones are marked "please verify".
