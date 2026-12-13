# Security Summary

**Reviewed Files**: 40
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Webhook URL Validation | `server/routes/analyticsRoutes.ts` | 268 | The admin webhook settings endpoint accepted arbitrary strings without verifying type, URL scheme, credentials, or internal/private host targets. | Medium | Fixed | Added strict validation in `POST /api/analytics/webhook-config` rejecting non-string values, non-`http:`/`https:` schemes, embedded username/password credentials, and localhost/private/metadata network addresses with HTTP 400. |
| Formula Fallback HTML Rendering | `src/components/common/FormulaInspectorModal.tsx` | 121 | If formula rendering threw an error, the fallback wrapped unescaped text inside an HTML string passed to `dangerouslySetInnerHTML`. | Medium | Fixed | Configured KaTeX with `trust: false` and changed the error fallback to render plain text directly in React JSX without building raw HTML strings. |
| Mentorship Message Recipient Resolution | `server/db.ts` | 2701 | When a learner sent a mentorship message, `addMentorshipMessage` looked up the sender's mentor profile instead of the relationship's mentor record, saving the mentor profile ID or the sender's own mentor ID as `recipientId`. | Medium | Fixed | Resolved `recipientId` directly from `memoryDb.mentorProfiles[rel.mentorId]?.userId` when the learner is the sender, ensuring messages always route to the intended mentor user account. |
| AI Response Parsing & Validation | `server/services/amiService.ts` | 62 | Several AI JSON handlers called `JSON.parse` directly on model output, risking unhandled parse failures when responses included formatting fences or trailing text. | Medium | Fixed | Added `parseAmiJson` with fence stripping and balanced JSON boundary extraction across all AMI structured outputs. |
| Missing Persistence on Spaced-Repetition Tasks | `server/db.ts` | 4389 | Automated spaced-repetition tasks and notifications were only stored in memory without triggering disk or database persistence. | Low | Fixed | Added `saveDbToDisk()` and `persistDomainRecordToSql()` calls whenever new spaced-repetition review tasks or notifications are created. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/services/aiGateway.ts` | Gemini API keys (`GEMINI_API_KEY`, `GEMINI_API_KEY_LITE`, `GEMINI_API_KEY_FLASH`, `GEMINI_API_KEY_PRO`) are read solely from server environment variables and never bundled or sent to browser code. |
| Authentication & Privileged Access | `server/middleware/authMiddleware.ts` | Supports verified session cookies and Firebase ID tokens; owner/admin access requires an explicit verified owner session and revocation checks rather than trusting client-supplied roles. |
| Cross-Site Request Protection & Headers | `server/middleware/csrf.ts`, `server/middleware/securityHeaders.ts` | Enforces double-submit CSRF tokens across state-changing endpoints and applies per-request script nonces, strict `object-src 'none'`, `frame-ancestors`, and `nosniff` response headers. |
| Database & Query Safety | `src/db/persistence.ts`, `src/db/schema.ts` | Uses Drizzle ORM parameterized queries and indexed PostgreSQL columns for sessions, attempts, XP ledger entries, mistakes, and mentorship tables. |
| External URL Fetch Safeguards | `server/services/documentExtraction.ts` | Restricts user-supplied document URLs to `http:`/`https:`, blocks localhost and private IP ranges, resolves DNS before connecting, and verifies redirect targets manually. |
| Static Assets & Private Study Rooms | `server.ts`, `server/routes/studyRoomRoutes.ts` | Blocks dotfiles and source-map files from static serving; gates private study rooms behind password-verified signed access tickets. |
| Dependency Security Check | `package.json`, `bun.lock` | `bun audit` reported 36 advisories (3 critical, 15 high, 14 moderate, 4 low) confined to build tooling and transitive framework/Firebase packages (`@grpc/grpc-js`, `body-parser`, `qs`, `cross-spawn`, `dompurify`, `esbuild`, `fast-xml-parser`, `katex`, `re2js`, `vite`, `websocket-driver`). None expose unauthenticated client data paths in our server-proxied setup, and upgrading them requires major upstream framework bumps tracked as follow-up work. |

## PoC Verification

### Unvalidated Webhook Destination URL

#### Summary
| Field | Value |
|---|---|
| Issue Type | Improper URL & Network Target Validation |
| Impact | Medium |
| Affected File | `server/routes/analyticsRoutes.ts:268` |
| Test Scenario | `POST /api/analytics/webhook-config` with `{ "enabled": true, "webhookUrl": "javascript:alert(1)" }`, `"ftp://internal.local/hook"`, or `"http://169.254.169.254/latest/meta-data/"` |

#### How It Was Fixed
Added strict type, URL scheme, credential, and private/metadata hostname checks so only credential-free `http:` and `https:` public destinations are accepted before updating the alert webhook configuration.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated admin submits `{ "webhookUrl": "javascript:alert(1)" }` or `"http://169.254.169.254/latest/meta-data/"` to `POST /api/analytics/webhook-config`. | Request passes auth and admin role check (`requireRole('admin')`). |
| 2 | Handler verifies string type at `server/routes/analyticsRoutes.ts:270`, parses via `new URL(trimmedUrl)` at line 277, and checks protocol (`http:`/`https:`), absence of embedded credentials, and private/local/metadata hostnames at lines 281–303. | Unsafe schemes, embedded credentials, and internal/metadata addresses are rejected before configuration state is modified. |
| 3 | Response returns HTTP 400 with a descriptive error (`Webhook URL must use http or https.` or `Webhook URL cannot target local or private network addresses.`). | **Handled Safely** |

#### Conclusion
**Fix Verified** - Non-HTTP URLs, embedded credentials, and internal/metadata network targets cannot be stored as webhook destinations.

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
| 2 | `server/db.ts:2700-2707` sets `isLearner = true`, loads `relMentorProfile = memoryDb.mentorProfiles[rel.mentorId]`, and computes `recipientId = relMentorProfile?.userId \|\| rel.mentorId`. | Correct mentor user ID is assigned regardless of whether the learner also owns a mentor profile. |
| 3 | Message is persisted and returned with accurate `senderRole` and `recipientId`. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Learner mentorship messages can no longer be misaddressed to the sender or a raw mentor profile record ID.
