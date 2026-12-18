# Android JS bundle export (compile check)

- Date: 2026-12-18
- Commit: 594dbbe
- Environment: Cloud dev container (Linux x86_64), Node v22.23.5, npm 10.9.9; no physical phone; Expo SDK 58.1.4, NativeWind 4.2.7, tailwindcss 3.4.19
- Related: PoC-1 (partial), NFR-09
- Command: `cd apps/mobile && EXPO_OFFLINE=1 CI=1 npx expo export --platform android --output-dir /tmp/pm-export`
- Raw output: [raw/2026-12-18/mobile-android-export.txt](../raw/2026-12-18/mobile-android-export.txt)
- Result: **PASS** — Metro + Babel (NativeWind preset) produced a Hermes bytecode bundle `entry-4f555439….hbc` (4.1 MB).
- What this proves: all screens compile for Android with the NativeWind/Expo Router configuration.
- What it does NOT prove: that the app boots on a phone. No APK was built (EAS needs the user's Expo account) and no device was used. PoC-1 remains **NOT RUN on device**.
