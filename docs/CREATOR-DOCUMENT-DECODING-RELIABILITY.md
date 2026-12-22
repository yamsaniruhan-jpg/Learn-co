# Creator Studio document decoding reliability

This change hardens the first stage of PDF ingestion without changing the supported PDF workflow.

## Phase 1 — Strict base64 decoding
- Reject invalid characters, misplaced padding, and malformed data URIs.
- Preserve standard and URL-safe base64 support, including valid unpadded URL-safe payloads.
- Verify the decoded bytes round-trip to the normalized base64 input instead of relying on Node's permissive decoder.

## Phase 2 — Bound allocation before decoding
- Enforce an encoded-payload ceiling before allocating the decoded buffer.
- Return the existing typed `FILE_TOO_LARGE` response (HTTP 413) for oversized uploads.
- Keep the decoded PDF byte limit and PDF magic-byte validation as defense in depth.

## Phase 3 — Regression coverage
- Test malformed characters and padding.
- Test data URIs that omit the required base64 marker.
- Preserve tests for URL-safe decoding and real PDF text extraction.

## Scope and verification
This is a document-ingestion reliability change. It does not add OCR, DOCX support, browser automation, or live storage-provider testing. GitHub Actions must complete before test, typecheck, or build success is claimed. No production deployment is included.
