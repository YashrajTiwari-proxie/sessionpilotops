<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<svelte:head>
	<title>{data.sop.title} - SessionPilot OPS</title>
</svelte:head>

<a href="/sops" class="back-link">&larr; Back to SOPs</a>

<h1 class="page-title" style="margin-bottom: 4px;">{data.sop.title}</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 16px;">Version {data.sop.version}</p>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="margin-bottom: 16px;">
	<div class="card-body">
		{#if data.sop.description}
			<p style="font-size: 13px; color: var(--text-2); white-space: pre-wrap; margin-bottom: 12px;">{data.sop.description}</p>
		{/if}

		{#if data.attachments.length > 0}
			<div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px;">
				{#each data.attachments as att}
					<a href={att.url} target="_blank" rel="noreferrer" style="font-size: 12px; color: var(--primary-dark);">{att.name}</a>
				{/each}
			</div>
		{/if}

		{#if data.acknowledgedByMe}
			<span class="badge success">You acknowledged this SOP</span>
		{:else}
			<form method="POST" action="?/acknowledge" use:enhance>
				<button class="btn btn-primary" type="submit">Acknowledge</button>
			</form>
		{/if}
	</div>
</div>

{#if data.canManage}
	<div class="card">
		<div class="card-header"><span class="card-title">Acknowledgements ({data.sop.sop_acknowledgements.length})</span></div>
		<div class="card-body">
			{#if data.sop.sop_acknowledgements.length === 0}
				<p style="font-size: 12px; color: var(--muted);">No one has acknowledged this SOP yet.</p>
			{:else}
				<ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px;">
					{#each data.sop.sop_acknowledgements as ack}
						<li style="font-size: 12px; display: flex; justify-content: space-between;">
							<a href={`/employees/${ack.profile_id}`} style="color: inherit; text-decoration: none;">{ack.profiles?.full_name}</a>
							<span style="color: var(--muted);">{new Date(ack.acknowledged_at).toLocaleDateString()}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
{/if}
