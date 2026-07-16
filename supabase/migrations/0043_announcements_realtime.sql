-- Without this, postgres_changes subscriptions on `announcements` (mobile's
-- urgent-announcement popup) never fire - being in the table's RLS/schema
-- isn't enough, a table has to be explicitly added to this publication for
-- Supabase Realtime to emit anything for it at all.
alter publication supabase_realtime add table announcements;
