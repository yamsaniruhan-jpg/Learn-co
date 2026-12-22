# URL import DNS safety regression coverage

## Scope

The URL importer uses a custom Undici lookup callback to validate DNS answers and return the validated address to the transport. This avoids a second independent DNS lookup between validation and connection.

## Coverage added

- Reject a hostname if any returned DNS answer is private/reserved, even when another answer is public.
- Reject empty DNS answer sets.
- Confirm the lookup callback returns the validated public address directly.
- Cover representative reserved IPv4 and non-global IPv6 address classes.

## Limits

These are unit-level regression tests for the lookup policy. They do not replace network-level integration testing against a controlled DNS server, redirecting HTTP server, or deployment egress policy. No live endpoints or production infrastructure are contacted or changed.
