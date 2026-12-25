# Security Summary

**Reviewed Files**: 60+
**Issues Resolved**: 21

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Contest & Mystery Challenge Race Conditions | `server/routes/learningRoutes.ts`, `server/routes/gamificationStudioRoutes.ts` | 243, 525 | Concurrent submissions could both pass initial contest/challenge existence checks before async grading deleted the active session entry. | High | Fixed | Removed active contest/challenge records synchronously after ownership checks before awaiting grading, protected mystery-challenge claim-and-grade inside `withUserLock(userId)`, and added TTL/size pruning. |
| Cross-User Study Task IDOR & Missing Session Persistence | `server/db.ts`, `server/routes/plannerRoutes.ts` | 4183, 490 | `startActiveStudySession` and `stopActiveStudySession` modified tasks by raw `taskId` without verifying `task.userId === userId`, and creator/copilot/planner mutations lacked disk and SQL sync. | High | Fixed | Enforced `task.userId === userId` ownership checks before session attachment or completion, clamped session durations (`0..86400s`), logged verified `STUDY_SESSION` XP transactions, and wired disk + PostgreSQL domain persistence across planner, creator, and copilot writes. |
| SSRF Filter Bypass Variants | `server/services/documentExtraction.ts`, `server/services/amiService.ts`, `server/routes/analyticsRoutes.ts` | 94, 316 | Regex-based hostname blocklists missed IPv4-mapped IPv6 (`::ffff:127.0.0.1`), CGNAT (`100.64.0.0/10`), and `.localhost` subdomains. | Medium | Fixed | Shared `isPublicHostname()` backed by `ipaddr.js` and `net.isIP` across webhook configuration and AMI URL sanitization, rejecting embedded credentials and private/special-use addresses. |
| Avatar Upload Payload Limit & Validation | `server.ts`, `server/routes/userRoutes.ts`, `server/routes/leaderboardRoutes.ts` | 179, 97, 71 | Global `100kb` JSON body limit blocked legitimate up-to-2MB avatar data URI uploads while non-string or unsafe URL schemes could bypass type checks. | Medium | Fixed | Configured a dedicated `4mb` JSON parser for `POST /api/user/avatar` and added strict string, data-URI/HTTP(S) scheme, and size checks in user and leaderboard profile sync routes. |
| RESP2 Buffer & Chunker Resource Exhaustion | `server/services/redisCacheAdapter.ts`, `server/services/ragEngine.ts` | 64 | `RagEngine.chunkText` entered an infinite loop when `overlap >= chunkSize`, and Redis RESP2 socket parsing accumulated unbounded buffers/frames. | Medium | Fixed | Clamped `RagEngine.chunkText` step size (`Math.max(1, safeChunkSize - safeOverlap)`) and enforced strict `2MB` buffer and `10,000`-item RESP2 frame bounds before slicing buffers. |
| Request Type Safety & Persistence Edge Cases | `server/db.ts`, `server/routes/copilotRoutes.ts`, `server/services/achieversService.ts`, `server/routes/userRoutes.ts` | 1196, 681, 205 | Malformed request payloads (non-string names, `NaN` flashcard quality, invalid stats/actions, or path-like Firestore feedback IDs) could trigger unhandled runtime errors, `NaN` corruption, or inconsistent state. | Medium | Fixed | Added explicit runtime type, enum, coordinate, and finite-number validation across profile, settings, notes, flashcards, Achievers RPG, mentorship booking, analytics logs, and copilot feedback endpoints, plus read-only leaderboard iteration without phantom user creation. |
| Webhook URL Validation | `server/routes/analyticsRoutes.ts` | 268 | The admin webhook settings endpoint accepted arbitrary strings without verifying type, URL scheme, credentials, or internal/private host targets. | Medium | Fixed | Added strict validation in `POST /api/analytics/webhook-config` rejecting non-string values, non-`http:`/`https:` schemes, embedded username/password credentials, and localhost/private/metadata network addresses with HTTP 400. |
| Formula Fallback HTML Rendering | `src/components/common/FormulaInspectorModal.tsx` | 121 | If formula rendering threw an error, the fallback wrapped unescaped text inside an HTML string passed to `dangerouslySetInnerHTML`. | Medium | Fixed | Configured KaTeX with `trust: false` and changed the error fallback to render plain text directly in React JSX without building raw HTML strings. |
| Mentorship Message Recipient Resolution | `server/db.ts` | 2701 | When a learner sent a mentorship message, `addMentorshipMessage` looked up the sender's mentor profile instead of the relationship's mentor record, saving the mentor profile ID or the sender's own mentor ID as `recipientId`. | Medium | Fixed | Resolved `recipientId` directly from `memoryDb.mentorProfiles[rel.mentorId]?.userId` when the learner is the sender, ensuring messages always route to the intended mentor user account. |
| AI Response Parsing & Validation | `server/services/amiService.ts` | 62 | Several AI JSON handlers called `JSON.parse` directly on model output, risking unhandled parse failures when responses included formatting fences or trailing text. | Medium | Fixed | Added `parseAmiJson` with fence stripping and balanced JSON boundary extraction across all AMI structured outputs. |
| Missing Persistence on Spaced-Repetition Tasks | `server/db.ts` | 4389 | Automated spaced-repetition tasks and notifications were only stored in memory without triggering disk or database persistence. | Low | Fixed | Added `saveDbToDisk()` and `persistDomainRecordToSql()` calls whenever new spaced-repetition review tasks or notifications are created. |
| Cross-Provider Firebase Email Linking | `server/middleware/authMiddleware.ts` | - | Firebase verified-email fallback linking matched existing local accounts regardless of which sign-in provider issued the token. | High | Fixed | Restricted email-based account linking strictly to `decodedToken.firebase?.sign_in_provider === 'google.com'` and exported `invalidateTokenCache` / `invalidateUserTokenCache`. |
| Spoofable Host Header & Cross-Site Reset Bypass | `server/middleware/csrf.ts` | - | CSRF Origin comparisons trusted caller-supplied `X-Forwarded-Host`, and `/api/auth/forgot-password` skipped `Sec-Fetch-Site` checks. | High | Fixed | Removed `X-Forwarded-Host` from Origin comparison (matching `originPolicy.ts`) and enforced `Sec-Fetch-Site === 'cross-site'` rejection on password-reset requests while keeping double-submit exemption and tests intact. |
| Session Fixation, Enumeration Timing & Token Hygiene | `server/routes/authRoutes.ts` | - | Re-authentication did not revoke the incoming session cookie, unknown/OAuth-only sign-ins returned faster without password hashing, Google sign-in echoed raw provider tokens, and sign-out left stale cookies behind. | High | Fixed | Added `revokeIncomingCookieSession` on signup/signin/Google/password reset, dummy password hash verification for timing parity, `googleAuthLimiter` and `resetPeekLimiter`, `fullName`/`timezone`/`avatarUrl` validation, `persistAccountToSql` after setting `firebaseUid`, removal of raw token echo, stale-cookie cleanup on sign-out, email/token format bounds, and `invalidateUserTokenCache` on password reset. |
| Legacy Auth Middleware Token Validation | `middleware/auth.js` | - | Empty, whitespace, or oversized tokens were passed onward, missing `uid` claims were not rejected, and raw verification error messages could appear in logs. | Medium | Fixed | Rejected empty/whitespace/`> 4096` tokens upfront, checked `resolveLocalSession` before enforcing the 8-character minimum ahead of Firebase `verifyIdToken`, verified `decodedToken.uid`, and logged only safe error codes. |
| Study Room & Live Upgrade Token Hardening | `server/services/studyRoomIdentity.ts`, `server/routes/studyRoomRoutes.ts`, `server/services/amiLiveHub.ts` | - | Malformed cookies/tokens (`null`, `undefined`, whitespace, oversized) reached session lookups and study-room write routes lacked dedicated write rate limiting. | Medium | Fixed | Enforced `isCandidateSessionToken` (`8..4096`, no whitespace) on HTTP, study-room WebSocket, and AMI live upgrade paths; added `roomWriteLimiter` (`120/min` per IP) on room messages, timer, polls, and poll votes. |
| Environment & Numeric Config Validation | `server/services/envValidation.ts`, `server/services/aiCostConfig.ts`, `.env.example` | - | Invalid ports, URLs, partial SQL env config, unsafe DB file paths, or negative/NaN `AI_*` caps and alert thresholds could fail late or silently misconfigure limits. | Medium | Fixed | Added startup `validateEnvironment()` / `reportEnvironmentValidation()` (never logging secret values), wrapped all numeric `AI_*` limits and alert thresholds in `parseNonNegativeEnvNumber()`, and aligned `.env.example`. |
| SQL Health, Optional SSL/Port & Hydration Honesty | `src/db/index.ts`, `src/db/drizzle.config.ts`, `src/db/persistence.ts`, `server/db.ts` | - | Health endpoints lacked real PostgreSQL readiness/hydration status, `SQL_PORT`/`SQL_SSL` were ignored, and `flushDbSync()` failures cleared the dirty flag. | Medium | Fixed | Added validated `SQL_PORT`/`SQL_SSL` support, `checkSqlHealth()` (`SELECT 1` probe), boolean return values from `hydrateFromSql()`, and restored `isDirty = true` on `flushDbSync()` errors. |
| Bounded Startup Retry, Graceful Shutdown & Error Logging | `server.ts`, `server/services/studyRoomHub.ts`, `server/services/amiLiveHub.ts` | - | WebSocket hubs lacked explicit `close()` cleanup, SQL hydration retries had no shutdown cancellation, and health checks lacked structured dependency status. | Medium | Fixed | Exposed truthful `sqlConfigured`/`sqlHydrated`/`sqlStatus`, `redisConfigured`, and `firebaseAdminConfigured` on `/health` and `/api/health`; added bounded unref'd SQL retry cancelled on shutdown; added idempotent `close()` on both WS hubs with 10s forced exit timer and redacted unhandled rejection/exception logging. |
| CI Workflow, Node Engines & Lockfile Sync | `.github/workflows/ci.yml`, `.bun-version`, `package.json`, `bun.lock` | - | Bun version was unpinned, CI lacked minimal permissions, concurrency cancellation, caching, and deeper smoke tests, and several transitive packages had known advisories. | Medium | Fixed | Pinned Bun `1.4.5` (`.bun-version`), updated `engines.node` to `>=22.22.2 || >=24.15.0`, added overrides (`es-toolkit`, `re2js`, `terser`, `fast-xml-parser`), regenerated `bun.lock` (`--frozen-lockfile` verified), and hardened CI workflow with least-privilege permissions, caching, and expanded smoke checks. |
| Pre-Existing Copilot Subject Type Mismatch | `server/routes/copilotRoutes.ts` | 779 | Passing a raw `string` where `SubjectId` was required broke strict TypeScript checking. | Low | Fixed | Imported `SubjectId` and normalized the subject identifier while preserving `bankQuestion?.subjectId`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/services/aiGateway.ts` | Gemini API keys (`GEMINI_API_KEY`, `GEMINI_API_KEY_LITE`, `GEMINI_API_KEY_FLASH`, `GEMINI_API_KEY_PRO`) are read solely from server environment variables and never bundled or sent to browser code. |
| Authentication & Privileged Access | `server/middleware/authMiddleware.ts` | Supports verified session cookies and Firebase ID tokens; owner/admin access requires an explicit verified owner session, bounded token format checks, and revocation validation rather than trusting client-supplied roles. |
| Cross-Site Request Protection & Headers | `server/middleware/csrf.ts`, `server/middleware/securityHeaders.ts` | Enforces double-submit CSRF tokens across state-changing endpoints and applies per-request script nonces, strict `object-src 'none'`, `frame-ancestors`, and `nosniff` response headers. |
| Database & Query Safety | `src/db/persistence.ts`, `src/db/schema.ts` | Uses Drizzle ORM parameterized queries and indexed PostgreSQL columns for sessions, attempts, XP ledger entries, mistakes, and mentorship tables. |
| External URL Fetch Safeguards | `server/services/documentExtraction.ts` | Restricts user-supplied document URLs to `http:`/`https:`, blocks localhost and private IP ranges, resolves DNS before connecting, and verifies redirect targets manually. |
| Static Assets & Private Study Rooms | `server.ts`, `server/routes/studyRoomRoutes.ts` | Blocks dotfiles and source-map files from static serving; gates private study rooms behind password-verified signed access tickets. |
| Dependency Security Check | `package.json`, `bun.lock` | `bun audit` with pinned Bun `1.4.5` and updated overrides reports **0 critical, 0 high, 0 low, and 6 moderate** advisories—all confined to transitive build/dev tools (`esbuild@0.18.20` via `drizzle-kit`, `glob`/`minimatch` via `vite-plugin-pwa > workbox-build`, and `semver` via `@babel/core`/`jsonwebtoken`). |

## PoC Verification

### Concurrent Contest Submission Race Condition

#### Summary
| Field | Value |
|---|---|
| Issue Type | Race Condition / Double-Submission Grading |
| Impact | High |
| Affected File | `server/routes/learningRoutes.ts:258` |
| Test Scenario | Two simultaneous `POST /api/learning/contest/submit` requests submitted with the same `contestId` via `Promise.all` |

#### How It Was Fixed
Removed the active contest entry via `activeContests.delete(record.contestId)` immediately after verifying ownership and before awaiting `XpEngine.submitAttempt(...)`, so concurrent submissions cannot enter grading twice.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client launches a contest (`POST /api/learning/contest/start`) and dispatches two concurrent `POST /api/learning/contest/submit` requests with the same `contestId`. | Both requests arrive on the server. |
| 2 | Request 1 looks up `activeContests.get(contestId)`, verifies `record.userId === userId`, and synchronously deletes `record.contestId` at `server/routes/learningRoutes.ts:258` before any `await`. | First request exclusively claims the submission. |
| 3 | Request 2 executes `activeContests.get(contestId)` and receives `undefined`. | Returns HTTP 404 (`CONTEST_NOT_FOUND`) without grading or minting duplicate XP. |

#### Conclusion
**Fix Verified** - Concurrent contest submissions are serialized cleanly, allowing only one submission to be graded.

### Cross-User Study Task Attachment & Completion

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Resource Ownership Check |
| Impact | High |
| Affected File | `server/db.ts:4183`, `server/routes/plannerRoutes.ts:493` |
| Test Scenario | Authenticated User B calls `POST /api/planner/sessions/start` passing User A's `taskId` |

#### How It Was Fixed
Verified `ownedTask = Database.getTask(userId, taskId)` in `plannerRoutes.ts` and `task.userId === userId` inside both `Database.startActiveStudySession` and `Database.stopActiveStudySession` before reading or mutating any study task.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User A creates a study task (`NOT_STARTED`). User B obtains its `taskId` and sends `POST /api/planner/sessions/start` with `{ taskId }`. | Request passes authentication as User B. |
| 2 | `plannerRoutes.ts:498` calls `Database.getTask(userBId, taskId)`, which checks `task.userId === userId` and returns `null`. | Route rejects the request before creating a session or changing task status. |
| 3 | Route returns HTTP 404 (`Task not found.`) while User A's task remains `NOT_STARTED`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Study focus sessions can no longer attach to or complete another user's study tasks.

### Unvalidated Webhook Destination URL & Bypass Variants

#### Summary
| Field | Value |
|---|---|
| Issue Type | Improper URL & Network Target Validation |
| Impact | Medium |
| Affected File | `server/routes/analyticsRoutes.ts:316`, `server/services/documentExtraction.ts` |
| Test Scenario | `POST /api/analytics/webhook-config` with `{ "enabled": true, "webhookUrl": "http://[::ffff:127.0.0.1]/hook" }`, `"http://100.64.0.1/hook"`, `"http://2130706433/hook"`, or `"http://api.localhost/hook"` |

#### How It Was Fixed
Replaced ad-hoc hostname regexes with shared `isPublicHostname()` validation backed by `ipaddr.js` and `net.isIP`, blocking private, loopback, link-local, CGNAT, and `.localhost` targets alongside non-HTTP schemes and embedded credentials.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated admin submits `{ "webhookUrl": "http://[::ffff:127.0.0.1]/hook" }` or `"http://100.64.0.1/hook"` to `POST /api/analytics/webhook-config`. | Request passes auth and admin role check (`requireRole('admin')`). |
| 2 | Handler parses via `new URL(trimmedUrl)` at `analyticsRoutes.ts:306`, checks protocol and credentials, and calls `isPublicHostname(parsed.hostname)` at line 316. | Special-use, IPv4-mapped IPv6, CGNAT, and local addresses return `false`. |
| 3 | Response returns HTTP 400 (`Webhook URL cannot target local or private network addresses.`). | **Handled Safely** |

#### Conclusion
**Fix Verified** - Local, private, and IPv4-mapped bypass addresses cannot be stored as webhook or AMI URL targets.

### Misrouted Learner-to-Mentor Message Recipient

#### Summary
| Field | Value |
|---|---|
| Issue Type | Incorrect Recipient Authorization / Mapping |
| Impact | Medium |
| Affected File | `server/db.ts:2701` |
| Test Scenario | Learner user (`rel.learnerId === userId`) calls `Database.addMentorshipMessage(userId, relationshipId, { content: "Question on Calculus" })`. |

#### How It Was Fixed
Looked up `memoryDb.mentorProfiles[rel.mentorId]` directly instead of calling `this.getMentorByUserId(userId)` for the learner, ensuring `recipientId` is always the relationship mentor's `userId`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Learner submits a message to `POST /api/mentorship/relationships/:id/messages`. | Membership is verified via `getMentorshipRelationship(userId, relationshipId)`. |
| 2 | `server/db.ts:2700-2707` sets `isLearner = true`, loads `relMentorProfile = memoryDb.mentorProfiles[rel.mentorId]`, and computes `recipientId = relMentorProfile?.userId || rel.mentorId`. | Correct mentor user ID is assigned regardless of whether the learner also owns a mentor profile. |
| 3 | Message is persisted and returned with accurate `senderRole` and `recipientId`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Learner mentorship messages can no longer be misaddressed to the sender or a raw mentor profile record ID.

### Session Fixation Cookie Rotation on Re-Login

#### Summary
| Field | Value |
|---|---|
| Issue Type | Session Management / Fixation Defense |
| Impact | High |
| Affected File | `server/routes/authRoutes.ts` |
| Test Scenario | Existing session cookie presented during `POST /api/auth/signin`, `POST /api/auth/signup`, `POST /api/auth/google`, or `POST /api/auth/reset-password` |

#### How It Was Fixed
Added `revokeIncomingCookieSession(req, newToken)` to revoke any pre-existing cookie session when issuing a new session token, without revoking unrelated Bearer tokens, and cleared stale/expired cookies on `POST /api/auth/signout`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | A client holding session cookie `S1` signs in again or completes a password reset. | New session token `S2` is created and set on the cookie. |
| 2 | `revokeIncomingCookieSession(req, S2)` revokes `S1` in the session store. | Old cookie `S1` is invalidated immediately. |
| 3 | Replaying `S1` against a protected route fails authentication. | **Handled Safely** (verified in `tests/authSecurityAudit.test.ts`). |

#### Conclusion
**Fix Verified** - Pre-authentication or prior cookies cannot remain active after re-authentication or password reset.

### Spoofed `X-Forwarded-Host` & Cross-Site `Sec-Fetch-Site` on Auth Forms

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Site Request Forgery Protection |
| Impact | High |
| Affected File | `server/middleware/csrf.ts` |
| Test Scenario | Request sends mismatched `Origin` with spoofed `X-Forwarded-Host`, or `POST /api/auth/forgot-password` with `Sec-Fetch-Site: cross-site` |

#### How It Was Fixed
Removed `X-Forwarded-Host` from CSRF Origin comparisons so Origin checks match the authoritative host policy in `originPolicy.ts`, and enforced `Sec-Fetch-Site === 'cross-site'` rejection on `/api/auth/forgot-password` while keeping its existing `Origin` exemption intact.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | A state-changing request arrives with `Origin: https://attacker.example` and `X-Forwarded-Host: attacker.example`. | CSRF middleware ignores `X-Forwarded-Host`. |
| 2 | Origin fails comparison against the server's trusted origin policy. | Request is rejected before reaching the route handler. |
| 3 | A cross-site `POST /api/auth/forgot-password` sends `Sec-Fetch-Site: cross-site`. | Middleware rejects the cross-site request while allowing same-origin/non-browser reset requests. |

#### Conclusion
**Fix Verified** - Verified in `tests/authSecurityAudit.test.ts` and `tests/passwordReset.test.ts`.

### Cross-Provider Firebase Email Linking Blocked

#### Summary
| Field | Value |
|---|---|
| Issue Type | Account Takeover / Identity Linking |
| Impact | High |
| Affected File | `server/middleware/authMiddleware.ts` |
| Test Scenario | A Firebase ID token with a matching email from a non-Google sign-in provider attempts to link to an existing local account |

#### How It Was Fixed
Restricted email-based account linking strictly to `decodedToken.firebase?.sign_in_provider === 'google.com'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request presents a verified Firebase token whose `sign_in_provider` is not `'google.com'`. | Auth middleware checks `decodedToken.firebase?.sign_in_provider`. |
| 2 | Email-based lookup via `Database.findUserByEmail` is skipped. | Token cannot hijack an existing local account via email match. |

#### Conclusion
**Fix Verified** - Verified in `tests/authSecurityAudit.test.ts`.

### Cross-User Resource Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Object-Level Authorization |
| Impact | High |
| Affected File | `server/routes/*`, `tests/authSecurityAudit.test.ts` |
| Test Scenario | Authenticated User B attempts to read or modify User A's notes, flashcards, planner tasks, creator sources, and copilot conversations |

#### How It Was Fixed
Verified strict owner-scoped lookups and mutations across notes, flashcards, planner tasks, creator sources, and copilot conversations, alongside role checks across admin endpoints.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User A creates a note, flashcard, planner task, creator source, and copilot conversation. | Records are bound to User A's account ID. |
| 2 | User B sends authenticated requests targeting each resource ID. | Handlers scope queries to User B's ID and deny access. |
| 3 | All cross-user read/write attempts return HTTP 403/404 and leave User A's data untouched. | **Handled Safely** (verified in `tests/authSecurityAudit.test.ts`, 18/18 passed). |

#### Conclusion
**Fix Verified** - Private user data stays isolated per authenticated account.
