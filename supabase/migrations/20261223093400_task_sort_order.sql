ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

WITH ranked_tasks AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY created_at DESC
    ) - 1 AS new_sort_order
  FROM public.tasks
)
UPDATE public.tasks AS tasks
SET sort_order = ranked_tasks.new_sort_order
FROM ranked_tasks
WHERE tasks.id = ranked_tasks.id;

CREATE INDEX IF NOT EXISTS tasks_user_id_sort_order_idx
  ON public.tasks (user_id, sort_order ASC);
