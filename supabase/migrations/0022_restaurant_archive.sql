-- Soft-delete: archiving a restaurant keeps every row (employees, invoices,
-- contracts, history) intact but takes it out of active use. Archiving also
-- locks the restaurant (reuses the existing is_locked enforcement everywhere
-- that already blocks app/kiosk access) so this needs no changes to the
-- access-control code paths, only to who can flip it and where it shows up.

alter table restaurants
	add column archived_at timestamptz,
	add column archived_by uuid references profiles (id);
