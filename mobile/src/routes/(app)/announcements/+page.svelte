<script lang="ts">
	import { api } from '$lib/api';

	type Comment = { id: string; body: string; authorName: string; createdAt: string; isMine: boolean; replies: Comment[] };
	type Announcement = {
		id: string;
		title: string;
		body: string | null;
		pinned: boolean;
		urgent: boolean;
		photoUrl: string | null;
		createdAt: string;
		authorName: string;
		likeCount: number;
		likedByMe: boolean;
		comments: Comment[];
		commentCount: number;
	};

	let announcements = $state<Announcement[]>([]);
	let loading = $state(true);
	let openCommentsFor = $state<string | null>(null);
	let draftComment = $state('');
	let busyId = $state<string | null>(null);

	async function load() {
		loading = true;
		try {
			const data = await api.get<{ announcements: Announcement[] }>('/api/mobile/announcements');
			announcements = data.announcements;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	async function toggleLike(a: Announcement) {
		busyId = a.id;
		try {
			await api.post('/api/mobile/announcements', { action: 'toggleLike', announcementId: a.id, liked: a.likedByMe });
			await load();
		} finally {
			busyId = null;
		}
	}

	function openComments(a: Announcement) {
		openCommentsFor = openCommentsFor === a.id ? null : a.id;
		draftComment = '';
	}

	async function submitComment(announcementId: string) {
		if (!draftComment.trim()) return;
		busyId = announcementId;
		try {
			await api.post('/api/mobile/announcements', { action: 'comment', announcementId, body: draftComment });
			draftComment = '';
			await load();
		} finally {
			busyId = null;
		}
	}
</script>

<div class="screen">
	<h1>Announcements</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if announcements.length === 0}
		<p class="muted">No announcements yet.</p>
	{:else}
		<ul class="list">
			{#each announcements as a (a.id)}
				<li class="card">
					{#if a.urgent}<span class="tag urgent">Urgent</span>{:else if a.pinned}<span class="tag pinned">Pinned</span>{/if}
					<strong>{a.title}</strong>
					<span class="muted small">{a.authorName} · {new Date(a.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
					{#if a.body}<p>{a.body}</p>{/if}
					{#if a.photoUrl}<img src={a.photoUrl} alt="" class="photo" />{/if}

					<div class="actions">
						<button class="link-btn" class:liked={a.likedByMe} disabled={busyId === a.id} onclick={() => toggleLike(a)}>
							♥ {a.likeCount}
						</button>
						<button class="link-btn" onclick={() => openComments(a)}>💬 {a.commentCount}</button>
					</div>

					{#if openCommentsFor === a.id}
						<div class="comments">
							{#each a.comments as c (c.id)}
								<div class="comment">
									<strong>{c.authorName}</strong>
									<span>{c.body}</span>
								</div>
							{/each}
							<div class="comment-form">
								<input type="text" placeholder="Write a comment…" bind:value={draftComment} />
								<button class="btn" disabled={busyId === a.id} onclick={() => submitComment(a.id)}>Send</button>
							</div>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	h1 {
		font-size: 20px;
		margin: 0;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.card p {
		margin: 0;
		font-size: 14px;
	}
	.photo {
		width: 100%;
		border-radius: var(--radius-sm, 8px);
		margin-top: 4px;
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.muted.small {
		font-size: 11px;
	}
	.tag {
		align-self: flex-start;
		font-size: 11px;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 999px;
	}
	.tag.urgent {
		background: var(--danger-soft, #fbdcd7);
		color: var(--danger, #c0392b);
	}
	.tag.pinned {
		background: var(--primary-soft, #eee);
		color: var(--primary-dark, #111);
	}
	.actions {
		display: flex;
		gap: 16px;
		margin-top: 6px;
	}
	.link-btn {
		background: none;
		border: none;
		color: var(--muted-2, #888);
		font-size: 13px;
	}
	.link-btn.liked {
		color: var(--danger, #c0392b);
	}
	.comments {
		border-top: 1px solid var(--border, #eee);
		margin-top: 8px;
		padding-top: 8px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.comment {
		font-size: 13px;
		display: flex;
		flex-direction: column;
	}
	.comment strong {
		font-size: 12px;
	}
	.comment-form {
		display: flex;
		gap: 8px;
		margin-top: 4px;
	}
	.comment-form input {
		flex: 1;
		padding: 8px 10px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		font-size: 13px;
	}
	.btn {
		padding: 8px 14px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		background: var(--primary, #111);
		color: #fff;
		font-size: 13px;
		font-weight: 600;
	}
</style>
