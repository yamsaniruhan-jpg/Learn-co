# Creator Studio version history and recovery

This phase makes content snapshots safer and adds an owner-authenticated restore workflow without replacing the existing resource model.

## 1. Snapshot integrity
- Content edits create independent JSON snapshots rather than retaining mutable object references.
- Version numbers advance beyond both the current resource version and the recorded history maximum.
- Version listing sorts a copy, so reading history does not mutate stored order.

## 2. Recovery behavior
- Owners can restore a prior content version through `POST /api/creator/resources/:id/versions/:versionNumber/restore`.
- A restore appends a new version with a clear changelog; it never overwrites or deletes the selected historical entry.
- Invalid version numbers return 400; missing resources or versions return 404.
- Existing authentication and ownership checks remain in force.

## 3. Regression coverage
- Covers malformed and missing version requests.
- Covers edit → restore → inspect history, including monotonic version numbers and preservation of the intermediate snapshot.

## Scope and verification
This is content-version recovery, not deleted-resource recovery. Existing resource deletion behavior is unchanged. Run the repository CI checks before treating the changes as verified. No production deployment is included.
