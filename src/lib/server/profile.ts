import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Profile } from '$lib/types';

/** Actions don't have access to the `parent()` load chain - fetch the caller's own profile directly. */
export async function loadOwnProfile(supabase: SupabaseClient, user: User | null): Promise<Profile | null> {
	if (!user) return null;
	const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
	return data;
}
