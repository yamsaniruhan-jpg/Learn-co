# End-to-end integration audit — December 2026

## Scope inspected

Repository review covered the Express application test harness, authentication routes and client session wrapper, authentication context tests, planner route handlers, analytics/learning route coverage, persistence restart tests, and the Vitest configuration.

The existing project uses Vitest and Supertest for HTTP-level integration tests and jsdom for React/client behavior. No browser automation dependency or configured browser E2E runner is present in the current package manifest. This phase therefore extends the existing HTTP integration layer instead of adding a new browser automation stack or claiming real-browser coverage.

## Confirmed coverage gaps addressed

The existing API suite tested authentication endpoints and protected endpoints, while client session tests separately tested stale requests and sign-out races. However, there was no single HTTP journey proving that the browser-style HttpOnly cookie established at signup remains usable across session restoration, onboarding, a second feature module (Study Planner), and sign-out.

Added a Supertest agent journey that:
1. Creates an account and confirms the server sets a session cookie.
2. Reads the authenticated session through `/api/auth/me` without manually attaching a bearer token.
3. Completes onboarding through the same cookie-backed session.
4. Creates a Study Planner goal and task.
5. Reads the planner overview and confirms both created records are visible.
6. Signs out and verifies both session restoration and a protected planner route reject the revoked session.

This exercises authentication, onboarding, planner persistence/readback, and authorization boundaries as one connected workflow.

## Existing test coverage reviewed

- `tests/api.test.ts`: HTTP health checks, signup/sign-in, protected-route rejection, profile/settings, learning session creation, practice submission validation, analytics and planner validation.
- `tests/authClientSession.test.ts`: no token persistence in localStorage, stale sign-in response rejection, sign-out race protection, and credential/CSRF request behavior.
- `tests/authContext.test.tsx`: Google redirect handling, signup failure handling, stale account update rejection, and session restoration when local metadata is absent.
- `tests/persistenceRestart.test.ts`: persisted data recovery across process restarts.
- `tests/onboardingRecovery.test.tsx`: onboarding recovery behavior.
- `tests/googleAuth.test.ts`: Google auth server-side verification behavior with test doubles.
- `tests/firestoreRules.emulator.mjs`: Firestore rules emulator tests (requires configured emulator environment).

## Verification boundaries

- The new test uses the real Express app and cookie handling through Supertest, but does not launch a real browser.
- Google sign-in is not proven against a live Firebase/Google project by mocked unit tests.
- Firestore emulator behavior is separate from the standard Vitest suite and requires emulator configuration.
- Third-party AI providers, mail delivery, Cloud SQL connectivity, push notifications, and real-time browser Study Room sessions require configured integration environments.
- Mobile/tablet browser interaction, screen readers, and live network/console behavior require browser/device execution.

Do not interpret missing external credentials or emulator/browser setup as a passing integration test. Report the CI workflow outcome separately.
