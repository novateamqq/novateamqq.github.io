-- Disposable NOVA NEXT Cloudflare D1 proof-of-concept schema.
-- Synthetic test identities only. Not a production migration.
-- Firebase UID authenticates an external identity; NOVA owns all roles and member links.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  account_id TEXT PRIMARY KEY,
  firebase_uid TEXT NOT NULL UNIQUE,
  account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended', 'closed')),
  role TEXT NOT NULL DEFAULT 'guest'
    CHECK (role IN ('guest', 'member', 'moderator', 'administrator', 'owner')),
  member_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (
    (role = 'guest' AND member_id IS NULL)
    OR
    (role IN ('member', 'moderator', 'administrator', 'owner') AND member_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS account_permissions (
  account_id TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE RESTRICT,
  permission_key TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  granted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (account_id, permission_key)
);

CREATE INDEX IF NOT EXISTS idx_accounts_firebase_uid
  ON accounts(firebase_uid);

-- Quest data is intentionally not added yet. First prove identity and server-side
-- account resolution before introducing progress, attempts, answers, or rewards.
