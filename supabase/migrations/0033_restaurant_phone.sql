-- Business info for Contract Maker (name, address, org number, country
-- already exist on restaurants) - only phone is missing.
alter table restaurants add column phone text;
