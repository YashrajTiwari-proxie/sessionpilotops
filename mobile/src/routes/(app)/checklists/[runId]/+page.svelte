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

<a href="/checklists" class="back-link">← Checklists</a>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	<div class="page-header">
		<div>
			<h1 class="page-title">{data.run.checklists.title}</h1>
		</div>
	</div>

	<div class="items">
		{#each data.run.checklists.checklist_items as item (item.id)}
			<div class="card">
				<div class="card-body item-body">
					<p class="row-title">{item.label}</p>

					{#if item.item_type === 'yes_no'}
						<div class="choice-row">
							<button class="btn" class:btn-primary={values[item.id] === 'yes'} class:btn-ghost={values[item.id] !== 'yes'} onclick={() => (values[item.id] = 'yes')}>Yes</button>
							<button class="btn" class:btn-primary={values[item.id] === 'no'} class:btn-ghost={values[item.id] !== 'no'} onclick={() => (values[item.id] = 'no')}>No</button>
						</div>
					{:else if item.item_type === 'pass_fail'}
						<div class="choice-row">
							<button class="btn" class:btn-primary={values[item.id] === 'pass'} class:btn-ghost={values[item.id] !== 'pass'} onclick={() => (values[item.id] = 'pass')}>Pass</button>
							<button class="btn" class:btn-danger={values[item.id] === 'fail'} class:btn-ghost={values[item.id] !== 'fail'} onclick={() => (values[item.id] = 'fail')}>Fail</button>
						</div>
					{:else if item.item_type === 'number' || item.item_type === 'temperature'}
						<input class="field-input" type="number" bind:value={values[item.id]} />
					{:else if item.item_type === 'image' || item.item_type === 'video'}
						<input
							class="field-input"
							type="file"
							accept={item.item_type === 'image' ? 'image/*' : 'video/*'}
							capture="environment"
							onchange={(e) => onFileChange(item, e)}
							style="height: auto; padding: 8px 10px;"
						/>
						{#if uploadingId === item.id}<span class="field-hint">Uploading…</span>{/if}
						{#if photoPaths[item.id]}<span class="badge success">Uploaded</span>{/if}
					{:else}
						<input class="field-input" type="text" bind:value={values[item.id]} />
					{/if}
				</div>
			</div>
		{/each}
	</div>

	{#if error}<p class="field-error" style="margin-top: 12px;">{error}</p>{/if}
	<button class="btn btn-primary full-width" style="margin-top: 14px;" disabled={submitting} onclick={submit}>
		{submitting ? 'Submitting…' : 'Submit'}
	</button>
{/if}

<style>
	.items {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.item-body {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.choice-row {
		display: flex;
		gap: 8px;
	}
	.choice-row .btn {
		flex: 1;
	}
</style>
