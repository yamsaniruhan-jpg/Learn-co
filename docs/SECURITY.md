# Learn.co — Security & Authorization Specification

This document describes the current implementation. Deployment configuration (Firebase, Google Cloud, database credentials, TLS, and secret management) must be verified separately; repository code alone cannot prove that production services are configured securely.

## 1. API keys and secret protection

- Gemini requests are brokered through backend API routes. Keep provider API keys and service-account credentials in the deployment secret manager or server environment; never put them in `VITE_*` variables or commit real credentials.
- Vite exposes `VITE_*` values to browser code. Treat them as public configuration, not secrets.
- Review production build output and deployment logs before release to ensure secrets are not exposed.

## 2. Passwords and application sessions

- New passwords are hashed on the server with Node.js `crypto.scrypt`, using a per-password random salt. Password verification still supports the legacy HMAC-SHA256 format so existing accounts can be migrated; successful legacy-password sign-in upgrades the stored hash to scrypt.
- Application session tokens are generated with cryptographically secure random bytes. The database stores a hash of the session token, not the raw token.
- The primary browser session is carried in the `learnco_auth` HttpOnly, SameSite=Lax cookie. The cookie is marked Secure when the request is HTTPS (or the deployment is production). Its configured lifetime is 30 days.
- The backend also accepts Bearer tokens for compatibility with API clients and tests. Do not store session tokens in browser localStorage or expose them in logs, URLs, analytics, or error reports. The frontend removes the legacy `learnco_auth_token` localStorage entry and stores only non-secret user display metadata.
- Sign-out revokes the current application session and clears the authentication and CSRF cookies. Password-reset logic revokes existing sessions when a password is changed.
- Protected routes use server-side session resolution. Owner-level privileges require a verified Google identity and a session explicitly marked as a verified owner session; an email address or legacy role value alone is not sufficient.

## 3. CSRF protection

- State-changing browser requests use a double-submit CSRF token: the readable `learnco_csrf` cookie must match the `x-csrf-token` request header when an authentication cookie is present.
- The middleware also rejects cross-site Fetch Metadata requests and validates an Origin header when supplied.
- Webhooks and explicitly designed email-action endpoints have separate authentication mechanisms and are excluded from the browser-cookie CSRF check. Keep those endpoints independently authenticated and validate their signatures/tokens.

## 4. Firebase and Google sign-in

- Google sign-in is not trusted based on client-supplied email, name, or avatar. The backend verifies the Firebase ID token with Firebase Admin and requires a verified email and the `google.com` sign-in provider.
- The Firebase web client and server Admin SDK must refer to the same Firebase project. Keep Admin credentials server-side. Never bypass token verification to work around an OAuth configuration error.
- Firebase client sign-in and application session creation are separate steps. A successful Firebase sign-in does not prove that the backend application session was created.

## 5. Data access and authorization

- Protected API handlers must derive the acting user from authenticated server-side session state, not from a user ID supplied in the request body.
- Firestore access is additionally governed by `firestore.rules`. Review rule changes against both authorized and unauthorized access cases, including private study rooms, member records, and user-owned data.
- Firestore and Cloud SQL synchronization is asynchronous in some authentication paths. A successful sign-in does not guarantee that every secondary data store has completed synchronization; monitor sync failures and provide a reconciliation strategy.

## 6. Rate limits, validation, and operational controls

- Password sign-in and password-reset routes include rate limiting. In multi-instance production deployments, use a shared rate-limit store; in-memory limits are per process.
- Validate and bound request payloads on the server. Sanitize untrusted content before rendering it as HTML, and use parameterized database operations.
- Keep dependencies patched, enforce HTTPS, restrict production secrets and database access, and avoid logging passwords, session tokens, Firebase ID tokens, password-reset tokens, or student personal data.
- Test authentication, authorization, CSRF, account recovery, and data isolation on a staging deployment before release.

## 7. Student privacy and compliance

- Minimize collection and retention of student information. Provide clear privacy disclosures, access controls, and a usable data-export/deletion process.
- Do not claim FERPA, COPPA, or other regulatory compliance solely from the presence of encryption or security controls. Determine applicable obligations with qualified legal/privacy guidance and verify operational practices, vendor agreements, parental-consent flows where required, and retention policies.

## 8. Production verification checklist

- Confirm the deployed app uses HTTPS and the expected secure cookie behavior behind its reverse proxy.
- Confirm Firebase Authentication's Google provider, authorized domains, OAuth audience, and server Admin credentials are configured for the same project.
- Confirm the database and session persistence are configured for the intended production environment and survive restarts as expected.
- Exercise sign-up, sign-in, refresh/session restoration, sign-out, password reset, Google sign-in, and role-protected routes with test accounts.
- Verify users cannot access another user's profile, learning data, files, study-room membership, or private messages.
- Run the automated test suite and production build. A passing local test or build does not verify live OAuth, secrets, database connectivity, or deployment settings.
