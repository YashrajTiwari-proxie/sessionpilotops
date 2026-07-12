<script lang="ts">
	import { tick } from 'svelte';
	import { createClient } from '$lib/supabaseClient';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatTime as formatClockTime } from '$lib/time';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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
	let photoPreview = $state<string | null>(null);
	let sending = $state(false);
	let errorMsg = $state('');
	let listEl = $state<HTMLDivElement | null>(null);
	let photoInput = $state<HTMLInputElement | null>(null);

	const profileCache = new Map<string, { name: string; avatar: string | null }>();

	function initialsOf(name: string) {
		return name
			.split(' ')
			.map((p) => p[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}

	function formatTime(iso: string) {
		return formatClockTime(iso, data.restaurant?.time_format ?? '24h');
	}

	function formatDay(iso: string) {
		const d = new Date(iso);
		const today = new Date();
		const yesterday = new Date(Date.now() - 86400000);
		if (d.toDateString() === today.toDateString()) return 'Today';
		if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
		return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
	}

	function dayKey(iso: string) {
		return iso.slice(0, 10);
	}

	let groupedByDay = $derived.by(() => {
		const groups: { day: string; items: Msg[] }[] = [];
		for (const m of messages) {
			const key = dayKey(m.createdAt);
			const last = groups[groups.length - 1];
			if (last && last.day === key) last.items.push(m);
			else groups.push({ day: key, items: [m] });
		}
		return groups;
	});

	async function scrollToBottom() {
		await tick();
		if (listEl) listEl.scrollTop = listEl.scrollHeight;
	}

	$effect(() => {
		// Re-seed local state whenever the active conversation changes (navigating between chats).
		messages = [...data.messages];
		for (const m of data.messages) profileCache.set(m.senderId, { name: m.senderName, avatar: m.senderAvatar });
		scrollToBottom();

		const conversationId = data.conversationId;
		const restaurantId = data.restaurantId;
		if (!conversationId || !restaurantId) return;

		const client = createClient();

		function markAsRead() {
			if (!data.myProfileId) return;
			client
				.from('chat_read_receipts')
				.upsert(
					{ conversation_id: conversationId, profile_id: data.myProfileId, last_read_at: new Date().toISOString() },
					{ onConflict: 'conversation_id,profile_id' }
				)
				.then(() => {}, () => {});
		}

		markAsRead();

		async function resolveSender(senderId: string) {
			if (profileCache.has(senderId)) return profileCache.get(senderId)!;
			const { data: p } = await client.from('profiles').select('full_name, avatar_url').eq('id', senderId).single();
			const info = { name: p?.full_name ?? 'Team member', avatar: p?.avatar_url ?? null };
			profileCache.set(senderId, info);
			return info;
		}

		async function handleInsert(row: any) {
			if (messages.some((m) => m.id === row.id)) return;
			const sender = await resolveSender(row.sender_id);
			let photoUrl: string | null = null;
			if (row.photo_path) {
				const { data: signed } = await client.storage.from('chat-photos').createSignedUrl(row.photo_path, 3600);
				photoUrl = signed?.signedUrl ?? null;
			}
			messages = [
				...messages,
				{
					id: row.id,
					senderId: row.sender_id,
					senderName: sender.name,
					senderAvatar: sender.avatar,
					body: row.body,
					photoPath: row.photo_path,
					photoUrl,
					createdAt: row.created_at
				}
			];
			scrollToBottom();
			markAsRead();
		}

		function handleDelete(row: any) {
			messages = messages.filter((m) => m.id !== row.id);
		}

		const channel = client
			.channel(`chat:${conversationId}`)
			.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `conversation_id=eq.${conversationId}` }, (payload) =>
				handleInsert(payload.new)
			)
			.on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chat_messages', filter: `conversation_id=eq.${conversationId}` }, (payload) =>
				handleDelete(payload.old)
			)
			.subscribe();

		// Realtime can silently drop a connection; a slow background poll catches anything missed.
		const pollId = setInterval(async () => {
			const last = messages[messages.length - 1];
			const { data: rows } = await client
				.from('chat_messages')
				.select('*')
				.eq('conversation_id', conversationId)
				.gt('created_at', last?.createdAt ?? '1970-01-01')
				.order('created_at', { ascending: true });
			for (const row of rows ?? []) await handleInsert(row);
		}, 15000);

		return () => {
			client.removeChannel(channel);
			clearInterval(pollId);
		};
	});

	function onPhotoChange(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		photoFile = file;
		photoPreview = file ? URL.createObjectURL(file) : null;
	}

	function clearPhoto() {
		photoFile = null;
		photoPreview = null;
		if (photoInput) photoInput.value = '';
	}

	async function send() {
		const body = text.trim();
		if (!body && !photoFile) return;
		if (!data.restaurantId || !data.myProfileId || !data.conversationId) return;

		sending = true;
		errorMsg = '';
		const client = createClient();

		try {
			let photoPath: string | null = null;
			if (photoFile) {
				photoPath = `${data.restaurantId}/${data.myProfileId}/${Date.now()}-${photoFile.name}`;
				const { error: uploadError } = await client.storage.from('chat-photos').upload(photoPath, photoFile);
				if (uploadError) throw uploadError;
			}

			const { data: inserted, error: insertError } = await client
				.from('chat_messages')
				.insert({ conversation_id: data.conversationId, sender_id: data.myProfileId, body: body || null, photo_path: photoPath })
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
						senderId: data.myProfileId,
						senderName: profileCache.get(data.myProfileId)?.name ?? 'You',
						senderAvatar: profileCache.get(data.myProfileId)?.avatar ?? null,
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

			client
				.from('chat_read_receipts')
				.upsert(
					{ conversation_id: data.conversationId, profile_id: data.myProfileId, last_read_at: new Date().toISOString() },
					{ onConflict: 'conversation_id,profile_id' }
				)
				.then(() => {}, () => {});
		} catch (e) {
			errorMsg = e instanceof Error ? e.message : 'Could not send that message.';
		} finally {
			sending = false;
		}
	}

	async function removeMessage(id: string) {
		const client = createClient();
		await client.from('chat_messages').delete().eq('id', id);
		messages = messages.filter((m) => m.id !== id);
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			send();
		}
	}
</script>

<svelte:head>
	<title>Chat - SessionPilot OPS</title>
</svelte:head>

<div class="chat-list" bind:this={listEl}>
	{#if messages.length === 0}
		<div style="position: relative; min-height: 200px;">
			<EmptyState message="No messages yet. Say hello 👋" />
		</div>
	{:else}
		{#each groupedByDay as group (group.day)}
			<div class="day-divider"><span>{formatDay(group.items[0].createdAt)}</span></div>
			{#each group.items as msg (msg.id)}
				{@const mine = msg.senderId === data.myProfileId}
				<div class="msg-row" class:mine>
					{#if !mine}
						{#if msg.senderAvatar}
							<img src={msg.senderAvatar} alt={msg.senderName} class="avatar msg-avatar" style="object-fit: cover;" />
						{:else}
							<span class="avatar msg-avatar">{initialsOf(msg.senderName)}</span>
						{/if}
					{/if}
					<div class="msg-col">
						{#if !mine}<span class="msg-sender">{msg.senderName}</span>{/if}
						<div class="msg-bubble" class:mine>
							{#if msg.photoUrl}
								<a href={msg.photoUrl} target="_blank" rel="noreferrer">
									<img src={msg.photoUrl} alt="Attachment" class="msg-photo" />
								</a>
							{/if}
							{#if msg.body}<p class="msg-text">{msg.body}</p>{/if}
						</div>
						<div class="msg-meta" class:mine>
							<span class="msg-time">{formatTime(msg.createdAt)}</span>
							{#if mine || data.canDeleteAny}
								<button type="button" class="msg-delete" onclick={() => removeMessage(msg.id)}>Delete</button>
							{/if}
						</div>
					</div>
				</div>
			{/each}
		{/each}
	{/if}
</div>

{#if errorMsg}
	<p class="field-error" style="margin: 0 16px 8px;">{errorMsg}</p>
{/if}

{#if photoPreview}
	<div class="composer-preview">
		<img src={photoPreview} alt="Attachment preview" />
		<button type="button" onclick={clearPhoto} aria-label="Remove photo">
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
		</button>
	</div>
{/if}

<div class="chat-composer">
	<label class="attach-btn" title="Attach a photo">
		<input bind:this={photoInput} type="file" accept="image/*" onchange={onPhotoChange} style="position: absolute; inset: 0; opacity: 0; cursor: pointer;" />
		<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
		</svg>
	</label>
	<textarea class="chat-input" placeholder="Message..." rows="1" bind:value={text} onkeydown={onKeydown}></textarea>
	<button class="btn btn-primary send-btn" onclick={send} disabled={sending || (!text.trim() && !photoFile)}>
		{sending ? '...' : 'Send'}
	</button>
</div>

<style>
	.chat-list {
		flex: 1;
		overflow-y: auto;
		padding: 20px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.day-divider {
		display: flex;
		justify-content: center;
		margin: 14px 0;
	}

	.day-divider span {
		font-size: 11px;
		font-weight: 600;
		color: var(--muted-2);
		background: var(--surface-2);
		border-radius: 999px;
		padding: 4px 12px;
	}

	.msg-row {
		display: flex;
		gap: 10px;
		margin-bottom: 12px;
		max-width: 78%;
	}

	.msg-row.mine {
		margin-left: auto;
		flex-direction: row-reverse;
	}

	.msg-avatar {
		width: 30px;
		height: 30px;
		font-size: 11px;
		flex: 0 0 auto;
		margin-top: 18px;
	}

	.msg-col {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.msg-row.mine .msg-col {
		align-items: flex-end;
	}

	.msg-sender {
		font-size: 11.5px;
		font-weight: 600;
		color: var(--muted);
		margin-bottom: 3px;
		margin-left: 4px;
	}

	.msg-bubble {
		background: var(--surface-2);
		border-radius: var(--radius);
		padding: 9px 13px;
		max-width: 100%;
	}

	.msg-bubble.mine {
		background: var(--primary);
		color: var(--primary-text);
	}

	.msg-text {
		font-size: 13.5px;
		line-height: 1.45;
		white-space: pre-wrap;
		word-break: break-word;
	}

	.msg-photo {
		max-width: 260px;
		max-height: 260px;
		border-radius: var(--radius-sm);
		display: block;
		object-fit: cover;
		margin-bottom: 6px;
	}

	.msg-meta {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 3px;
		padding: 0 4px;
	}

	.msg-meta.mine {
		flex-direction: row-reverse;
	}

	.msg-time {
		font-size: 10.5px;
		color: var(--muted-2);
	}

	.msg-delete {
		background: none;
		border: none;
		cursor: pointer;
		color: var(--muted-2);
		font-size: 10.5px;
		font-weight: 600;
		padding: 0;
		opacity: 0;
		transition: opacity var(--dur) var(--ease);
	}

	.msg-row:hover .msg-delete {
		opacity: 1;
	}

	.msg-delete:hover {
		color: var(--danger);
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
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.chat-composer {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		gap: 10px;
		padding: 14px 16px;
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
		cursor: pointer;
	}

	.attach-btn:hover {
		color: var(--text);
		border-color: var(--muted-2);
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
		transition: border-color var(--dur) var(--ease), background var(--dur) var(--ease);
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

	@media (max-width: 768px) {
		.msg-row {
			max-width: 88%;
		}

		.msg-photo {
			max-width: 200px;
			max-height: 200px;
		}
	}
</style>
