CREATE OR REPLACE FUNCTION public.is_workspace_admin(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE workspace_id = target_workspace_id
      AND status = 'active'
      AND role IN ('owner', 'admin')
      AND (
        user_id = auth.uid()
        OR lower(email) = lower(coalesce(auth.jwt()->>'email', ''))
      )
  )
  OR EXISTS (
    SELECT 1
    FROM public.workspaces
    WHERE id = target_workspace_id
      AND owner_id = auth.uid()
  );
$$;

DROP POLICY IF EXISTS users_select_own_tickets_or_it ON public.tickets;
CREATE POLICY users_select_own_tickets_or_workspace_admin
  ON public.tickets FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'it'
    OR (
      workspace_id IS NOT NULL
      AND public.is_workspace_admin(workspace_id)
    )
  );

DROP POLICY IF EXISTS it_updates_tickets ON public.tickets;
CREATE POLICY workspace_admin_updates_tickets
  ON public.tickets FOR UPDATE TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'it'
    OR (
      workspace_id IS NOT NULL
      AND public.is_workspace_admin(workspace_id)
    )
  )
  WITH CHECK (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'it'
    OR (
      workspace_id IS NOT NULL
      AND public.is_workspace_admin(workspace_id)
    )
  );

DROP POLICY IF EXISTS owners_delete_open_tickets_or_it ON public.tickets;
CREATE POLICY ticket_owner_admin_or_it_delete
  ON public.tickets FOR DELETE TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'it'
    OR (
      workspace_id IS NOT NULL
      AND public.is_workspace_admin(workspace_id)
    )
    OR (auth.uid() = user_id AND status = 'aberto')
  );
