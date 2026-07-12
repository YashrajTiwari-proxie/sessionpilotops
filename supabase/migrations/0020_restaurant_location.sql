-- Location, captured at onboarding, so the super admin can see where each
-- restaurant actually is without needing a branch created yet.

alter table restaurants
	add column address text,
	add column google_maps_url text;
