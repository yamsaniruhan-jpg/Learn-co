# Omni Copilot reliability bundle

This PR groups three related reliability improvements for Omni Copilot into one reviewable change.

## Phase 1 — Conversation management integrity
- Validate conversation request bodies as objects.
- Restrict conversation modes and learner levels to supported values.
- Validate titles, subject identifiers, and pinned state.
- Bound conversation search input.

## Phase 2 — Chat and streaming request integrity
- Validate request options consistently for normal chat and streaming.
- Validate prompt types, prompt length, conversation IDs, context shape, model selection, and boolean generation flags.
- Reject invalid requests before reserving doubt quota or invoking model generation.

## Phase 3 — Tool and practice submission integrity
- Require tool input to be an object and cap its serialized size.
- Validate practice question identifiers, subject/topic metadata, and integer time-spent values.
- Preserve existing server-side answer-key handling for known question-bank questions.

## Regression coverage
HTTP-level tests cover invalid conversation modes and bodies, oversized search and prompts, invalid chat/stream context, non-object tool input, and malformed practice timing.

## Verification boundaries
These tests exercise the Express API without requiring a live AI provider. They do not prove model-provider availability, browser streaming behavior, or real-time user experience. GitHub Actions must complete before test, typecheck, or build success is claimed.
