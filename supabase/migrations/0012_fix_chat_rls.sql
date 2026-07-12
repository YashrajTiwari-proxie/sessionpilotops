-- Fixes a bug where creating a direct/shift conversation failed outright:
-- INSERT ... RETURNING re-checks the SELECT policy on the new row, and a
-- brand-new direct/shift conversation has no members yet, so the creator
-- couldn't see their own just-created row. Letting the creator see rows
-- they created (regardless of membership rows) fixes it.

create or replace function public.is_chat_member(conv_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1 from chat_conversations c
		where c.id = conv_id
		and (
			(c.type = 'team' and c.restaurant_id = public.current_restaurant_id())
			or c.created_by = auth.uid()
			or exists (
				select 1 from chat_conversation_members m
				where m.conversation_id = c.id and m.profile_id = auth.uid()
			)
		)
	);
$$;
