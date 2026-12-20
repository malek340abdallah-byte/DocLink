-- Run as postgres after migration.
-- Zero rows means all listed checks passed.

WITH expected(name, policy) AS (VALUES
  ('appointments', NULL),
  ('availability_exceptions', NULL),
  ('availability_rules', NULL),
  ('clinic_staff_invitations', NULL),
  ('clinics', NULL),
  ('doctor_clinic_assignments', NULL),
  ('doctors', NULL),
  ('clinic_memberships', 'clinic_memberships_select_own'),
  ('patients', 'patients_select_own'),
  ('_prisma_migrations', NULL)
),

objects AS (
  SELECT e.*, c.oid, c.relrowsecurity
  FROM expected e
  LEFT JOIN pg_class c
    ON c.relname = e.name
    AND c.relkind IN ('r','p')
    AND c.relnamespace = 'public'::regnamespace
),

permissions AS (
  SELECT
    o.*,
    r.role_name,
    p.priv,

    CASE
      WHEN priv IN (
        'SELECT','INSERT','UPDATE','REFERENCES'
      )
      THEN has_any_column_privilege(
        r.role_name, o.oid, priv
      )
      ELSE has_table_privilege(
        r.role_name, o.oid, priv
      )
    END AS any_access,

    has_table_privilege(
      r.role_name, o.oid, priv
    ) AS full_access,

    CASE
      WHEN role_name = 'postgres' THEN true
      WHEN name = '_prisma_migrations' THEN false
      WHEN role_name = 'service_role' THEN true
      ELSE role_name = 'authenticated'
        AND policy IS NOT NULL
        AND priv = 'SELECT'
    END AS wanted

  FROM objects o

  CROSS JOIN (
    VALUES
      ('anon'),
      ('authenticated'),
      ('postgres'),
      ('service_role')
  ) r(role_name)

  CROSS JOIN unnest(ARRAY[
    'SELECT','INSERT','UPDATE','DELETE',
    'REFERENCES','TRIGGER','TRUNCATE','MAINTAIN'
  ]) p(priv)

  WHERE o.oid IS NOT NULL
  AND (
    r.role_name IN ('anon','authenticated')
    OR priv IN ('SELECT','INSERT','UPDATE','DELETE')
    OR (
      name = '_prisma_migrations'
      AND role_name = 'service_role'
    )
  )
)

SELECT
  name AS object_name,
  'missing table' AS issue
FROM objects
WHERE oid IS NULL

UNION ALL

SELECT name, 'RLS disabled'
FROM objects
WHERE name <> '_prisma_migrations'
AND NOT relrowsecurity

UNION ALL

SELECT
  name,
  role_name ||
  CASE
    WHEN wanted THEN ' missing '
    ELSE ' unexpected '
  END || priv
FROM permissions
WHERE (wanted AND NOT full_access)
OR (NOT wanted AND any_access)

UNION ALL

SELECT
  o.name,
  'check SELECT policy or extra policies'
FROM objects o
WHERE (
  SELECT count(*)
  FROM pg_policies p
  WHERE p.schemaname = 'public'
  AND p.tablename = o.name
) <> CASE
  WHEN policy IS NULL THEN 0
  ELSE 1
END
OR (
  policy IS NOT NULL
  AND NOT EXISTS (
    SELECT FROM pg_policies p
    WHERE p.schemaname = 'public'
    AND p.tablename = o.name
    AND p.policyname = o.policy
    AND p.cmd = 'SELECT'
    AND p.roles = ARRAY['authenticated']::name[]
    AND p.permissive = 'PERMISSIVE'
    AND regexp_replace(
      p.qual, '[[:space:]]', '', 'g'
    ) = '(auth_user_id=(SELECTauth.uid()ASuid))'
  )
)

UNION ALL

SELECT DISTINCT
  CASE d.defaclobjtype
    WHEN 'r' THEN 'future tables'
    ELSE 'future sequences'
  END,
  r.role_name || ' default ' || a.privilege_type

FROM pg_default_acl d
CROSS JOIN LATERAL aclexplode(d.defaclacl) a
CROSS JOIN (
  VALUES ('anon'), ('authenticated')
) r(role_name)

WHERE d.defaclrole = 'postgres'::regrole
AND d.defaclnamespace IN (0, 'public'::regnamespace)
AND d.defaclobjtype IN ('r','S')
AND CASE
  WHEN a.grantee = 0 THEN true
  ELSE pg_has_role(
    r.role_name, a.grantee, 'USAGE'
  )
END

ORDER BY 1, 2;
