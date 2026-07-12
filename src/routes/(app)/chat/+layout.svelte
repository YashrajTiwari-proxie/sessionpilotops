<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Modal from '$lib/components/Modal.svelte';
	import { createClient } from '$lib/supabaseClient';
	import type { LayoutData } from './$types';

	let { children, data }: { children: import('svelte').Snippet; data: LayoutData } = $props();

	let showShiftGroup = $state(false);
	let showSearch = $state(false);
	let searchQuery = $state('');
	let shiftDate = $state(new Date().toISOString().slice(0, 10));
	let unreadOverride = $state<Record<string, boolean>>({});
	let lastAtOverride = $state<Record<string, string>>({});

	let activeId = $derived(page.params.conversationId ?? null);
	let activeConversation = $derived(data.conversations.find((c) => c.id === activeId) ?? null);

	$effect(() => {
		if (activeId) showSearch = false;
	});

	function isUnread(conv: { id: string; unread: boolean }) {
		return unreadOverride[conv.id] ?? conv.unread;
	}

	function lastAtOf(conv: { id: string; lastAt: string }) {
		return lastAtOverride[conv.id] ?? conv.lastAt;
	}

	// The list is ordered by recent activity - Team Chat always pinned first,
	// then whoever you've messaged most recently, then teammates nobody has
	// messaged yet tacked on at the end so everyone stays reachable.
	let contacts = $derived.by(() => {
		const withConvo = [...data.conversations].sort((a, b) => {
			if (a.type === 'team') return -1;
			if (b.type === 'team') return 1;
			return new Date(lastAtOf(b)).getTime() - new Date(lastAtOf(a)).getTime();
		});
		const messagedIds = new Set(withConvo.map((c) => c.otherProfileId).filter(Boolean));
		const withoutConvo = data.teammates.filter((m) => !messagedIds.has(m.id));
		return [
			...withConvo.map((c) => ({
				key: c.id,
				id: c.id,
				title: c.title,
				avatar: c.avatar,
				type: c.type,
				unread: isUnread(c),
				lastAt: lastAtOf(c) as string | null,
				preview: c.subtitle || c.lastPreview || 'No messages yet',
				otherProfileId: null as string | null
			})),
			...withoutConvo.map((m) => ({
				key: `new-${m.id}`,
				id: null as string | null,
				title: m.full_name,
				avatar: m.avatar_url,
				type: 'direct' as const,
				unread: false,
				lastAt: null as string | null,
				preview: 'Tap to start a conversation',
				otherProfileId: m.id
			}))
		];
	});

	let filteredTeammates = $derived(
		data.teammates.filter((m) => m.full_name.toLowerCase().includes(searchQuery.trim().toLowerCase()))
	);

	$effect(() => {
		const ids = data.conversations.map((c) => c.id);
		if (!ids.length || !data.myProfileId) return;

		const client = createClient();
		const channel = client
			.channel(`chat-unread:${data.myProfileId}`)
			.on(
				'postgres_changes',
				{ event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `conversation_id=in.(${ids.join(',')})` },
				(payload) => {
					const row = payload.new as { conversation_id: string; sender_id: string; created_at: string };
					lastAtOverride = { ...lastAtOverride, [row.conversation_id]: row.created_at };
					if (row.sender_id === data.myProfileId || row.conversation_id === activeId) return;
					unreadOverride = { ...unreadOverride, [row.conversation_id]: true };
				}
			)
			.subscribe();

		return () => {
			client.removeChannel(channel);
		};
	});

	function initialsOf(name: string) {
		return name
			.split(' ')
			.map((p) => p[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}

	function relTime(iso: string) {
		if (!iso) return '';
		const diffMs = Date.now() - new Date(iso).getTime();
		const mins = Math.floor(diffMs / 60000);
		if (mins < 1) return 'now';
		if (mins < 60) return `${mins}m`;
		const hours = Math.floor(mins / 60);
		if (hours < 24) return `${hours}h`;
		const days = Math.floor(hours / 24);
		if (days < 7) return `${days}d`;
		return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	function typeIcon(type: string) {
		if (type === 'team') return '💬';
		if (type === 'shift') return '📅';
		return null;
	}

	function selectConversation(convId: string) {
		unreadOverride = { ...unreadOverride, [convId]: false };
	}

	function focusOnMount(node: HTMLElement) {
		node.focus();
	}
</script>

{#snippet sidebarContent()}
	<div class="sidebar-head">
		<span class="section-label">Chats</span>
		{#if data.branches.length > 0}
			<button class="btn btn-ghost sidebar-action-btn" onclick={() => (showShiftGroup = true)}>+ Shift group</button>
		{/if}
	</div>

	<button class="new-chat-btn" type="button" onclick={() => (showSearch = true)}>
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14" /></svg>
		New chat
	</button>

	<div class="conv-list">
		{#each contacts as c (c.key)}
			{#if c.id}
				<a href={`/chat/${c.id}`} class="conv-item" class:active={c.id === activeId} onclick={() => selectConversation(c.id)}>
					<div class="conv-avatar-wrap">
						{#if c.type === 'direct'}
							{#if c.avatar}
								<img src={c.avatar} alt={c.title} class="avatar conv-avatar" style="object-fit: cover;" />
							{:else}
								<span class="avatar conv-avatar">{initialsOf(c.title)}</span>
							{/if}
						{:else}
							<span class="avatar conv-avatar conv-icon">{typeIcon(c.type)}</span>
						{/if}
						{#if c.unread}<span class="unread-dot" aria-label="Unread"></span>{/if}
					</div>
					<div class="conv-text">
						<div class="conv-top">
							<span class="conv-title" class:unread-title={c.unread}>{c.title}</span>
							{#if c.lastAt}<span class="conv-time">{relTime(c.lastAt)}</span>{/if}
						</div>
						<span class="conv-preview">{c.preview}</span>
					</div>
				</a>
			{:else}
				<form method="POST" action="/chat?/startDirectMessage" use:enhance class="conv-item-form">
					<input type="hidden" name="otherProfileId" value={c.otherProfileId} />
					<button type="submit" class="conv-item conv-item-btn">
						{#if c.avatar}
							<img src={c.avatar} alt={c.title} class="avatar conv-avatar" style="object-fit: cover;" />
						{:else}
							<span class="avatar conv-avatar">{initialsOf(c.title)}</span>
						{/if}
						<div class="conv-text">
							<span class="conv-title">{c.title}</span>
							<span class="conv-preview">{c.preview}</span>
						</div>
					</button>
				</form>
			{/if}
		{:else}
			<p class="no-conv">No conversations yet.</p>
		{/each}
	</div>
{/snippet}

<div class="chat-shell" class:thread-open={Boolean(activeId)}>
	<aside class="chat-sidebar">
		{@render sidebarContent()}
	</aside>

	<div class="chat-main">
		<div class="chat-thread-header">
			<a href="/chat" class="btn btn-ghost icon-btn chat-back-btn" aria-label="Back to chats">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6" /></svg>
			</a>
			{#if activeConversation}
				{#if activeConversation.type === 'direct'}
					{#if activeConversation.avatar}
						<img src={activeConversation.avatar} alt={activeConversation.title} class="avatar" style="object-fit: cover;" />
					{:else}
						<span class="avatar">{initialsOf(activeConversation.title)}</span>
					{/if}
				{:else}
					<span class="avatar conv-icon">{typeIcon(activeConversation.type)}</span>
				{/if}
				<div>
					<p class="thread-title">{activeConversation.title}</p>
					{#if activeConversation.subtitle}<p class="thread-subtitle">{activeConversation.subtitle}</p>{/if}
				</div>
			{:else}
				<p class="thread-title">Team Chat</p>
			{/if}
		</div>
		<div class="chat-body">
			{@render children()}
		</div>
	</div>

	{#if showSearch}
		<div class="chat-search-panel">
			<div class="chat-search-head">
				<input
					class="field-input"
					placeholder="Search teammates..."
					bind:value={searchQuery}
					use:focusOnMount
				/>
				<button class="btn btn-ghost icon-btn" type="button" onclick={() => { showSearch = false; searchQuery = ''; }} aria-label="Close search">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
				</button>
			</div>
			<div class="chat-search-results">
				{#each filteredTeammates as mate (mate.id)}
					<form
						method="POST"
						action="/chat?/startDirectMessage"
						use:enhance={() => {
							return async ({ update }) => {
								await update();
								showSearch = false;
								searchQuery = '';
							};
						}}
					>
						<input type="hidden" name="otherProfileId" value={mate.id} />
						<button type="submit" class="teammate-row">
							{#if mate.avatar_url}
								<img src={mate.avatar_url} alt={mate.full_name} class="avatar" style="object-fit: cover;" />
							{:else}
								<span class="avatar">{initialsOf(mate.full_name)}</span>
							{/if}
							{mate.full_name}
						</button>
					</form>
				{:else}
					<p class="no-conv">No teammates match "{searchQuery}".</p>
				{/each}
			</div>
		</div>
	{/if}
</div>

<Modal open={showShiftGroup} title="Open Shift Group" onClose={() => (showShiftGroup = false)}>
	<form
		method="POST"
		action="/chat?/openShiftGroup"
		use:enhance={() => {
			return async ({ update, result }) => {
				await update();
				if (result.type === 'redirect' || result.type === 'success') showShiftGroup = false;
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="shiftDate">Date</label>
			<input class="field-input" type="date" id="shiftDate" name="shiftDate" bind:value={shiftDate} required />
		</div>
		{#if data.branches.length > 1}
			<div class="field">
				<label class="field-label" for="branchId">Branch</label>
				<select class="field-select" id="branchId" name="branchId" required>
					{#each data.branches as branch}
						<option value={branch.id}>{branch.name}</option>
					{/each}
				</select>
			</div>
		{:else if data.branches.length === 1}
			<input type="hidden" name="branchId" value={data.branches[0].id} />
		{/if}
		<span class="field-hint">Everyone scheduled to work that day gets added automatically.</span>
		<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Open group</button>
	</form>
</Modal>

<style>
	.chat-shell {
		position: relative;
		display: flex;
		height: calc(100dvh - var(--header-h) - 48px);
		background: var(--surface);
		border: 1px solid var(--border-2);
		border-radius: var(--radius);
		box-shadow: var(--shadow-xs);
		overflow: hidden;
	}

	.chat-sidebar {
		width: 300px;
		flex: 0 0 auto;
		border-right: 1px solid var(--border-2);
		display: flex;
		flex-direction: column;
		overflow-y: auto;
	}

	.sidebar-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 16px 16px 12px;
		border-bottom: 1px solid var(--border-2);
		margin-bottom: 4px;
	}

	.sidebar-action-btn {
		font-size: 12px;
		height: 30px;
		touch-action: manipulation;
	}

	.new-chat-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: calc(100% - 24px);
		margin: 0 12px 10px;
		height: 38px;
		border-radius: var(--radius-sm);
		border: none;
		background: var(--primary);
		color: var(--primary-text);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
		flex: 0 0 auto;
		touch-action: manipulation;
		transition: background var(--dur) var(--ease);
	}

	.new-chat-btn:hover {
		background: var(--primary-h);
	}

	.conv-item-form {
		display: contents;
	}

	.conv-item-btn {
		width: 100%;
		background: none;
		border: none;
		font-family: inherit;
		font-size: inherit;
		text-align: left;
	}

	.conv-list {
		flex: 1;
		overflow-y: auto;
		padding: 4px 6px 10px;
	}

	.conv-item {
		display: flex;
		gap: 10px;
		align-items: center;
		padding: 10px 8px;
		border-radius: var(--radius-sm);
		text-decoration: none;
		color: var(--text);
		transition: background var(--dur) var(--ease);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		position: relative;
		z-index: 1;
	}

	.conv-item:hover {
		background: var(--surface-2);
	}

	.conv-item:active {
		background: var(--primary-soft);
	}

	.conv-item.active {
		background: var(--primary-soft);
	}

	.conv-avatar-wrap {
		position: relative;
		flex: 0 0 auto;
	}

	.conv-avatar {
		width: 38px;
		height: 38px;
		font-size: 13px;
		flex: 0 0 auto;
	}

	.unread-dot {
		position: absolute;
		top: -2px;
		right: -2px;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--danger);
		border: 2px solid var(--surface);
	}

	.unread-title {
		font-weight: 800;
		color: var(--text);
	}

	.conv-icon {
		font-size: 16px;
	}

	.conv-text {
		flex: 1;
		min-width: 0;
	}

	.conv-top {
		display: flex;
		justify-content: space-between;
		gap: 6px;
	}

	.conv-title {
		font-size: 13px;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.conv-time {
		font-size: 10.5px;
		color: var(--muted-2);
		flex: 0 0 auto;
	}

	.conv-preview {
		font-size: 11.5px;
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		display: block;
	}

	.no-conv {
		font-size: 12px;
		color: var(--muted-2);
		padding: 10px;
	}

	.chat-main {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.chat-thread-header {
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 16px;
		border-bottom: 1px solid var(--border-2);
	}

	.chat-back-btn {
		display: none;
		flex: 0 0 auto;
	}

	.thread-title {
		font-size: 14px;
		font-weight: 700;
	}

	.thread-subtitle {
		font-size: 11.5px;
		color: var(--muted);
		margin-top: 1px;
	}

	.chat-body {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}

	.teammate-row {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		background: none;
		border: none;
		padding: 10px 8px;
		border-radius: var(--radius-sm);
		cursor: pointer;
		font-size: 13px;
		color: var(--text);
		text-align: left;
		touch-action: manipulation;
	}

	.teammate-row:hover {
		background: var(--surface-2);
	}

	.chat-search-panel {
		position: absolute;
		inset: 0;
		background: var(--surface);
		z-index: 26;
		display: flex;
		flex-direction: column;
		animation: slideDown var(--dur) var(--ease);
	}

	.chat-search-head {
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 12px 16px;
		border-bottom: 1px solid var(--border-2);
	}

	.chat-search-head .field-input {
		flex: 1;
	}

	.chat-search-results {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 6px 10px;
	}

	@keyframes slideDown {
		from {
			transform: translateY(-100%);
		}
		to {
			transform: translateY(0);
		}
	}

	@media (max-width: 860px) {
		.chat-shell {
			height: calc(100dvh - var(--header-h) - var(--bottom-nav-h) - 32px);
			border: none;
			box-shadow: none;
			border-radius: 0;
			background: transparent;
		}

		.chat-sidebar {
			width: 100%;
		}

		.chat-main {
			display: none;
		}

		.chat-back-btn {
			display: inline-flex;
		}

		/* Opening a chat takes over the whole screen - fixed and full-viewport
		   so it sits above the app's own header and bottom nav, which stay in
		   the DOM underneath but are entirely covered while a thread is open. */
		.chat-shell.thread-open {
			position: fixed;
			inset: 0;
			height: auto;
			z-index: 40;
			background: var(--surface);
		}

		.chat-shell.thread-open .chat-sidebar {
			display: none;
		}

		.chat-shell.thread-open .chat-main {
			display: flex;
		}
	}
</style>
