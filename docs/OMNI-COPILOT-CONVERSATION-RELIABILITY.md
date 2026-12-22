# Omni Copilot conversation and generation reliability

## Conversation metadata
- Conversation creation and updates reject titles longer than 180 characters instead of silently truncating user input.
- Empty PATCH requests are rejected with `EMPTY_CONVERSATION_UPDATE`, avoiding no-op writes and ambiguous client success states.

## Generation request idempotency
- Chat and streaming endpoints accept an idempotency key from the request body or `x-idempotency-key` header.
- Keys must be 1–128 characters and match a conservative safe-character allowlist before reaching the AI credit reservation layer.
- Invalid keys return `400 INVALID_IDEMPOTENCY_KEY`.

## Quota and stream failure handling
- If Copilot generation throws after a doubt quota reservation, the route now refunds that reservation.
- Streaming disconnect/abort failures return without attempting to write an error event to a disconnected response.
- Existing policy, credit-limit and unavailable-model handling is preserved.

## Regression coverage
API tests cover overlong conversation titles, empty conversation updates, and malformed idempotency keys for both chat and stream requests.

## Verification boundaries
Tests are committed but have not been executed in this environment. Check GitHub Actions before merging. No production deployment or billing changes are included.
