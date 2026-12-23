CREATE TABLE IF NOT EXISTS public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.workspace_members (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member'
    CHECK (role IN ('owner', 'admin', 'member')),
  status text NOT NULL DEFAULT 'invited'
    CHECK (status IN ('active', 'invited')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, email)
);

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE;

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS tasks_workspace_id_idx
  ON public.tasks (workspace_id, sort_order);

CREATE INDEX IF NOT EXISTS tickets_workspace_id_idx
  ON public.tickets (workspace_id, created_at DESC);

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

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
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
  )
  OR EXISTS (
    SELECT 1
    FROM public.workspaces
    WHERE id = target_workspace_id
      AND owner_id = auth.uid()
  );
$$;

CREATE POLICY workspaces_select_members
  ON public.workspaces FOR SELECT TO authenticated
  USING (
    owner_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.workspace_members
      WHERE workspace_id = workspaces.id
        AND (user_id = auth.uid() OR lower(email) = lower(auth.jwt()->>'email'))
        AND status = 'active'
    )
  );

CREATE POLICY workspaces_insert_owner
  ON public.workspaces FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY workspaces_update_admin
  ON public.workspaces FOR UPDATE TO authenticated
  USING (public.is_workspace_admin(id))
  WITH CHECK (public.is_workspace_admin(id));

CREATE POLICY workspaces_delete_owner
  ON public.workspaces FOR DELETE TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY workspace_members_select
  ON public.workspace_members FOR SELECT TO authenticated
  USING (
    public.is_workspace_admin(workspace_id)
    OR user_id = auth.uid()
    OR lower(email) = lower(auth.jwt()->>'email')
  );

CREATE POLICY workspace_members_insert_admin
  ON public.workspace_members FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_admin(workspace_id));

CREATE POLICY workspace_members_update_admin
  ON public.workspace_members FOR UPDATE TO authenticated
  USING (public.is_workspace_admin(workspace_id))
  WITH CHECK (public.is_workspace_admin(workspace_id));

CREATE POLICY workspace_members_delete_admin
  ON public.workspace_members FOR DELETE TO authenticated
  USING (public.is_workspace_admin(workspace_id) OR user_id = auth.uid());
