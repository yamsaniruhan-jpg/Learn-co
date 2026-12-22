# API integration test suite stabilization

## Findings addressed

The latest CI run exposed test-fixture and workflow issues rather than a confirmed production regression:

- The cookie-backed workflow made authenticated state-changing requests without the required double-submit CSRF header.
- The exam-readiness cold-start test reused a learner account that earlier tests had already given practice attempts.
- Planner ownership tests created goals and tasks without fields now required by planner input validation.

## Changes

- Bootstrap the CSRF token and send it on cookie-authenticated onboarding, planner mutations, and sign-out.
- Use a fresh account for the cold-start analytics assertion.
- Complete planner goal/task test fixtures with the required dates, subject list, and duration.

## Verification boundary

These changes align tests with the current security and validation contracts. GitHub Actions must pass before this phase can be considered verified. No application runtime behavior, billing, or production deployment is changed.
