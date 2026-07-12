-- Public avatar images. Public bucket (no signed URLs needed for profile pictures).
-- Path convention: {restaurant_id}/{profile_id}.jpg

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars_bucket_select" on storage.objects for select
	using (bucket_id = 'avatars');

create policy "avatars_bucket_insert" on storage.objects for insert
	with check (
		bucket_id = 'avatars'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and (
			(storage.foldername(name)) [2] = auth.uid()::text
			or public.is_manager_or_above()
		)
	);

create policy "avatars_bucket_update" on storage.objects for update
	using (
		bucket_id = 'avatars'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and (
			(storage.foldername(name)) [2] = auth.uid()::text
			or public.is_manager_or_above()
		)
	);

create policy "avatars_bucket_delete" on storage.objects for delete
	using (
		bucket_id = 'avatars'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and public.is_manager_or_above()
	);
