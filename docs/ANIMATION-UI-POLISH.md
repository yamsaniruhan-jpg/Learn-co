# Motion and animation polish

## Scope
This phase adds restrained, layout-safe motion to existing LearnCo progress and navigation surfaces.

## Implemented
- Added a reusable AnimatedNumber primitive for XP, streak, leaderboard rank, and streak summary metrics.
- Number transitions animate opacity and a small vertical offset only. Values remain in normal document flow and use tabular numerals to avoid width jitter.
- Respect the user's reduced-motion preference.
- Applied the number primitive to navbar XP/streak indicators, leaderboard rank/streak/XP readouts, and streak heatmap summary.
- Tuned the workspace route entrance transition without changing route layout or adding overlays.

## Existing animation systems retained
The app already includes tab-panel transitions, animated leaderboard row layout changes, rank-rise indicators, streak flame effects, promotion shimmer, trophy motion, streak celebrations, and a promotion celebration modal. This phase builds on those systems rather than layering duplicate effects over the same elements.

## No-overlap safeguards
- No new fixed or absolute-positioned animation layers were added.
- AnimatedNumber remains inline-block in normal flow; it does not scale or change surrounding layout.
- Existing cards, buttons, navigation, dialogs, and leaderboard rows retain their layout dimensions.
- Decorative motion must never intercept pointer events or cover interactive controls.
- Reduced-motion users receive a zero-duration number transition.

## Verification
Static source review only. Run the repository's Vitest suite, TypeScript check, and production build in CI. Verify at narrow phone, tablet, and desktop widths before merge. This PR is intentionally draft and is not deployed.
