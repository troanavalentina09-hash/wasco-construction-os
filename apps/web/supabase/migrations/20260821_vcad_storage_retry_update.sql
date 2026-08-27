drop policy if exists project_files_storage_update on storage.objects;
create policy project_files_storage_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'project-files'
  and public.is_company_member((nullif((storage.foldername(name))[1], ''))::uuid)
)
with check (
  bucket_id = 'project-files'
  and public.is_company_member((nullif((storage.foldername(name))[1], ''))::uuid)
);
