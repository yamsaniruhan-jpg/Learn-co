# Creator Studio generation source integrity

## Scope
This phase tightens the request boundary and selected-source resolution for Creator Studio AI generation. It does not change the generation models, artifact schemas, billing, or deployment configuration.

## Changes
- Restrict generated artifact type, subject, and difficulty to the supported application enums before quota reservation.
- Reject empty source-ID arrays, duplicate IDs after trimming, and requests that mix saved source IDs with inline text/URL input.
- Reject overlong generation titles instead of silently accepting oversized metadata.
- Treat a missing selected source or a source with no readable content as a failed request. The route returns `404 CREATOR_SOURCE_NOT_FOUND` and does not synthesize from only the remaining subset.
- Keep the existing five-source selection ceiling and per-user source lookup.

## Regression coverage
API tests cover duplicate IDs, mixed source modes, unsupported artifact/difficulty values, and missing selected sources.

## Verification boundaries
The tests are committed but have not been executed in this environment. Check the pull request's GitHub Actions status before merging. No production deployment or billing changes are included.
