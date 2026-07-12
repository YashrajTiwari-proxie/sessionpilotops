-- is_super_admin (gates /admin route access) and is_platform_admin (gates
-- every cross-tenant RLS policy those /admin pages query) had drifted apart:
-- an account could get into /admin but see none of the cross-tenant data,
-- because nothing kept the two flags in sync. Backfill existing super
-- admins, then make is_platform_admin() itself treat super admin as
-- sufficient so this can't silently regress for a future account.

update profiles set is_platform_admin = true where is_super_admin = true and is_platform_admin = false;

create or replace function public.is_platform_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select coalesce((select is_platform_admin or is_super_admin from public.profiles where id = auth.uid()), false);
$$;
