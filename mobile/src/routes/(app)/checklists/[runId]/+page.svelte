<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';
	import { getSupabase } from '$lib/mobileSupabase';

	type ChecklistItem = { id: string; label: string; item_type: string; sort_order: number };
	type RunDetail = {
		run: {
			id: string;
			checklist_id: string;
			checklists: { title: string; checklist_items: ChecklistItem[]; branches: { restaurant_id: string } };
		};
		responses: { item_id: string; value_json: { value?: string }; photo_path: string | null }[];
	};

	let data = $state<RunDetail | null>(null);
	let loading = $state(true);
	let values = $state<Record<string, string>>({});
	let photoPaths = $state<Record<string, string | null>>({});
	let uploadingId = $state<string | null>(null);
	let submitting = $state(false);
	let error = $state<string | null>(null);

	async function load() {
		loading = true;
		try {
			data = await api.get<RunDetail>(`/api/mobile/checklists/${page.params.runId}`);
			for (const r of data.responses) {
				if (r.value_json?.value !== undefined) values[r.item_id] = r.value_json.value;
				if (r.photo_path) photoPaths[r.item_id] = r.photo_path;
			}
		} catch {
			goto('/checklists');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	async function uploadPhoto(item: ChecklistItem, file: File) {
		if (!data) return;
		uploadingId = item.id;
		try {
			const supabase = await getSupabase();
			const restaurantId = data.run.checklists.branches.restaurant_id;
			const path = `${restaurantId}/${data.run.checklist_id}/${data.run.id}/${item.id}-${file.name}`;
			const { error: uploadError } = await supabase.storage.from('checklist-media').upload(path, file, { upsert: true });
			if (uploadError) throw uploadError;
			photoPaths[item.id] = path;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Upload failed.';
		} finally {
			uploadingId = null;
		}
	}

	function onFileChange(item: ChecklistItem, event: Event) {
		const input = event.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) uploadPhoto(item, file);
	}

	async function submit() {
		if (!data) return;
		error = null;
		submitting = true;
		try {
			const responses = data.run.checklists.checklist_items.map((item) => ({
				itemId: item.id,
				value: values[item.id] ?? '',
				photoPath: photoPaths[item.id] ?? null
			}));
			await api.post(`/api/mobile/checklists/${page.params.runId}`, { responses });
			goto('/checklists');
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			submitting = false;
		}
	}
</script>

<div class="screen">
	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		<h1>{data.run.checklists.title}</h1>

		<div class="items">
			{#each data.run.checklists.checklist_items as item (item.id)}
				<div class="card">
					<strong>{item.label}</strong>

					{#if item.item_type === 'yes_no'}
						<div class="choice-row">
							<button class="choice" class:selected={values[item.id] === 'yes'} onclick={() => (values[item.id] = 'yes')}>Yes</button>
							<button class="choice" class:selected={values[item.id] === 'no'} onclick={() => (values[item.id] = 'no')}>No</button>
						</div>
					{:else if item.item_type === 'pass_fail'}
						<div class="choice-row">
							<button class="choice" class:selected={values[item.id] === 'pass'} onclick={() => (values[item.id] = 'pass')}>Pass</button>
							<button class="choice" class:selected={values[item.id] === 'fail'} onclick={() => (values[item.id] = 'fail')}>Fail</button>
						</div>
					{:else if item.item_type === 'number' || item.item_type === 'temperature'}
						<input type="number" bind:value={values[item.id]} />
					{:else if item.item_type === 'image' || item.item_type === 'video'}
						<input type="file" accept={item.item_type === 'image' ? 'image/*' : 'video/*'} capture="environment" onchange={(e) => onFileChange(item, e)} />
						{#if uploadingId === item.id}<span class="muted small">Uploading…</span>{/if}
						{#if photoPaths[item.id]}<span class="muted small">✓ Uploaded</span>{/if}
					{:else}
						<input type="text" bind:value={values[item.id]} />
					{/if}
				</div>
			{/each}
		</div>

		{#if error}<p class="error">{error}</p>{/if}
		<button class="btn primary" disabled={submitting} onclick={submit}>{submitting ? 'Submitting…' : 'Submit'}</button>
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
	.items {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.choice-row {
		display: flex;
		gap: 8px;
	}
	.choice {
		flex: 1;
		padding: 10px;
		border-radius: var(--radius-sm, 8px);
		border: 1.5px solid var(--border, #ddd);
		background: var(--surface, #fff);
		font-size: 13px;
		font-weight: 600;
	}
	.choice.selected {
		background: var(--primary, #111);
		border-color: var(--primary, #111);
		color: #fff;
	}
	input[type='text'],
	input[type='number'] {
		padding: 10px 12px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		font-size: 14px;
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
	}
	.muted.small {
		font-size: 12px;
	}
	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 0;
	}
	.btn {
		padding: 12px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		font-size: 14px;
		font-weight: 600;
	}
	.btn.primary {
		background: var(--primary, #111);
		color: #fff;
	}
	.btn:disabled {
		opacity: 0.6;
	}
</style>
