-- Public bucket for platform branding assets (logos, login splash image).
-- Not tenant-scoped - shared across every restaurant. Read is public since
-- these appear on the unauthenticated login page; writes are platform-admin only.

insert into storage.buckets (id, name, public)
values ('branding', 'branding', true)
on conflict (id) do nothing;

create policy "branding_select" on storage.objects for select
	using (bucket_id = 'branding');

create policy "branding_insert" on storage.objects for insert
	with check (bucket_id = 'branding' and public.is_platform_admin());

create policy "branding_update" on storage.objects for update
	using (bucket_id = 'branding' and public.is_platform_admin());

create policy "branding_delete" on storage.objects for delete
	using (bucket_id = 'branding' and public.is_platform_admin());
