<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';
	import { conversationLabel } from '$lib/chatLabel';
	import { chatUi } from '$lib/chatUi.svelte';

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
	let photoPreviewUrl = $state<string | null>(null);
	let sending = $state(false);
	let errorMsg = $state('');
	let loading = $state(true);
	let listEl = $state<HTMLDivElement | null>(null);
	let showScrollButton = $state(false);

	/** Shows the jump-to-bottom button once the user has scrolled far enough
	 * up that the latest message is out of view - messages keep arriving via
	 * realtime while someone is reading older history, and force-scrolling
	 * them back down on every insert would yank the view out from under them. */
	function handleScroll() {
		if (!listEl) return;
		const distanceFromBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight;
		showScrollButton = distanceFromBottom > 120;
	}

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
			chatUi.setThreadTitle(await conversationLabel(client, conversation, myId));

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
				// Capture this before appending - once the new row is in `messages`
				// the container has already grown, so scrollHeight would already
				// reflect the new (unread) content and always look "not at bottom".
				const wasAtBottom = !listEl || listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 120;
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
				if (wasAtBottom) {
					scrollToBottom();
				} else {
					await tick();
					handleScroll();
				}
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
			chatUi.setThreadTitle(null);
		};
	});

	function onPhotoChange(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
		photoFile = file;
		photoPreviewUrl = file ? URL.createObjectURL(file) : null;
	}

	function clearPhoto() {
		if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
		photoFile = null;
		photoPreviewUrl = null;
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
			if (photoFile) {
				// Fail loudly instead of silently dropping the photo and sending a
				// text-only message - that looked like "image upload is broken"
				// with no indication anything had gone wrong.
				if (!restaurantId) throw new Error("Couldn't determine which restaurant this chat belongs to - try reopening the conversation.");

				photoPath = `${restaurantId}/${myId}/${Date.now()}-${photoFile.name}`;
				console.log(`[chat] uploading photo to chat-photos/${photoPath} (${photoFile.size} bytes, ${photoFile.type})`);
				const { error: uploadError } = await client.storage.from('chat-photos').upload(photoPath, photoFile);
				if (uploadError) {
					console.error('[chat] photo upload failed', uploadError);
					throw new Error(`Photo upload failed: ${uploadError.message}`);
				}
				console.log('[chat] photo uploaded successfully');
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
			clearPhoto();
			scrollToBottom();
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Could not send that message.';
		} finally {
			sending = false;
		}
	}
</script>

<div class="thread">
	<div class="messages-wrap">
		<div class="messages" bind:this={listEl} onscroll={handleScroll}>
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

		{#if showScrollButton}
			<button
				type="button"
				class="scroll-bottom-btn"
				aria-label="Scroll to latest messages"
				onclick={() => {
					scrollToBottom();
					showScrollButton = false;
				}}
			>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
					<path d="M6 9l6 6 6-6" />
				</svg>
			</button>
		{/if}
	</div>

	{#if errorMsg}<p class="field-error" style="margin: 0 16px 8px;">{errorMsg}</p>{/if}

	{#if photoPreviewUrl}
		<div class="composer-preview">
			<img src={photoPreviewUrl} alt="Attachment preview" />
			<button type="button" onclick={clearPhoto} aria-label="Remove photo">
				<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
			</button>
		</div>
	{/if}

	<div class="composer">
		<label class="attach-btn">
			<input type="file" accept="image/*" onchange={onPhotoChange} style="position: absolute; inset: 0; opacity: 0;" />
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
			</svg>
		</label>
		<textarea class="chat-input" placeholder="Message…" rows="1" bind:value={text}></textarea>
		<button class="btn btn-primary send-btn" onclick={send} disabled={sending || (!text.trim() && !photoFile)}>{sending ? '…' : 'Send'}</button>
	</div>
</div>

<style>
	.thread {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		overflow: hidden;
	}
	.messages-wrap {
		position: relative;
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.messages {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.muted {
		color: var(--muted-2);
		font-size: 13px;
		text-align: center;
	}
	/* Deliberately a sibling of .messages (positioned within .messages-wrap,
	   not .messages itself) - a position:sticky child inside a scrolling flex
	   column is finicky across WebKit versions. Being absolutely positioned
	   against the non-scrolling wrapper instead means it floats in a fixed
	   spot above the composer regardless of scroll position, no ambiguity. */
	.scroll-bottom-btn {
		position: absolute;
		right: 16px;
		bottom: 16px;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: var(--surface);
		border: 1px solid var(--border);
		box-shadow: var(--shadow-md);
		color: var(--text-2);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 5;
	}
	.row {
		display: flex;
		gap: 10px;
		margin-bottom: 12px;
		max-width: 80%;
	}
	.row.mine {
		margin-left: auto;
		flex-direction: row-reverse;
	}
	.row :global(.avatar) {
		width: 26px;
		height: 26px;
		font-size: 10px;
		margin-top: 16px;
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
		font-size: 11.5px;
		font-weight: 600;
		color: var(--muted);
		margin-bottom: 3px;
		margin-left: 4px;
	}
	.bubble {
		background: var(--surface-2);
		border-radius: var(--radius);
		padding: 9px 13px;
		max-width: 100%;
	}
	.bubble.mine {
		background: var(--primary);
		color: var(--primary-text);
	}
	.bubble p {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.45;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.photo {
		max-width: 220px;
		max-height: 220px;
		border-radius: var(--radius-sm);
		display: block;
		object-fit: cover;
		margin-bottom: 6px;
	}
	.time {
		font-size: 10.5px;
		color: var(--muted-2);
		margin-top: 3px;
		padding: 0 4px;
	}
	.composer-preview {
		position: relative;
		display: inline-block;
		margin: 0 16px 10px;
		max-width: 140px;
		flex: 0 0 auto;
	}
	.composer-preview img {
		width: 100%;
		max-height: 100px;
		object-fit: cover;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border);
		display: block;
	}
	.composer-preview button {
		position: absolute;
		top: -6px;
		right: -6px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: rgba(17, 19, 24, 0.7);
		color: #fff;
		border: none;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.composer {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		gap: 10px;
		padding: 14px 16px calc(14px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--border-2);
		background: var(--surface);
	}
	.attach-btn {
		position: relative;
		width: 36px;
		height: 36px;
		flex: 0 0 auto;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		border: 1px solid var(--border);
		color: var(--muted);
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.chat-input {
		flex: 1;
		min-height: 36px;
		max-height: 120px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 9px 12px;
		font-size: 13.5px;
		font-family: inherit;
		resize: none;
		outline: none;
	}
	.chat-input:focus {
		background: var(--surface);
		border-color: var(--primary-dark);
		box-shadow: 0 0 0 3px var(--primary-ring);
	}
	.send-btn {
		flex: 0 0 auto;
		height: 36px;
	}
</style>
