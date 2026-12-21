INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'task-documents',
  'task-documents',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'text/markdown',
    'text/x-markdown'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY users_select_own_task_documents
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'task-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

CREATE POLICY users_insert_own_task_documents
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'task-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

CREATE POLICY users_delete_own_task_documents
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'task-documents'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );
