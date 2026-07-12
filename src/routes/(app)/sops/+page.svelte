<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>SOPs - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Standard Operating Procedures</h1>
		<p class="page-sub">Document how things are done and track who has read them.</p>
	</div>
	{#if data.canManage}
		<a class="btn btn-primary" href="/sops/new">+ New SOP</a>
	{/if}
</div>

{#if data.sops.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No SOPs yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 8px;">
		{#each data.sops as sop (sop.id)}
			<a href={`/sops/${sop.id}`} class="card" style="text-decoration: none; color: inherit;">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">{sop.title}</p>
						<p style="font-size: 11px; color: var(--muted); margin-top: 2px;">v{sop.version} · {sop.sop_acknowledgements?.length ?? 0} acknowledged</p>
					</div>
					{#if sop.acknowledgedByMe}
						<span class="badge success">Acknowledged</span>
					{:else}
						<span class="badge muted">Review needed</span>
					{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}
