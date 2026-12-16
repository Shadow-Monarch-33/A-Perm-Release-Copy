# A Perm data recovery rehearsal

## Verified locally

In the isolated Social test container, two new databases were created from
`template0`. The first received only schema definitions from the isolated
environment for Auth, public app data, Storage, sync and Social. Its rows
were all written for this test; neither the live nor the regular preview
database was read. A custom-format dump of this scratch database was restored
to the second. Both scratch databases were then removed.

The destination contained the synthetic Auth identity, linked profile,
session and solve with the expected values, a private Social profile that
the guest RPC refused to show, private avatar bucket/object metadata, and
the sync and Storage row policy definitions. The test intentionally omitted
provider role ownership and ACLs and did not copy object bytes, provider
secrets, or unrelated managed schemas. Finding the policy definitions and
denying a guest projection does not certify hosted role privileges or avatar
download authorization.

## Owner sign-off for a hosted rehearsal

1. Record approved source and separate restore project IDs. Use read/backup-only
   source access where supported and a separate, temporary principal with writes
   only to the isolated restore target. Recheck both IDs before any write. Never
   restore into, reset, or overwrite the source. Keep archive access restricted;
   don't attach database dumps or credentials to logs or issues.
2. Rehearse with synthetic data on a hosted recovery target. Confirm the
   provider’s backup coverage and age, and record recovery time and the oldest
   recoverable point. Restore app schema/rows and validate actual roles, grants
   and policies from separate guest and owner sessions; verify a synthetic
   identity can read its synced history and a guest cannot.
3. Restore private avatar bytes via a separately approved storage export or
   provider mechanism, verify a download as the owner and denial as an
   unauthorized viewer, and confirm Auth login/recovery and Social profile
   permissions. Storage metadata alone does not restore files.
4. Review Cloudflare Durable Object recovery independently for room state and
   published highlights. Record coverage gaps, runtime config/secrets that must
   be re-provisioned, recovery time, owner, review date and the rollback decision.
   Revoke temporary write access and remove approved scratch archives and
   targets after verification. See the [deployment runbook](DEPLOYMENT_RUNBOOK.md).

Hosted recovery, real provider backups/PITR, provider role restoration,
Durable Objects, and avatar object bytes have not been verified by this rehearsal.
