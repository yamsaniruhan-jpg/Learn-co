# Creator Studio version recovery UI

This phase connects the version-recovery API to the existing Creator Studio resource viewer.

## 1. Client integration
- Adds a typed client method for the authenticated version restore endpoint.
- Encodes the resource ID in the request path and returns the updated resource plus refreshed history.
- Surfaces server-provided error messages to the UI.

## 2. Resource viewer
- Keeps the existing version selector as a preview control.
- Shows a clearly labelled **Restore this version** action when a historical version is selected.
- The action is hidden when the latest version is selected and is unavailable in guest mode.
- The selected version follows the active resource after a successful restore.

## 3. Workspace state
- Calls the owner-authenticated restore endpoint.
- Replaces the active resource with the newly restored version and refreshes the version list.
- Updates the library entry and shows success or failure feedback.
- Existing history remains intact because the API creates a new version rather than overwriting the selected snapshot.

## Verification boundaries
The server-side restore route and its regression coverage are in the preceding Creator Studio version-history phase. This PR adds the frontend integration. CI must complete before treating typecheck, tests, or production build as passing. No production deployment is included.
