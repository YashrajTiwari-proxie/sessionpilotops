-- Owner-configurable clock-in method per branch: the existing PIN kiosk, or a
-- dynamic QR code that rotates every 5 seconds and checks the scanning
-- employee in/out directly (see $lib/server/qrCheckin.ts). kiosk_token is
-- already treated as a unique lookup key everywhere it's queried - make that
-- explicit so a QR code can never resolve to more than one branch.

alter table branches add column checkin_method text not null default 'pin' check (checkin_method in ('pin', 'qr'));

alter table branches add constraint branches_kiosk_token_unique unique (kiosk_token);
