<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { createClient } from '$lib/supabaseClient';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let viewCounts = $state<Record<string, number>>(Object.fromEntries(data.announcements.map((a) => [a.id, a.viewCount])));
	let viewersOpenFor = $state<string | null>(null);
	const seenIds = new Set(data.announcements.filter((a) => a.viewedByMe).map((a) => a.id));

	async function markSeen(id: string) {
		if (seenIds.has(id) || !data.myProfileId) return;
		seenIds.add(id);
		const client = createClient();
		const { error } = await client
			.from('announcement_views')
			.upsert({ announcement_id: id, profile_id: data.myProfileId }, { onConflict: 'announcement_id,profile_id', ignoreDuplicates: true });
		if (!error) viewCounts[id] = (viewCounts[id] ?? 0) + 1;
	}

	// A post only counts as "seen" once it's been visibly on screen for a couple
	// of seconds, not just scrolled past - mirrors how the urgent popup's "Got
	// it" button counts as an explicit acknowledgement.
	function trackSeen(node: HTMLElement, id: string) {
		if (seenIds.has(id) || typeof IntersectionObserver === 'undefined') return {};
		let timer: ReturnType<typeof setTimeout> | null = null;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						if (!timer) timer = setTimeout(() => markSeen(id), 2500);
					} else if (timer) {
						clearTimeout(timer);
						timer = null;
					}
				}
			},
			{ threshold: 0.6 }
		);
		observer.observe(node);
		return {
			destroy() {
				if (timer) clearTimeout(timer);
				observer.disconnect();
			}
		};
	}

	let title = $state('');
	let body = $state('');
	let urgent = $state(false);
	let pinned = $state(false);
	let composerFocused = $state(false);
	let photoPreview = $state<string | null>(null);
	let photoInput = $state<HTMLInputElement | null>(null);

	let expanded = $state<Record<string, boolean>>({});
	let menuOpenFor = $state<string | null>(null);
	let activeReplyId = $state<string | null>(null);
	let filterKind = $state<'all' | 'urgent' | 'pinned'>('all');

	let firstName = $derived((data.profile?.full_name ?? '').split(' ')[0]);
	let greeting = $derived.by(() => {
		const h = new Date().getHours();
		if (h < 5) return 'Good night';
		if (h < 12) return 'Good morning';
		if (h < 17) return 'Good afternoon';
		if (h < 21) return 'Good evening';
		return 'Good night';
	});

	let filteredAnnouncements = $derived(
		data.announcements.filter((a) => (filterKind === 'all' ? true : filterKind === 'urgent' ? a.urgent : a.pinned))
	);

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

	function toggleExpanded(id: string) {
		expanded[id] = !expanded[id];
	}

	function onPhotoChange(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) {
			photoPreview = null;
			return;
		}
		photoPreview = URL.createObjectURL(file);
	}

	function clearPhoto() {
		photoPreview = null;
		if (photoInput) photoInput.value = '';
	}
</script>

<svelte:head>
	<title>Announcements - SessionPilot OPS</title>
</svelte:head>

<div class="page-header feed">
	<div>
		<h1 class="page-title">{greeting}{firstName ? `, ${firstName}` : ''}</h1>
		<p class="page-sub">Team-wide news, updates and shoutouts.</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error feed" style="margin-bottom: 16px;">{form.error}</p>
{/if}

{#if data.canManage}
	<div class="card composer feed">
		<div class="card-body">
			<form
				method="POST"
				action="?/create"
				enctype="multipart/form-data"
				use:enhance={() => {
					return async ({ update, result }) => {
						await update();
						if (result.type === 'success') {
							title = '';
							body = '';
							urgent = false;
							pinned = false;
							composerFocused = false;
							clearPhoto();
						}
					};
				}}
			>
				<div class="composer-row">
					<span class="avatar composer-avatar">{initialsOf('Me')}</span>
					<div class="composer-fields">
						<input
							class="composer-title"
							name="title"
							bind:value={title}
							onfocus={() => (composerFocused = true)}
							placeholder="What's happening at your restaurant?"
							maxlength="120"
							required
						/>
						{#if composerFocused || body}
							<textarea class="composer-body" name="body" bind:value={body} placeholder="Add more detail (optional)" rows="2"></textarea>
						{/if}
						{#if photoPreview}
							<div class="composer-photo-preview">
								<img src={photoPreview} alt="Attachment preview" />
								<button type="button" class="composer-photo-remove" onclick={clearPhoto} aria-label="Remove photo">
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
								</button>
							</div>
						{/if}
					</div>
				</div>
				{#if composerFocused || title || photoPreview}
					<div class="composer-actions">
						<div class="composer-toggles">
							<label class="pill-toggle photo-pill">
								<input
									bind:this={photoInput}
									type="file"
									name="photo"
									accept="image/*"
									onchange={onPhotoChange}
									style="position: absolute; inset: 0; opacity: 0; cursor: pointer;"
								/>
								🖼️ Photo
							</label>
							<label class="pill-toggle urgent">
								<input type="checkbox" name="urgent" bind:checked={urgent} />
								🚨 Urgent — pop up for everyone
							</label>
							<label class="pill-toggle">
								<input type="checkbox" name="pinned" bind:checked={pinned} disabled={urgent} />
								📌 Pin to top
							</label>
						</div>
						<button class="btn btn-primary" type="submit" disabled={!title.trim()}>Post</button>
					</div>
				{/if}
			</form>
		</div>
	</div>
{/if}

{#if data.announcements.length === 0}
	<div class="card feed" style="min-height: 160px; position: relative;">
		<EmptyState message="No announcements yet." />
	</div>
{:else}
	<div class="filter-bubbles feed">
		<button class="bubble" class:active={filterKind === 'all'} type="button" onclick={() => (filterKind = 'all')}>All</button>
		<button class="bubble" class:active={filterKind === 'urgent'} type="button" onclick={() => (filterKind = 'urgent')}>🚨 Urgent</button>
		<button class="bubble" class:active={filterKind === 'pinned'} type="button" onclick={() => (filterKind = 'pinned')}>📌 Pinned</button>
	</div>

	{#if filteredAnnouncements.length === 0}
		<div class="card feed" style="min-height: 120px; position: relative;">
			<EmptyState message={`No ${filterKind} announcements.`} />
		</div>
	{:else}
	<div class="feed post-list">
		{#each filteredAnnouncements as item (item.id)}
			<div class="card post" class:urgent-post={item.urgent} use:trackSeen={item.id}>
				<div class="card-body">
					<div class="post-row">
						{#if item.authorAvatar}
							<img src={item.authorAvatar} alt={item.authorName} class="avatar post-avatar" style="object-fit: cover;" />
						{:else}
							<span class="avatar post-avatar">{initialsOf(item.authorName)}</span>
						{/if}
						<div class="post-main">
							<div class="post-head">
								<span class="post-author">{item.authorName}</span>
								<span class="post-dot">·</span>
								<span class="post-time">{relTime(item.createdAt)}</span>
								{#if item.urgent}<span class="badge danger">🚨 Urgent</span>{/if}
								{#if item.pinned && !item.urgent}<span class="badge">📌 Pinned</span>{/if}

								{#if data.canManage}
									<div class="post-menu">
										<button
											class="btn btn-ghost icon-btn"
											type="button"
											aria-label="More options"
											onclick={() => (menuOpenFor = menuOpenFor === item.id ? null : item.id)}
										>
											<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
										</button>
										{#if menuOpenFor === item.id}
											<div class="post-menu-dropdown">
												<form
													method="POST"
													action="?/togglePin"
													use:enhance={() => {
														return async ({ update }) => {
															await update();
															menuOpenFor = null;
														};
													}}
												>
													<input type="hidden" name="id" value={item.id} />
													<input type="hidden" name="pinned" value={String(item.pinned)} />
													<button type="submit">{item.pinned ? 'Unpin' : 'Pin'}</button>
												</form>
												<form
													method="POST"
													action="?/remove"
													use:enhance={() => {
														return async ({ update }) => {
															await update();
															menuOpenFor = null;
														};
													}}
												>
													<input type="hidden" name="id" value={item.id} />
													<button type="submit" class="danger">Delete</button>
												</form>
											</div>
										{/if}
									</div>
								{/if}
							</div>

							<p class="post-title">{item.title}</p>
							{#if item.body}<p class="post-body">{item.body}</p>{/if}
							{#if item.photoUrl}
								<a href={item.photoUrl} target="_blank" rel="noreferrer" class="post-photo-link">
									<img src={item.photoUrl} alt={item.title} class="post-photo" />
								</a>
							{/if}

							<div class="post-actions">
								<form method="POST" action="?/toggleLike" use:enhance>
									<input type="hidden" name="announcementId" value={item.id} />
									<input type="hidden" name="liked" value={String(item.likedByMe)} />
									<button class="action-btn like" class:active={item.likedByMe} type="submit">
										<svg width="17" height="17" viewBox="0 0 24 24" fill={item.likedByMe ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
										</svg>
										{item.likeCount > 0 ? item.likeCount : 'Like'}
									</button>
								</form>
								<button class="action-btn" type="button" onclick={() => toggleExpanded(item.id)}>
									<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
									</svg>
									{item.commentCount > 0 ? item.commentCount : 'Comment'}
								</button>
								<button
									class="action-btn seen"
									type="button"
									onclick={() => (viewersOpenFor = viewersOpenFor === item.id ? null : item.id)}
									title="Who has seen this"
								>
									<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" /><circle cx="12" cy="12" r="3" />
									</svg>
									{viewCounts[item.id] > 0 ? viewCounts[item.id] : 'Seen'}
								</button>
							</div>

							{#if viewersOpenFor === item.id}
								<div class="seen-panel">
									{#if item.viewers.length === 0}
										<p class="no-comments">No one has seen this yet.</p>
									{:else}
										<p class="panel-label" style="margin-bottom: 6px;">Seen by</p>
										<div class="seen-list">
											{#each item.viewers as v, i (i)}
												<span class="seen-chip">
													{#if v.avatar}
														<img src={v.avatar} alt={v.name} class="avatar avatar-sm" style="object-fit: cover;" />
													{:else}
														<span class="avatar avatar-sm">{initialsOf(v.name)}</span>
													{/if}
													{v.name}
												</span>
											{/each}
										</div>
									{/if}
								</div>
							{/if}

							{#if expanded[item.id]}
								<div class="thread">
									{#each item.comments as c (c.id)}
										<div class="comment">
											{#if c.authorAvatar}
												<img src={c.authorAvatar} alt={c.authorName} class="avatar avatar-sm" style="object-fit: cover;" />
											{:else}
												<span class="avatar avatar-sm">{initialsOf(c.authorName)}</span>
											{/if}
											<div class="comment-body">
												<div class="comment-bubble">
													<span class="comment-author">{c.authorName}</span>
													<p class="comment-text">{c.body}</p>
												</div>
												<div class="comment-links">
													<span class="comment-time">{relTime(c.createdAt)}</span>
													<button type="button" class="reply-link" onclick={() => (activeReplyId = activeReplyId === c.id ? null : c.id)}>
														Reply
													</button>
													{#if c.isMine || data.canManage}
														<form method="POST" action="?/deleteComment" use:enhance style="display: inline;">
															<input type="hidden" name="id" value={c.id} />
															<button type="submit" class="reply-link">Delete</button>
														</form>
													{/if}
												</div>

												{#if activeReplyId === c.id}
													<form
														method="POST"
														action="?/comment"
														class="reply-form"
														use:enhance={() => {
															return async ({ update }) => {
																await update();
																activeReplyId = null;
															};
														}}
													>
														<input type="hidden" name="announcementId" value={item.id} />
														<input type="hidden" name="parentCommentId" value={c.id} />
														<input class="field-input" name="body" placeholder={`Reply to ${c.authorName}`} required />
														<button class="btn btn-primary" type="submit">Reply</button>
													</form>
												{/if}

												{#each c.replies as r (r.id)}
													<div class="reply">
														{#if r.authorAvatar}
															<img src={r.authorAvatar} alt={r.authorName} class="avatar avatar-sm" style="object-fit: cover;" />
														{:else}
															<span class="avatar avatar-sm">{initialsOf(r.authorName)}</span>
														{/if}
														<div class="comment-body">
															<div class="comment-bubble">
																<span class="comment-author">{r.authorName}</span>
																<p class="comment-text">{r.body}</p>
															</div>
															<div class="comment-links">
																<span class="comment-time">{relTime(r.createdAt)}</span>
																{#if r.isMine || data.canManage}
																	<form method="POST" action="?/deleteComment" use:enhance>
																		<input type="hidden" name="id" value={r.id} />
																		<button type="submit" class="reply-link">Delete</button>
																	</form>
																{/if}
															</div>
														</div>
													</div>
												{/each}
											</div>
										</div>
									{:else}
										<p class="no-comments">No comments yet. Be the first to reply.</p>
									{/each}

									<form
										method="POST"
										action="?/comment"
										class="comment-composer"
										use:enhance={() => {
											return async ({ update, formElement }) => {
												await update();
												formElement.reset();
											};
										}}
									>
										<input type="hidden" name="announcementId" value={item.id} />
										<input class="field-input" name="body" placeholder="Write a comment..." required />
										<button class="btn btn-primary" type="submit">Post</button>
									</form>
								</div>
							{/if}
						</div>
					</div>
				</div>
			</div>
		{/each}
	</div>
	{/if}
{/if}

<style>
	.feed {
		max-width: 760px;
		margin: 0 auto;
	}

	.page-header.feed {
		margin-bottom: 24px;
	}

	.card.feed {
		margin-bottom: 20px;
	}

	.filter-bubbles {
		display: flex;
		gap: 8px;
		margin-bottom: 16px;
		overflow-x: auto;
	}

	.bubble {
		flex: 0 0 auto;
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 999px;
		padding: 6px 14px;
		font-size: 12.5px;
		font-weight: 500;
		color: var(--text-2);
		cursor: pointer;
		white-space: nowrap;
		transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease), color var(--dur) var(--ease);
	}

	.bubble:hover {
		background: var(--surface-2);
	}

	.bubble.active {
		background: var(--primary-soft);
		border-color: var(--primary-ring);
		color: var(--primary-dark);
		font-weight: 700;
	}

	.post-list {
		display: flex;
		flex-direction: column;
		gap: 18px;
	}

	.composer :global(.card-body),
	.post :global(.card-body) {
		padding: 20px 22px;
	}

	.avatar-sm {
		width: 28px;
		height: 28px;
		font-size: 11px;
	}

	.composer-avatar,
	.post-avatar {
		width: 42px;
		height: 42px;
		font-size: 15px;
		flex: 0 0 auto;
	}

	.composer-row {
		display: flex;
		gap: 14px;
	}

	.composer-fields {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}

	.composer-title {
		border: none;
		outline: none;
		background: transparent;
		font-size: 16px;
		font-weight: 500;
		padding: 8px 0;
	}

	.composer-body {
		border: none;
		outline: none;
		background: transparent;
		font-size: 14px;
		color: var(--text-2);
		resize: vertical;
		font-family: inherit;
		padding: 0;
	}

	.composer-photo-preview {
		position: relative;
		display: inline-block;
		max-width: 280px;
	}

	.composer-photo-preview img {
		width: 100%;
		max-height: 220px;
		object-fit: cover;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border);
		display: block;
	}

	.composer-photo-remove {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 24px;
		height: 24px;
		border-radius: 50%;
		background: rgba(17, 19, 24, 0.65);
		color: #fff;
		border: none;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.composer-actions {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
		margin-top: 14px;
		padding-top: 14px;
		border-top: 1px solid var(--border-2);
		padding-left: 56px;
	}

	.composer-toggles {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.pill-toggle {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		font-weight: 500;
		color: var(--muted);
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: 999px;
		padding: 6px 12px;
		cursor: pointer;
		user-select: none;
	}

	.pill-toggle.urgent:has(input:checked) {
		background: #fbe9e9;
		color: var(--danger);
		border-color: rgba(217, 54, 54, 0.3);
	}

	.pill-toggle:has(input:checked):not(.urgent) {
		background: var(--primary-soft);
		color: var(--primary-dark);
		border-color: var(--primary-ring);
	}

	.pill-toggle input[type='checkbox'] {
		accent-color: var(--primary-dark);
	}

	.post-row {
		display: flex;
		gap: 14px;
	}

	.post-main {
		flex: 1;
		min-width: 0;
	}

	.post-head {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
		position: relative;
	}

	.post-author {
		font-size: 14.5px;
		font-weight: 700;
	}

	.post-dot {
		color: var(--muted-2);
	}

	.post-time {
		font-size: 12.5px;
		color: var(--muted);
	}

	.post-menu {
		margin-left: auto;
		position: relative;
	}

	.post-menu-dropdown {
		position: absolute;
		right: 0;
		top: 34px;
		background: var(--surface);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		box-shadow: var(--shadow-md);
		z-index: 10;
		display: flex;
		flex-direction: column;
		min-width: 130px;
		overflow: hidden;
	}

	.post-menu-dropdown form {
		display: contents;
	}

	.post-menu-dropdown button {
		background: none;
		border: none;
		text-align: left;
		font-size: 13px;
		padding: 10px 14px;
		cursor: pointer;
		color: var(--text);
	}

	.post-menu-dropdown button:hover {
		background: var(--surface-2);
	}

	.post-menu-dropdown button.danger {
		color: var(--danger);
	}

	.post-title {
		font-size: 15.5px;
		font-weight: 600;
		margin-top: 5px;
		line-height: 1.4;
	}

	.post-body {
		font-size: 14px;
		color: var(--text-2);
		margin-top: 6px;
		white-space: pre-wrap;
		line-height: 1.55;
	}

	.post-photo-link {
		display: block;
		margin-top: 12px;
	}

	.post-photo {
		width: 100%;
		max-height: 420px;
		object-fit: cover;
		border-radius: var(--radius);
		border: 1px solid var(--border-2);
	}

	.post-actions {
		display: flex;
		gap: 28px;
		margin-top: 14px;
	}

	.action-btn {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		background: none;
		border: none;
		cursor: pointer;
		color: var(--muted);
		font-size: 13px;
		font-weight: 500;
		padding: 4px 0;
		transition: color var(--dur) var(--ease);
	}

	.action-btn:hover {
		color: var(--text);
	}

	.action-btn.like.active {
		color: var(--danger);
	}

	.action-btn.seen {
		margin-left: auto;
	}

	.seen-panel {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--border-2);
	}

	.seen-list {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.seen-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--text-2);
		background: var(--surface-2);
		border-radius: 999px;
		padding: 3px 10px 3px 3px;
	}

	.urgent-post {
		border-color: rgba(217, 54, 54, 0.35);
		box-shadow: 0 0 0 1px rgba(217, 54, 54, 0.08);
	}

	.thread {
		margin-top: 16px;
		padding-top: 16px;
		border-top: 1px solid var(--border-2);
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.comment,
	.reply {
		display: flex;
		gap: 10px;
	}

	.reply {
		margin-top: 10px;
		margin-left: 38px;
	}

	.comment-body {
		flex: 1;
		min-width: 0;
	}

	.comment-bubble {
		background: var(--surface-2);
		border-radius: var(--radius-sm);
		padding: 8px 12px;
		display: inline-block;
		max-width: 100%;
	}

	.comment-author {
		font-size: 12.5px;
		font-weight: 700;
		display: block;
		margin-bottom: 2px;
	}

	.comment-text {
		font-size: 13.5px;
		color: var(--text-2);
		white-space: pre-wrap;
		line-height: 1.45;
	}

	.comment-links {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-top: 4px;
		padding-left: 12px;
	}

	.comment-time {
		font-size: 11px;
		color: var(--muted-2);
	}

	.reply-link {
		background: none;
		border: none;
		cursor: pointer;
		color: var(--muted);
		font-size: 12px;
		font-weight: 600;
		padding: 0;
	}

	.reply-link:hover {
		color: var(--primary-dark);
	}

	.reply-form,
	.comment-composer {
		display: flex;
		gap: 10px;
		margin-top: 10px;
	}

	.reply-form input,
	.comment-composer input {
		flex: 1;
	}

	.no-comments {
		font-size: 12.5px;
		color: var(--muted-2);
	}

	@media (max-width: 640px) {
		.composer :global(.card-body),
		.post :global(.card-body) {
			padding: 16px;
		}

		.composer-avatar,
		.post-avatar {
			width: 36px;
			height: 36px;
			font-size: 13px;
		}

		.composer-actions {
			padding-left: 0;
		}

		.post-actions {
			gap: 22px;
		}

		.reply {
			margin-left: 20px;
		}
	}
</style>
