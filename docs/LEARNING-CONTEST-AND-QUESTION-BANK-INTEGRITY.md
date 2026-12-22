# Learning Studio contest and question-bank integrity

## Phase 1 — Server-enforced contest duration
- Contest submission now checks elapsed time against the duration stored by the server at contest start.
- Expired contests are removed and return HTTP 410 with `CONTEST_EXPIRED`.
- Invalid or future start timestamps are rejected and the contest is discarded.
- Client-provided elapsed-time metadata remains format-validated but no longer controls persisted attempt timing.

## Phase 2 — Submission integrity
- Contest identifiers must be non-empty strings no longer than 128 characters.
- Submitted answer keys must belong to the exact question set issued for that contest.
- Existing account ownership checks and single-submit claim behavior remain in place.

## Phase 3 — Question-bank filter validation
- Subject, difficulty, and question-type filters are checked against supported values.
- Repeated/array filter parameters are rejected instead of silently returning confusing empty results.
- Search must be a single string and retains the existing 200-character bound.

## Regression coverage
API tests cover expired contests, unissued answer IDs, oversized contest IDs, unsupported/repeated question filters, and malformed search parameters.

## Verification boundaries
Tests are committed but have not been executed in this environment. Confirm GitHub Actions before merging. No production deployment or billing changes are included.
