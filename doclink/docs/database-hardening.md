# DocLink Database Security Hardening

**Audit date:** December 19, 2026
**Environment:** Supabase — doclink-dev
**Database:** PostgreSQL
**ORM:** Prisma

## 1. Objective

Improve database security through least-privilege access,
Row Level Security (RLS), data integrity validation and
reproducible permission management.

## 2. Database Audit Results

| Check | Result |
|---|---|
| Application tables | 9 |
| Existing successful migrations | 9 |
| Constraints reviewed | 43 |
| Data integrity checks | 11 |
| Detected integrity violations | 0 |
| Application tables with RLS | 9/9 |
| Security definer functions in audited schemas | 0 |
| Automatic exposure of new tables | Disabled |

## 3. Access Control

| Role | Direct application table access |
|---|---|
| anon | None |
| authenticated | SELECT on patients and clinic_memberships |
| service_role | Existing backend permissions preserved |
| postgres | Existing administrative permissions preserved |

Authenticated reads remain restricted by existing
ownership policies using auth.uid().

Privileged backend operations must independently
enforce authentication, authorization and clinic isolation.

## 4. Security Improvements

- Restricted direct access to Prisma migration history.
- Removed unnecessary client CRUD privileges.
- Removed TRUNCATE, REFERENCES, TRIGGER and MAINTAIN.
- Preserved existing ownership policies.
- Restricted default privileges for future tables
  and sequences created by postgres in public.
- Disabled automatic table exposure in Supabase.

The migration preserves existing application data
and existing RLS policies.

The Supabase automatic exposure setting must also
be checked separately in each environment.

## 5. Migration

Migration directory:

20261219153000_harden_data_api_privileges

Prerequisites:

- PostgreSQL 17 or compatible Supabase environment.
- Existing DocLink migrations applied.
- Supabase database roles available.
- Migration connection configured for postgres.
- DIRECT_URL configured securely.

From the doclink application directory, inspect
migration status before deployment.

    npx prisma migrate status --config prisma7.config.ts

After reviewing the target environment and pending
migrations, deploy through Prisma.

    npx prisma migrate deploy --config prisma7.config.ts

Existing migration history must remain intact.

## 6. Verification

Run the read-only verification script:

[scripts/verify-database-privileges.sql](../scripts/verify-database-privileges.sql)

Expected result: zero rows.

Any returned row represents a discrepancy requiring review.

The script checks:

- Expected tables and RLS configuration.
- Table-level and column-level privileges.
- Existing ownership policy definitions.
- Backend CRUD permissions.
- Default table and sequence privileges.
- Prisma migration history access.

## 7. Testing Evidence

The migration was tested using an isolated PostgreSQL
17.5 environment with simulated Supabase roles and
an auth.uid() stub.

The following checks passed:

- Replay of all nine existing migrations.
- Repeated execution of the hardening migration.
- Patient and clinic membership isolation.
- Anonymous patient read denial.
- Authenticated patient update denial.
- Future table and sequence restrictions.
- Detection of deliberately introduced privilege drift.

These tests cover database behavior. Hosted application
integration requires separate verification.

## 8. Remaining Regression Tests

- [ ] Patient authentication and profile management.
- [ ] Doctor and clinic discovery.
- [ ] Appointment booking and cancellation.
- [ ] Cross-clinic authorization.
- [ ] Expired staff invitation rejection (HTTP 410).
- [ ] Reused invitation rejection (HTTP 409).
- [ ] Invalid and expired session handling.
- [ ] Prisma deployment against staging.
- [ ] Performance testing with representative workloads.

## 9. Recovery Strategy

Capture existing permissions before deployment.

If an application operation fails because of a missing
permission, identify the affected role and operation.

Restore only the required, reviewed privileges through
a corrective migration.

Keep RLS enabled and repeat isolation tests before
resuming deployment.

## 10. Status

Database privilege hardening was applied and verified
manually in doclink-dev.

Application regression testing and staging deployment
verification remain pending.
