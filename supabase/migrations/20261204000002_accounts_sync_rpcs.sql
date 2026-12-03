-- Audited RPC surface for A Perm optional account sync.
-- Every RPC derives ownership exclusively from auth.uid() and locks account_state for serialization.

CREATE OR REPLACE FUNCTION public.sync_ensure_account()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, aperm_sync
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state aperm_sync.account_state%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  INSERT INTO aperm_sync.account_state (account_id)
  VALUES (v_uid)
  ON CONFLICT (account_id) DO NOTHING;

  SELECT * INTO v_state
  FROM aperm_sync.account_state
  WHERE account_id = v_uid;

  IF v_state.status <> 'active' THEN
    RAISE EXCEPTION 'Account is inactive or deleted' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'account_id', v_state.account_id,
    'status', v_state.status,
    'change_counter', v_state.change_counter
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_push(ops jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, aperm_sync
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state aperm_sync.account_state%ROWTYPE;
  v_op jsonb;
  v_op_id text;
  v_kind text;
  v_entity_id text;
  v_mutation text;
  v_payload jsonb;
  v_field_patch jsonb;
  v_observed_versions jsonb;
  v_predecessor_id text;
  v_digest text;
  v_receipt aperm_sync.operation_receipts%ROWTYPE;
  v_pred_receipt aperm_sync.operation_receipts%ROWTYPE;
  v_existing aperm_sync.entities%ROWTYPE;
  v_parent aperm_sync.entities%ROWTYPE;
  v_session_id text;
  v_new_versions jsonb;
  v_new_payload jsonb;
  v_new_rev bigint;
  v_patch_key text;
  v_conflict_reason text;
  v_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_child record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF ops IS NULL OR jsonb_typeof(ops) <> 'array' THEN
    RAISE EXCEPTION 'ops must be a JSON array' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(ops) > 50 THEN
    RAISE EXCEPTION 'Batch exceeds maximum of 50 operations' USING ERRCODE = '22023';
  END IF;

  INSERT INTO aperm_sync.account_state (account_id)
  VALUES (v_uid)
  ON CONFLICT (account_id) DO NOTHING;

  SELECT * INTO v_state
  FROM aperm_sync.account_state
  WHERE account_id = v_uid
  FOR UPDATE;

  IF v_state.status <> 'active' THEN
    RAISE EXCEPTION 'Account is inactive or deleted' USING ERRCODE = '42501';
  END IF;

  FOR v_op IN SELECT * FROM jsonb_array_elements(ops)
  LOOP
    IF pg_column_size(v_op) > 32768 THEN
      RAISE EXCEPTION 'Operation payload exceeds 32KB limit' USING ERRCODE = '22023';
    END IF;

    v_op_id := v_op->>'opId';
    v_kind := v_op->>'kind';
    v_entity_id := v_op->>'entityId';
    v_mutation := v_op->>'mutation';
    v_payload := COALESCE(v_op->'payload', '{}'::jsonb);
    v_field_patch := v_op->'fieldPatch';
    v_observed_versions := COALESCE(v_op->'observedFieldVersions', '{}'::jsonb);
    v_predecessor_id := v_op->>'predecessorOpId';

    IF v_op_id IS NULL OR char_length(v_op_id) NOT BETWEEN 1 AND 128
       OR v_kind NOT IN ('solve', 'session', 'favorite', 'practice', 'execution')
       OR v_entity_id IS NULL OR char_length(v_entity_id) NOT BETWEEN 1 AND 200
       OR v_mutation NOT IN ('create', 'update', 'delete') THEN
      v_result := jsonb_build_object(
        'opId', COALESCE(v_op_id, ''),
        'outcome', 'error',
        'reason', 'Invalid operation envelope'
      );
      v_results := v_results || jsonb_build_array(v_result);
      CONTINUE;
    END IF;

    v_digest := encode(
      sha256(convert_to(
        jsonb_build_object(
          'kind', v_kind,
          'entityId', v_entity_id,
          'mutation', v_mutation,
          'payload', v_payload,
          'fieldPatch', v_field_patch
        )::text,
        'UTF8'
      )),
      'hex'
    );

    SELECT * INTO v_receipt
    FROM aperm_sync.operation_receipts
    WHERE account_id = v_uid AND op_id = v_op_id;

    IF FOUND THEN
      IF v_receipt.payload_digest = v_digest THEN
        v_results := v_results || jsonb_build_array(
          v_receipt.result || jsonb_build_object('outcome', 'duplicate')
        );
      ELSE
        v_results := v_results || jsonb_build_array(jsonb_build_object(
          'opId', v_op_id,
          'outcome', 'error',
          'reason', 'Reused opId with differing payload'
        ));
      END IF;
      CONTINUE;
    END IF;

    IF v_predecessor_id IS NOT NULL THEN
      SELECT * INTO v_pred_receipt
      FROM aperm_sync.operation_receipts
      WHERE account_id = v_uid AND op_id = v_predecessor_id;

      IF FOUND AND v_pred_receipt.outcome IN ('conflict', 'error') THEN
        v_result := jsonb_build_object(
          'opId', v_op_id,
          'outcome', 'conflict',
          'reason', 'Dependent operation paused because predecessor failed'
        );
        INSERT INTO aperm_sync.operation_receipts (account_id, op_id, payload_digest, outcome, result)
        VALUES (v_uid, v_op_id, v_digest, 'conflict', v_result);
        v_results := v_results || jsonb_build_array(v_result);
        CONTINUE;
      END IF;
    END IF;

    SELECT * INTO v_existing
    FROM aperm_sync.entities
    WHERE account_id = v_uid AND kind = v_kind AND entity_id = v_entity_id
    FOR UPDATE;

    v_conflict_reason := NULL;

    IF v_mutation = 'delete' THEN
      IF NOT FOUND THEN
        v_new_rev := 1;
        v_new_versions := '{}'::jsonb;
        INSERT INTO aperm_sync.entities (account_id, kind, entity_id, payload, field_versions, deleted, revision)
        VALUES (v_uid, v_kind, v_entity_id, jsonb_build_object('id', v_entity_id), v_new_versions, true, v_new_rev);

        v_state.change_counter := v_state.change_counter + 1;
        INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
        VALUES (v_uid, v_state.change_counter, v_kind, v_entity_id, jsonb_build_object('id', v_entity_id), v_new_versions, true, v_new_rev);
      ELSIF NOT v_existing.deleted THEN
        v_new_rev := v_existing.revision + 1;
        v_new_versions := v_existing.field_versions;
        UPDATE aperm_sync.entities
        SET deleted = true, revision = v_new_rev, updated_at = now()
        WHERE account_id = v_uid AND kind = v_kind AND entity_id = v_entity_id;

        v_state.change_counter := v_state.change_counter + 1;
        INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
        VALUES (v_uid, v_state.change_counter, v_kind, v_entity_id, v_existing.payload, v_new_versions, true, v_new_rev);
      ELSE
        v_new_rev := v_existing.revision;
        v_new_versions := v_existing.field_versions;
      END IF;

      -- Session deletion atomically tombstones child solves in the same transaction.
      IF v_kind = 'session' THEN
        FOR v_child IN
          SELECT * FROM aperm_sync.entities
          WHERE account_id = v_uid AND kind = 'solve' AND NOT deleted
            AND payload->>'sessionId' = v_entity_id
          FOR UPDATE
        LOOP
          UPDATE aperm_sync.entities
          SET deleted = true, revision = v_child.revision + 1, updated_at = now()
          WHERE account_id = v_uid AND kind = 'solve' AND entity_id = v_child.entity_id;

          v_state.change_counter := v_state.change_counter + 1;
          INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_state.change_counter, 'solve', v_child.entity_id, v_child.payload, v_child.field_versions, true, v_child.revision + 1);
        END LOOP;
      END IF;

      v_result := jsonb_build_object(
        'opId', v_op_id,
        'outcome', 'accepted',
        'revision', v_new_rev,
        'fieldVersions', v_new_versions,
        'deleted', true
      );

    ELSIF v_mutation = 'create' THEN
      IF FOUND THEN
        IF v_existing.deleted THEN
          v_conflict_reason := 'Cannot recreate deleted entity';
        ELSIF v_existing.payload = v_payload THEN
          v_new_rev := v_existing.revision;
          v_new_versions := v_existing.field_versions;
          v_result := jsonb_build_object(
            'opId', v_op_id,
            'outcome', 'accepted',
            'revision', v_new_rev,
            'fieldVersions', v_new_versions,
            'deleted', false,
            'canonicalPayload', v_existing.payload
          );
        ELSE
          v_conflict_reason := 'Conflicting content for existing entity ID';
        END IF;
      ELSE
        IF v_kind = 'solve' THEN
          v_session_id := v_payload->>'sessionId';
          IF v_session_id IS NOT NULL THEN
            SELECT * INTO v_parent
            FROM aperm_sync.entities
            WHERE account_id = v_uid AND kind = 'session' AND entity_id = v_session_id;
            IF FOUND AND v_parent.deleted THEN
              v_conflict_reason := 'Parent session was deleted';
            END IF;
          END IF;
        END IF;

        IF v_conflict_reason IS NULL THEN
          v_new_rev := 1;
          v_new_versions := '{}'::jsonb;
          INSERT INTO aperm_sync.entities (account_id, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_kind, v_entity_id, v_payload, v_new_versions, false, v_new_rev);

          v_state.change_counter := v_state.change_counter + 1;
          INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_state.change_counter, v_kind, v_entity_id, v_payload, v_new_versions, false, v_new_rev);

          v_result := jsonb_build_object(
            'opId', v_op_id,
            'outcome', 'accepted',
            'revision', v_new_rev,
            'fieldVersions', v_new_versions,
            'deleted', false,
            'canonicalPayload', v_payload
          );
        END IF;
      END IF;

    ELSIF v_mutation = 'update' THEN
      IF NOT FOUND THEN
        IF v_kind = 'favorite' THEN
          v_new_rev := 1;
          v_new_versions := jsonb_build_object('starred', 1);
          INSERT INTO aperm_sync.entities (account_id, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_kind, v_entity_id, v_payload, v_new_versions, false, v_new_rev);

          v_state.change_counter := v_state.change_counter + 1;
          INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_state.change_counter, v_kind, v_entity_id, v_payload, v_new_versions, false, v_new_rev);

          v_result := jsonb_build_object(
            'opId', v_op_id,
            'outcome', 'accepted',
            'revision', v_new_rev,
            'fieldVersions', v_new_versions,
            'deleted', false,
            'canonicalPayload', v_payload
          );
        ELSE
          v_conflict_reason := 'Entity not found';
        END IF;
      ELSIF v_existing.deleted THEN
        v_conflict_reason := 'Entity was deleted';
      ELSIF v_kind = 'practice' THEN
        v_conflict_reason := 'Completed practice records are immutable';
      ELSE
        v_new_versions := v_existing.field_versions;
        v_new_payload := v_existing.payload;

        IF v_field_patch IS NOT NULL AND jsonb_typeof(v_field_patch) = 'object' THEN
          FOR v_patch_key IN SELECT jsonb_object_keys(v_field_patch)
          LOOP
            IF COALESCE((v_existing.field_versions->>v_patch_key)::bigint, 0) <>
               COALESCE((v_observed_versions->>v_patch_key)::bigint, 0) THEN
              v_conflict_reason := format('Field %s was modified on another device', v_patch_key);
              EXIT;
            END IF;
            v_new_versions := jsonb_set(
              v_new_versions,
              ARRAY[v_patch_key],
              to_jsonb(COALESCE((v_existing.field_versions->>v_patch_key)::bigint, 0) + 1)
            );
            v_new_payload := jsonb_set(v_new_payload, ARRAY[v_patch_key], v_field_patch->v_patch_key);
          END LOOP;
        ELSE
          v_new_payload := v_payload;
        END IF;

        IF v_conflict_reason IS NULL THEN
          v_new_rev := v_existing.revision + 1;
          UPDATE aperm_sync.entities
          SET payload = v_new_payload, field_versions = v_new_versions, revision = v_new_rev, updated_at = now()
          WHERE account_id = v_uid AND kind = v_kind AND entity_id = v_entity_id;

          v_state.change_counter := v_state.change_counter + 1;
          INSERT INTO aperm_sync.change_log (account_id, seq, kind, entity_id, payload, field_versions, deleted, revision)
          VALUES (v_uid, v_state.change_counter, v_kind, v_entity_id, v_new_payload, v_new_versions, false, v_new_rev);

          v_result := jsonb_build_object(
            'opId', v_op_id,
            'outcome', 'accepted',
            'revision', v_new_rev,
            'fieldVersions', v_new_versions,
            'deleted', false,
            'canonicalPayload', v_new_payload
          );
        END IF;
      END IF;
    END IF;

    IF v_conflict_reason IS NOT NULL THEN
      v_result := jsonb_build_object(
        'opId', v_op_id,
        'outcome', 'conflict',
        'reason', v_conflict_reason,
        'revision', COALESCE(v_existing.revision, 0),
        'fieldVersions', COALESCE(v_existing.field_versions, '{}'::jsonb),
        'deleted', COALESCE(v_existing.deleted, false),
        'canonicalPayload', COALESCE(v_existing.payload, '{}'::jsonb)
      );
      INSERT INTO aperm_sync.operation_receipts (account_id, op_id, payload_digest, outcome, result)
      VALUES (v_uid, v_op_id, v_digest, 'conflict', v_result);
    ELSE
      INSERT INTO aperm_sync.operation_receipts (account_id, op_id, payload_digest, outcome, result)
      VALUES (v_uid, v_op_id, v_digest, 'accepted', v_result);
    END IF;

    v_results := v_results || jsonb_build_array(v_result);
  END LOOP;

  UPDATE aperm_sync.account_state
  SET change_counter = v_state.change_counter, updated_at = now()
  WHERE account_id = v_uid;

  RETURN v_results;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_pull(after_cursor bigint DEFAULT 0, page_limit integer DEFAULT 100)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, aperm_sync
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state aperm_sync.account_state%ROWTYPE;
  v_limit integer := LEAST(GREATEST(COALESCE(page_limit, 100), 1), 200);
  v_after bigint := GREATEST(COALESCE(after_cursor, 0), 0);
  v_changes jsonb := '[]'::jsonb;
  v_next_cursor bigint := v_after;
  v_count integer := 0;
  v_row record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  INSERT INTO aperm_sync.account_state (account_id)
  VALUES (v_uid)
  ON CONFLICT (account_id) DO NOTHING;

  SELECT * INTO v_state
  FROM aperm_sync.account_state
  WHERE account_id = v_uid;

  IF v_state.status <> 'active' THEN
    RAISE EXCEPTION 'Account is inactive or deleted' USING ERRCODE = '42501';
  END IF;

  FOR v_row IN
    SELECT seq, kind, entity_id, payload, field_versions, deleted, revision
    FROM aperm_sync.change_log
    WHERE account_id = v_uid
      AND seq > v_after
      AND seq <= v_state.change_counter
    ORDER BY seq ASC
    LIMIT v_limit
  LOOP
    v_count := v_count + 1;
    v_next_cursor := v_row.seq;
    v_changes := v_changes || jsonb_build_array(jsonb_build_object(
      'seq', v_row.seq,
      'kind', v_row.kind,
      'entityId', v_row.entity_id,
      'payload', v_row.payload,
      'fieldVersions', v_row.field_versions,
      'deleted', v_row.deleted,
      'revision', v_row.revision
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'watermark', v_state.change_counter,
    'nextCursor', v_next_cursor,
    'hasMore', (v_next_cursor < v_state.change_counter AND v_count = v_limit),
    'changes', v_changes
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_begin_delete()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, aperm_sync
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  UPDATE aperm_sync.account_state
  SET status = 'deleting', deleted_at = now(), updated_at = now()
  WHERE account_id = v_uid;

  RETURN jsonb_build_object('account_id', v_uid, 'status', 'deleting');
END;
$$;

REVOKE ALL ON FUNCTION public.sync_ensure_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_ensure_account() TO authenticated;

REVOKE ALL ON FUNCTION public.sync_push(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_push(jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.sync_pull(bigint, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_pull(bigint, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.sync_begin_delete() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_begin_delete() TO authenticated;
