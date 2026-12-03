-- Private schema for A Perm optional account sync.
-- Never exposed directly via PostgREST; accessed only via audited SECURITY DEFINER RPCs.

CREATE SCHEMA IF NOT EXISTS aperm_sync;

REVOKE ALL ON SCHEMA aperm_sync FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS aperm_sync.account_state (
  account_id uuid PRIMARY KEY,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deleting', 'deleted')),
  change_counter bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS aperm_sync.entities (
  account_id uuid NOT NULL REFERENCES aperm_sync.account_state(account_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('solve', 'session', 'favorite', 'practice', 'execution')),
  entity_id text NOT NULL CHECK (char_length(entity_id) BETWEEN 1 AND 200),
  payload jsonb NOT NULL,
  field_versions jsonb NOT NULL DEFAULT '{}'::jsonb,
  deleted boolean NOT NULL DEFAULT false,
  revision bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, kind, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_aperm_entities_account_kind
  ON aperm_sync.entities (account_id, kind)
  WHERE NOT deleted;

CREATE TABLE IF NOT EXISTS aperm_sync.operation_receipts (
  account_id uuid NOT NULL REFERENCES aperm_sync.account_state(account_id) ON DELETE CASCADE,
  op_id text NOT NULL CHECK (char_length(op_id) BETWEEN 1 AND 128),
  payload_digest text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'conflict', 'error')),
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, op_id)
);

CREATE TABLE IF NOT EXISTS aperm_sync.change_log (
  account_id uuid NOT NULL REFERENCES aperm_sync.account_state(account_id) ON DELETE CASCADE,
  seq bigint NOT NULL,
  kind text NOT NULL CHECK (kind IN ('solve', 'session', 'favorite', 'practice', 'execution')),
  entity_id text NOT NULL,
  payload jsonb NOT NULL,
  field_versions jsonb NOT NULL,
  deleted boolean NOT NULL,
  revision bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, seq)
);

ALTER TABLE aperm_sync.account_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.account_state FORCE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.entities FORCE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.operation_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.operation_receipts FORCE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.change_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE aperm_sync.change_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS account_state_owner ON aperm_sync.account_state;
CREATE POLICY account_state_owner ON aperm_sync.account_state
  FOR ALL USING (account_id = auth.uid()) WITH CHECK (account_id = auth.uid());

DROP POLICY IF EXISTS entities_owner ON aperm_sync.entities;
CREATE POLICY entities_owner ON aperm_sync.entities
  FOR ALL USING (account_id = auth.uid()) WITH CHECK (account_id = auth.uid());

DROP POLICY IF EXISTS receipts_owner ON aperm_sync.operation_receipts;
CREATE POLICY receipts_owner ON aperm_sync.operation_receipts
  FOR ALL USING (account_id = auth.uid()) WITH CHECK (account_id = auth.uid());

DROP POLICY IF EXISTS change_log_owner ON aperm_sync.change_log;
CREATE POLICY change_log_owner ON aperm_sync.change_log
  FOR ALL USING (account_id = auth.uid()) WITH CHECK (account_id = auth.uid());

REVOKE ALL ON ALL TABLES IN SCHEMA aperm_sync FROM PUBLIC, anon, authenticated;
