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

<div class="page-header">
	<div>
		<h1 class="page-title">Announcements</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if announcements.length === 0}
	<p class="empty-state">No announcements yet.</p>
{:else}
	<div class="list">
		{#each announcements as a (a.id)}
			<div class="card">
				<div class="card-body">
					{#if a.urgent}<span class="badge danger" style="margin-bottom: 6px;">Urgent</span>{:else if a.pinned}<span class="badge" style="margin-bottom: 6px;">Pinned</span>{/if}
					<p class="row-title">{a.title}</p>
					<p class="row-meta" style="margin-bottom: 8px;">{a.authorName} · {new Date(a.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
					{#if a.body}<p class="body-text">{a.body}</p>{/if}
					{#if a.photoUrl}<img src={a.photoUrl} alt="" class="photo" />{/if}

					<div class="actions">
						<button class="link-btn" class:liked={a.likedByMe} disabled={busyId === a.id} onclick={() => toggleLike(a)}>♥ {a.likeCount}</button>
						<button class="link-btn" onclick={() => openComments(a)}>💬 {a.commentCount}</button>
					</div>

					{#if openCommentsFor === a.id}
						<div class="comments">
							{#each a.comments as c (c.id)}
								<div class="comment">
									<span class="row-title" style="font-size: 12px;">{c.authorName}</span>
									<span class="row-meta" style="font-size: 13px; color: var(--text-2);">{c.body}</span>
								</div>
							{/each}
							<div class="comment-form">
								<input class="field-input" type="text" placeholder="Write a comment…" bind:value={draftComment} style="height: 32px;" />
								<button class="btn btn-primary" disabled={busyId === a.id} onclick={() => submitComment(a.id)}>Send</button>
							</div>
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.body-text {
		font-size: 14px;
		margin: 0;
	}
	.photo {
		width: 100%;
		border-radius: var(--radius-sm);
		margin-top: 8px;
	}
	.actions {
		display: flex;
		gap: 16px;
		margin-top: 10px;
	}
	.link-btn {
		background: none;
		border: none;
		color: var(--muted-2);
		font-size: 13px;
	}
	.link-btn.liked {
		color: var(--danger);
	}
	.comments {
		border-top: 1px solid var(--border-2);
		margin-top: 10px;
		padding-top: 10px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.comment {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
	.comment-form {
		display: flex;
		gap: 8px;
		margin-top: 6px;
	}
	.comment-form .field-input {
		flex: 1;
	}
</style>
