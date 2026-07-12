-- Lightweight "is anyone active right now" signal for the super admin map:
-- profiles.last_seen_at is heartbeat-updated by any logged-in user with the
-- app open (see /api/presence); branches.kiosk_last_seen_at is
-- heartbeat-updated by the unauthenticated kiosk display itself (see
-- /kiosk/[token]/heartbeat). Neither needs history, just the latest ping.

alter table profiles add column last_seen_at timestamptz;
alter table branches add column kiosk_last_seen_at timestamptz;
