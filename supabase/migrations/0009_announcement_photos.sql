-- Photo attachments on announcement posts.

alter table announcements add column photo_path text;

insert into storage.buckets (id, name, public)
values ('announcement-photos', 'announcement-photos', false)
on conflict (id) do nothing;

create policy "announcement_photos_select" on storage.objects for select
	using (
		bucket_id = 'announcement-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);

create policy "announcement_photos_insert" on storage.objects for insert
	with check (
		bucket_id = 'announcement-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and public.is_manager_or_above()
	);

create policy "announcement_photos_delete" on storage.objects for delete
	using (
		bucket_id = 'announcement-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and public.is_manager_or_above()
	);
