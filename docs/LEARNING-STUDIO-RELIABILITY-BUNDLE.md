# Learning Studio reliability bundle

This change groups three related reliability phases into one reviewable pull request.

## Phase 1 — Practice session input integrity
- Require question counts to be positive integers.
- Validate the optional timed flag.
- Validate excluded question IDs as a bounded array of non-empty strings.
- Preserve the existing 50-question session cap.

## Phase 2 — Olympiad assessment lifecycle
- Validate contest request shape, supported discipline, question count, duration, and excluded IDs.
- Validate submission answer-map shape and time metadata before claiming/removing an active contest.
- Preserve server-side grading against the exact question IDs issued for that contest.

## Phase 3 — Question-bank query reliability
- Strictly parse pagination values instead of accepting partial numeric strings.
- Bound page and limit values.
- Reject oversized search terms.

## Regression coverage
API tests cover malformed session counts and excluded IDs, invalid contest tracks/durations/submissions, malformed pagination, and oversized search input.

## Verification boundaries
These are HTTP-level API regression tests. They do not replace browser-based UI testing or integrations against live Firebase, SQL, or external services. GitHub Actions results should be checked before treating the branch as fully verified.
