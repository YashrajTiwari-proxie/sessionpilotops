-- Default open-slot request duration is 3 hours, not 2. Backfill existing
-- restaurants that are still sitting on the old default - nobody had a chance
-- to deliberately choose 2h yet since this setting only just shipped.

alter table restaurants alter column shift_slot_duration_hours set default 3;

update restaurants set shift_slot_duration_hours = 3 where shift_slot_duration_hours = 2;
