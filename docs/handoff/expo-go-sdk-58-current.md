# Current Physical iPhone Expo Go Handoff

Diaspora targets Expo SDK 58, React Native 0.88, and React 19.3 for the
physical-iPhone testing path. This matches the Expo Go version currently
distributed through Apple's App Store without requiring an Apple Developer
Program membership.

## Start A Fresh Phone Session

1. Install or update Expo Go from the iPhone App Store.
2. Sign into the `danielasiamah` Expo account in Expo Go.
3. From this repository, run `npm run phone:preview -- --clear --max-workers 2`.
4. Keep the Mac terminal and Metro process running while the cold iOS bundle builds.
5. Wait for `READY TO SCAN: exposdk:58.0.0 iOS bundle warmed` in the terminal.
6. Scan the QR code with the iPhone Camera and tap **Open in Expo Go**. To reopen a larger code on the Mac, run `npm run phone:handoff` in another terminal from this repository. It reads the current preview address and draws the code locally. Run it again after restarting the preview.

The preview command warms the exact Hermes iOS launch bundle locally before it
reports readiness. This prevents Expo Go's first request from reaching the
tunnel's 30-second proxy timeout while Metro is still building a cold cache.
The QR code can appear before the bundle is ready, so the terminal readiness
message, not the QR appearance, is the signal to open it on the phone.

Expo Go uses the app's email/password authentication path. Native Google and
Apple sign-in remain development-build features and are intentionally not
offered inside Expo Go.

The founder language picker needs no preview environment variable. Jamaican
Patois, Swahili, Wolof, Haitian Creole, Sudanese Arabic, Igbo, and AAVE are
playable in this development session. Nobiin and Belizean Kriol remain disabled
until reviewed native translation packets are imported.

## Verification

On 2026-12-09 TypeScript passed, Expo Doctor passed all 20 checks, the iOS export
completed, and the isolated browser regression completed one lesson in all seven
playable founder courses with saved XP, reload, re-authentication, Progress, and
leaderboard checks. Physical iPhone interaction remains unverified until the QR
session is opened on the user's phone and the Welcome, Onboarding, Learn, Lesson,
Completion, reload, and Leaderboard journey is completed there.

## Scope

This runtime change does not publish unreviewed courses or fabricate missing
translations. Course availability remains controlled by the existing native
review and verified-release rules.
