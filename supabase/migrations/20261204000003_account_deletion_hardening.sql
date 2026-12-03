-- Harden account deletion: revoke public/authenticated access to sync_begin_delete
-- and provide service_role-only freeze + purge RPC for the delete-account Edge Function.

REVOKE ALL ON FUNCTION public.sync_begin_delete() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_admin_purge_account(target_account_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, aperm_sync
AS $$
DECLARE
  v_deleted_entities integer := 0;
  v_deleted_receipts integer := 0;
  v_deleted_changelog integer := 0;
BEGIN
  IF target_account_id IS NULL THEN
    RAISE EXCEPTION 'target_account_id is required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO aperm_sync.account_state (account_id, status, deleted_at)
  VALUES (target_account_id, 'deleting', now())
  ON CONFLICT (account_id) DO UPDATE
    SET status = CASE
          WHEN aperm_sync.account_state.status = 'deleted' THEN 'deleted'
          ELSE 'deleting'
        END,
        deleted_at = COALESCE(aperm_sync.account_state.deleted_at, now()),
        updated_at = now();

  PERFORM 1
  FROM aperm_sync.account_state
  WHERE account_id = target_account_id
  FOR UPDATE;

  DELETE FROM aperm_sync.operation_receipts
  WHERE account_id = target_account_id;
  GET DIAGNOSTICS v_deleted_receipts = ROW_COUNT;

  DELETE FROM aperm_sync.change_log
  WHERE account_id = target_account_id;
  GET DIAGNOSTICS v_deleted_changelog = ROW_COUNT;

  DELETE FROM aperm_sync.entities
  WHERE account_id = target_account_id;
  GET DIAGNOSTICS v_deleted_entities = ROW_COUNT;

  UPDATE aperm_sync.account_state
  SET status = 'deleted',
      deleted_at = COALESCE(deleted_at, now()),
      updated_at = now()
  WHERE account_id = target_account_id;

  RETURN jsonb_build_object(
    'account_id', target_account_id,
    'status', 'deleted',
    'purgedEntities', v_deleted_entities,
    'purgedReceipts', v_deleted_receipts,
    'purgedChangeLog', v_deleted_changelog
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_admin_purge_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_admin_purge_account(uuid) TO service_role;
