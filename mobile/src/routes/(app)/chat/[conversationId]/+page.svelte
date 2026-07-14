<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';

	type Msg = {
		id: string;
		senderId: string;
		senderName: string;
		senderAvatar: string | null;
		body: string | null;
		photoPath: string | null;
		photoUrl: string | null;
		createdAt: string;
	};

	let messages = $state<Msg[]>([]);
	let text = $state('');
	let photoFile = $state<File | null>(null);
	let sending = $state(false);
	let errorMsg = $state('');
	let loading = $state(true);
	let listEl = $state<HTMLDivElement | null>(null);

	const profileCache = new Map<string, { name: string; avatar: string | null }>();
	let restaurantId: string | null = null;

	function initialsOf(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	function formatTime(iso: string) {
		return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	async function scrollToBottom() {
		await tick();
		if (listEl) listEl.scrollTop = listEl.scrollHeight;
	}

	async function resolveSender(client: Awaited<ReturnType<typeof getSupabase>>, senderId: string) {
		if (profileCache.has(senderId)) return profileCache.get(senderId)!;
		const { data: p } = await client.from('profiles').select('full_name, avatar_url').eq('id', senderId).single();
		const info = { name: p?.full_name ?? 'Team member', avatar: p?.avatar_url ?? null };
		profileCache.set(senderId, info);
		return info;
	}

	$effect(() => {
		const conversationId = page.params.conversationId;
		const myId = auth.user?.id;
		if (!conversationId || !myId) return;

		let channel: ReturnType<Awaited<ReturnType<typeof getSupabase>>['channel']> | null = null;
		let pollId: ReturnType<typeof setInterval> | null = null;
		let cancelled = false;

		(async () => {
			loading = true;
			const client = await getSupabase();

			const { data: conversation } = await client.from('chat_conversations').select('*').eq('id', conversationId).maybeSingle();
			if (!conversation) {
				goto('/chat');
				return;
			}
			restaurantId = conversation.restaurant_id;

			await client
				.from('chat_read_receipts')
				.upsert({ conversation_id: conversationId, profile_id: myId, last_read_at: new Date().toISOString() }, { onConflict: 'conversation_id,profile_id' });

			const { data: rows } = await client
				.from('chat_messages')
				.select('*, profiles(full_name, avatar_url)')
				.eq('conversation_id', conversationId)
				.order('created_at', { ascending: true })
				.limit(150);

			const initial = await Promise.all(
				(rows ?? []).map(async (row: any) => {
					const sender = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
					profileCache.set(row.sender_id, { name: sender?.full_name ?? 'Team member', avatar: sender?.avatar_url ?? null });
					let photoUrl: string | null = null;
					if (row.photo_path) {
						const { data: signed } = await client.storage.from('chat-photos').createSignedUrl(row.photo_path, 3600);
						photoUrl = signed?.signedUrl ?? null;
					}
					return {
						id: row.id,
						senderId: row.sender_id,
						senderName: sender?.full_name ?? 'Team member',
						senderAvatar: sender?.avatar_url ?? null,
						body: row.body,
						photoPath: row.photo_path,
						photoUrl,
						createdAt: row.created_at
					};
				})
			);

			if (cancelled) return;
			messages = initial;
			loading = false;
			scrollToBottom();

			function markAsRead() {
				client
					.from('chat_read_receipts')
					.upsert({ conversation_id: conversationId, profile_id: myId, last_read_at: new Date().toISOString() }, { onConflict: 'conversation_id,profile_id' })
					.then(
						() => {},
						() => {}
					);
			}

			async function handleInsert(row: any) {
				if (messages.some((m) => m.id === row.id)) return;
				const sender = await resolveSender(client, row.sender_id);
				let photoUrl: string | null = null;
				if (row.photo_path) {
					const { data: signed } = await client.storage.from('chat-photos').createSignedUrl(row.photo_path, 3600);
					photoUrl = signed?.signedUrl ?? null;
				}
				messages = [
					...messages,
					{ id: row.id, senderId: row.sender_id, senderName: sender.name, senderAvatar: sender.avatar, body: row.body, photoPath: row.photo_path, photoUrl, createdAt: row.created_at }
				];
				scrollToBottom();
				markAsRead();
			}

			function handleDelete(row: any) {
				messages = messages.filter((m) => m.id !== row.id);
			}

			channel = client
				.channel(`chat:${conversationId}`)
				.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `conversation_id=eq.${conversationId}` }, (payload) => handleInsert(payload.new))
				.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages', filter: `conversation_id=eq.${conversationId}` }, (payload) => handleDelete(payload.old))
				.subscribe();

			// Realtime can silently drop a connection; a slow background poll catches anything missed.
			pollId = setInterval(async () => {
				const last = messages[messages.length - 1];
				const { data: newRows } = await client
					.from('chat_messages')
					.select('*')
					.eq('conversation_id', conversationId)
					.gt('created_at', last?.createdAt ?? '1970-01-01')
					.order('created_at', { ascending: true });
				for (const row of newRows ?? []) await handleInsert(row);
			}, 15000);
		})();

		return () => {
			cancelled = true;
			if (channel) getSupabase().then((client) => client.removeChannel(channel!));
			if (pollId) clearInterval(pollId);
		};
	});

	function onPhotoChange(e: Event) {
		photoFile = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
	}

	async function send() {
		const body = text.trim();
		const myId = auth.user?.id;
		const conversationId = page.params.conversationId;
		if ((!body && !photoFile) || !myId || !conversationId) return;

		sending = true;
		errorMsg = '';
		try {
			const client = await getSupabase();
			let photoPath: string | null = null;
			if (photoFile && restaurantId) {
				photoPath = `${restaurantId}/${myId}/${Date.now()}-${photoFile.name}`;
				const { error: uploadError } = await client.storage.from('chat-photos').upload(photoPath, photoFile);
				if (uploadError) throw uploadError;
			}

			const { data: inserted, error: insertError } = await client
				.from('chat_messages')
				.insert({ conversation_id: conversationId, sender_id: myId, body: body || null, photo_path: photoPath })
				.select()
				.single();
			if (insertError) throw insertError;

			let photoUrl: string | null = null;
			if (photoPath) {
				const { data: signed } = await client.storage.from('chat-photos').createSignedUrl(photoPath, 3600);
				photoUrl = signed?.signedUrl ?? null;
			}

			if (!messages.some((m) => m.id === inserted.id)) {
				messages = [
					...messages,
					{
						id: inserted.id,
						senderId: myId,
						senderName: profileCache.get(myId)?.name ?? 'You',
						senderAvatar: profileCache.get(myId)?.avatar ?? null,
						body: inserted.body,
						photoPath: inserted.photo_path,
						photoUrl,
						createdAt: inserted.created_at
					}
				];
			}

			text = '';
			photoFile = null;
			scrollToBottom();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Could not send that message.';
		} finally {
			sending = false;
		}
	}
</script>

<div class="thread">
	<div class="messages" bind:this={listEl}>
		{#if loading}
			<p class="muted">Loading…</p>
		{:else if messages.length === 0}
			<p class="muted">No messages yet. Say hello 👋</p>
		{:else}
			{#each messages as msg (msg.id)}
				{@const mine = msg.senderId === auth.user?.id}
				<div class="row" class:mine>
					{#if !mine}
						<span class="avatar">{initialsOf(msg.senderName)}</span>
					{/if}
					<div class="col">
						{#if !mine}<span class="sender">{msg.senderName}</span>{/if}
						<div class="bubble" class:mine>
							{#if msg.photoUrl}<img src={msg.photoUrl} alt="Attachment" class="photo" />{/if}
							{#if msg.body}<p>{msg.body}</p>{/if}
						</div>
						<span class="time">{formatTime(msg.createdAt)}</span>
					</div>
				</div>
			{/each}
		{/if}
	</div>

	{#if errorMsg}<p class="error">{errorMsg}</p>{/if}

	<div class="composer">
		<label class="attach">
			<input type="file" accept="image/*" onchange={onPhotoChange} style="position: absolute; inset: 0; opacity: 0;" />
			📎
		</label>
		<textarea placeholder="Message…" rows="1" bind:value={text}></textarea>
		<button class="send" onclick={send} disabled={sending || (!text.trim() && !photoFile)}>{sending ? '…' : 'Send'}</button>
	</div>
</div>

<style>
	.thread {
		display: flex;
		flex-direction: column;
		height: calc(100dvh - var(--mobile-header-h) - env(safe-area-inset-top) - var(--mobile-bottom-nav-h) - env(safe-area-inset-bottom));
		margin: -16px -14px calc(-1 * (var(--mobile-bottom-nav-h) + env(safe-area-inset-bottom) + 16px));
	}
	.messages {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		text-align: center;
	}
	.row {
		display: flex;
		gap: 8px;
		max-width: 80%;
	}
	.row.mine {
		margin-left: auto;
		flex-direction: row-reverse;
	}
	.avatar {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: var(--muted-2, #888);
		color: #fff;
		font-size: 10px;
		font-weight: 700;
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
	}
	.col {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.row.mine .col {
		align-items: flex-end;
	}
	.sender {
		font-size: 11px;
		font-weight: 600;
		color: var(--muted-2, #888);
		margin-bottom: 2px;
	}
	.bubble {
		background: var(--surface-2, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 8px 12px;
	}
	.bubble.mine {
		background: var(--primary, #111);
		color: #fff;
	}
	.bubble p {
		margin: 0;
		font-size: 13.5px;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.photo {
		max-width: 200px;
		border-radius: var(--radius-sm, 8px);
		display: block;
		margin-bottom: 4px;
	}
	.time {
		font-size: 10px;
		color: var(--muted-2, #888);
		margin-top: 2px;
	}
	.error {
		color: var(--danger, #c0392b);
		font-size: 12px;
		margin: 0 16px;
	}
	.composer {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		gap: 8px;
		padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--border, #eee);
		background: var(--surface, #fff);
	}
	.attach {
		position: relative;
		width: 34px;
		height: 34px;
		border-radius: var(--radius-sm, 8px);
		background: var(--surface-2, #eee);
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
	}
	textarea {
		flex: 1;
		min-height: 34px;
		max-height: 100px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		padding: 8px 10px;
		font-size: 13.5px;
		font-family: inherit;
		resize: none;
	}
	.send {
		flex: 0 0 auto;
		height: 34px;
		padding: 0 14px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		background: var(--primary, #111);
		color: #fff;
		font-size: 13px;
		font-weight: 600;
	}
	.send:disabled {
		opacity: 0.6;
	}
</style>
