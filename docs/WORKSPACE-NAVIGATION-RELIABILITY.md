# Workspace navigation reliability

## Verified issue

The workspace route hook listened for `hashchange` only. Its own `navigate()` method writes routes with `history.pushState()`. The History API does not emit a `hashchange` event for `pushState()`; browser Back and Forward navigation instead emits `popstate`. As a result, route state could remain on the previously rendered feature when users navigated through browser history.

## Change

The route hook now listens to both `popstate` and `hashchange`, and removes both listeners on unmount. Programmatic navigation continues to update route state immediately.

## Regression coverage

Added `tests/workspaceRoute.test.tsx` covering:
- Browser-history route changes through `popstate`.
- Direct hash changes through `hashchange`.
- Programmatic navigation and URL/state synchronization.

## Scope

This is a focused navigation reliability fix. It does not claim full browser/device testing or validate every feature's backend integration. Existing authentication, planner, offline-sync and module-level tests remain in the suite. CI results for this branch should be reviewed before merging.
