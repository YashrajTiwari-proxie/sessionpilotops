-- Storage buckets. All private; access goes through RLS-style storage policies
-- keyed off a `${restaurant_id}/...` path prefix, or `${restaurant_id}/${profile_id}/...`
-- for employee documents. Files are served via signed URLs generated server-side.

insert into storage.buckets (id, name, public)
values
	('employee-documents', 'employee-documents', false),
	('checklist-media', 'checklist-media', false),
	('sop-attachments', 'sop-attachments', false),
	('waste-photos', 'waste-photos', false)
on conflict (id) do nothing;

-- ---------- employee-documents: path = {restaurant_id}/{profile_id}/{filename} ----------

create policy "employee_documents_bucket_select" on storage.objects for select
	using (
		bucket_id = 'employee-documents'
		and (
			(storage.foldername(name)) [2] = auth.uid()::text
			or (storage.foldername(name)) [1] = public.current_restaurant_id()::text and public.is_manager_or_above()
		)
	);

create policy "employee_documents_bucket_insert" on storage.objects for insert
	with check (
		bucket_id = 'employee-documents'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and (
			(storage.foldername(name)) [2] = auth.uid()::text
			or public.is_manager_or_above()
		)
	);

create policy "employee_documents_bucket_delete" on storage.objects for delete
	using (
		bucket_id = 'employee-documents'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and public.is_manager_or_above()
	);

-- ---------- checklist-media / sop-attachments / waste-photos: path = {restaurant_id}/... ----------

create policy "restaurant_scoped_bucket_select" on storage.objects for select
	using (
		bucket_id in ('checklist-media', 'sop-attachments', 'waste-photos')
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);

create policy "restaurant_scoped_bucket_insert" on storage.objects for insert
	with check (
		bucket_id in ('checklist-media', 'sop-attachments', 'waste-photos')
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);

create policy "restaurant_scoped_bucket_delete" on storage.objects for delete
	using (
		bucket_id in ('checklist-media', 'sop-attachments', 'waste-photos')
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and public.is_manager_or_above()
	);
