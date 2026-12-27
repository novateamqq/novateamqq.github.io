PRAGMA foreign_keys = ON;

CREATE TABLE permission_catalog (
  permission_key TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  is_sensitive INTEGER NOT NULL DEFAULT 0
    CHECK (is_sensitive IN (0, 1)),
  is_delegable INTEGER NOT NULL DEFAULT 0
    CHECK (is_delegable IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE permission_scope_rules (
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL
    CHECK (scope_type IN (
      'platform', 'member', 'report', 'quest',
      'event', 'artifact', 'promocode'
    )),
  PRIMARY KEY (permission_key, scope_type)
);

CREATE TABLE role_permissions (
  role TEXT NOT NULL
    CHECK (role IN ('guest', 'member', 'moderator', 'administrator', 'owner')),
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_mode TEXT NOT NULL
    CHECK (scope_mode IN ('platform', 'self', 'assigned', 'object')),
  PRIMARY KEY (role, permission_key)
);

CREATE TABLE permission_delegation_rules (
  grantor_role TEXT NOT NULL
    CHECK (grantor_role IN ('administrator', 'owner')),
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL,
  max_duration_days INTEGER NOT NULL
    CHECK (max_duration_days BETWEEN 1 AND 90),
  is_enabled INTEGER NOT NULL DEFAULT 1
    CHECK (is_enabled IN (0, 1)),
  updated_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (grantor_role, permission_key, scope_type),
  FOREIGN KEY (permission_key, scope_type)
    REFERENCES permission_scope_rules(permission_key, scope_type)
    ON DELETE RESTRICT
);

CREATE TABLE permission_grants (
  grant_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  permission_key TEXT NOT NULL
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  scope_type TEXT NOT NULL,
  scope_id TEXT,
  granted_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  revoked_by_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  created_from TEXT,
  CHECK (expires_at > granted_at),
  CHECK (
    (scope_type = 'platform' AND scope_id IS NULL)
    OR
    (scope_type <> 'platform' AND scope_id IS NOT NULL AND length(trim(scope_id)) > 0)
  ),
  CHECK (
    (revoked_at IS NULL AND revoked_by_account_id IS NULL)
    OR
    (revoked_at IS NOT NULL AND revoked_by_account_id IS NOT NULL)
  ),
  FOREIGN KEY (permission_key, scope_type)
    REFERENCES permission_scope_rules(permission_key, scope_type)
    ON DELETE RESTRICT
);

CREATE INDEX idx_permission_grants_account_permission
  ON permission_grants(account_id, permission_key);

CREATE INDEX idx_permission_grants_expiry
  ON permission_grants(expires_at)
  WHERE revoked_at IS NULL;

CREATE TABLE access_audit_log (
  audit_id TEXT PRIMARY KEY,
  actor_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  event_type TEXT NOT NULL,
  subject_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  permission_key TEXT
    REFERENCES permission_catalog(permission_key) ON DELETE RESTRICT,
  grant_id TEXT
    REFERENCES permission_grants(grant_id) ON DELETE RESTRICT,
  scope_type TEXT,
  scope_id TEXT,
  reason TEXT,
  metadata_json TEXT
    CHECK (metadata_json IS NULL OR json_valid(metadata_json)),
  occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_access_audit_subject_time
  ON access_audit_log(subject_account_id, occurred_at);

CREATE INDEX idx_access_audit_actor_time
  ON access_audit_log(actor_account_id, occurred_at);

CREATE TABLE critical_action_requests (
  request_id TEXT PRIMARY KEY,
  action_key TEXT NOT NULL,
  requested_by_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  target_account_id TEXT
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  target_type TEXT,
  target_id TEXT,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  payload_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'executed', 'expired', 'cancelled')),
  required_approvals INTEGER NOT NULL DEFAULT 2
    CHECK (required_approvals >= 2),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  executed_at TEXT
);

CREATE INDEX idx_critical_action_requests_status_expiry
  ON critical_action_requests(status, expires_at);

CREATE TABLE critical_action_approvals (
  request_id TEXT NOT NULL
    REFERENCES critical_action_requests(request_id) ON DELETE RESTRICT,
  approver_account_id TEXT NOT NULL
    REFERENCES accounts(account_id) ON DELETE RESTRICT,
  decision TEXT NOT NULL
    CHECK (decision IN ('approved', 'rejected')),
  reason TEXT,
  decided_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (request_id, approver_account_id)
);

CREATE INDEX idx_critical_approvals_account
  ON critical_action_approvals(approver_account_id, decided_at);

-- Append-only audit protection in the disposable test schema.
CREATE TRIGGER trg_access_audit_log_no_update
BEFORE UPDATE ON access_audit_log
BEGIN
  SELECT RAISE(ABORT, 'access_audit_log is append-only');
END;

CREATE TRIGGER trg_access_audit_log_no_delete
BEFORE DELETE ON access_audit_log
BEGIN
  SELECT RAISE(ABORT, 'access_audit_log is append-only');
END;
