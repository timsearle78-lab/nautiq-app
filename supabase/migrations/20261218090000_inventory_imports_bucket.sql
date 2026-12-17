-- Private, short-lived storage for files a user uploads to import inventory
-- (spreadsheets, PDFs, Word docs, photos). The import route deletes each file
-- once it has been read.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('inventory-imports', 'inventory-imports', false, 31457280) -- 30 MB per file
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users can upload inventory import files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'inventory-imports' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can read own inventory import files"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'inventory-imports' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own inventory import files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'inventory-imports' AND (storage.foldername(name))[1] = auth.uid()::text);
