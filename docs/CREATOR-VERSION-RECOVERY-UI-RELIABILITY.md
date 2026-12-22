# Creator Studio version recovery UI reliability

## Findings addressed
The version recovery API and client method existed, but the resource viewer did not expose the restore callback. The version selector also contained an escaped newline sequence in its change handler, preventing the handler from being valid TypeScript/TSX.

## Changes
1. **Restore action wiring**
   - Added the restore callback and in-progress state to the resource viewer contract.
   - Shows the restore action only after a historical version is selected and a restore handler is supplied.
   - Hides it for the latest version and for guest/sample viewers that do not provide the authenticated handler.
   - Disables the action while a restore request is in progress.

2. **Workspace safety**
   - Connected the resource viewer action to the existing authenticated restore client.
   - Prevents duplicate restore submissions while a request is pending.
   - Captures the current account and session and checks them again before applying the response to the workspace.
   - Refreshes the active resource, version history, and library entry after a successful restore.

3. **Regression coverage**
   - Added component-level tests for historical version selection, restore callback invocation, disabled in-progress state, and the absence of the action when no handler is provided.
   - Corrected the version selector's malformed escaped newline.

## Verification
The tests are committed but have not been executed in this environment. GitHub Actions results should be checked on the pull request before merge. No production deployment is included.
