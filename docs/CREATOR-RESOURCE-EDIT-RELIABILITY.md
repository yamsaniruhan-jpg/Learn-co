# Creator Studio resource editing reliability

This phase strengthens the existing resource update API while preserving the current resource model and version-history behavior.

## Phase 1 — Update request integrity
- Require a plain object request body and at least one supported update field.
- Validate title, status, visibility, difficulty, subject, tags, and changelog values.
- Reject malformed values instead of silently truncating or persisting them.

## Phase 2 — Content and version safety
- Require edited resource content to be a JSON object.
- Enforce a 1 MB UTF-8 serialized content limit before the database update/version append.
- Keep version creation tied to content edits; metadata-only edits do not create misleading content versions.

## Phase 3 — Regression coverage
- Added API tests for malformed/empty update bodies.
- Added tests for invalid content shape and oversized content.
- Added tests for invalid difficulty, tags, and changelog values.

## Scope and verification
This phase validates the resource-edit API boundary. It does not implement a new restore-version endpoint or alter the existing version storage model. GitHub Actions must complete before test, typecheck, or build success can be claimed. No production deployment is included.
