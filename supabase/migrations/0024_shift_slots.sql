-- A shift_requirement can now represent a generic "open slot" with no specific
-- job role attached - the manager generates a grid of equal-duration open
-- slots for the day, and employees request whichever one suits them, instead
-- of only being able to request slots the manager already tied to a role.

alter table shift_requirements alter column job_role_id drop not null;

alter table restaurants
	add column shift_slot_duration_hours int not null default 2 check (shift_slot_duration_hours > 0 and shift_slot_duration_hours <= 12);
