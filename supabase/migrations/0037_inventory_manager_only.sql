-- Adding new inventory items (and their starting threshold) is now
-- owner/manager only, not supervisors - narrower than day-to-day stock
-- moves (purchase/use/waste/adjust), which stay open to supervisors via
-- the existing inventory_items_update policy since RLS can't scope an
-- UPDATE to just the min_stock column; the threshold-only restriction is
-- enforced in the updateThreshold server action instead.

drop policy "inventory_items_insert" on inventory_items;

create policy "inventory_items_insert" on inventory_items for insert
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());
