<script lang="ts">
	import { api } from '$lib/api';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';

	const TYPES = [
		{ value: 'incident', label: 'Incident' },
		{ value: 'near_miss', label: 'Near miss' },
		{ value: 'customer_complaint', label: 'Customer complaint' },
		{ value: 'equipment_failure', label: 'Equipment failure' },
		{ value: 'food_contamination', label: 'Food contamination' }
	];
	const SEVERITIES = ['low', 'medium', 'high'];

	let type = $state('incident');
	let severity = $state('medium');
	let description = $state('');
	let photo = $state<File | null>(null);
	let submitting = $state(false);
	let error = $state<string | null>(null);
	let success = $state(false);

	function onFileChange(event: Event) {
		const input = event.target as HTMLInputElement;
		photo = input.files?.[0] ?? null;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		success = false;

		if (!description.trim()) {
			error = 'Describe what happened.';
			return;
		}

		submitting = true;
		try {
			let photoPath: string | null = null;
			const restaurantId = auth.bootstrap?.profile?.restaurant_id;
			if (photo && restaurantId) {
				const supabase = await getSupabase();
				photoPath = `${restaurantId}/${Date.now()}-${photo.name}`;
				const { error: uploadError } = await supabase.storage.from('incident-photos').upload(photoPath, photo);
				if (uploadError) throw uploadError;
			}

			await api.post('/api/mobile/incidents', { type, severity, description, photoPath });
			description = '';
			photo = null;
			success = true;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			submitting = false;
		}
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">Report an Incident</h1>
	</div>
</div>

<form class="card" onsubmit={submit}>
	<div class="card-body">
		<div class="field">
			<label class="field-label" for="type">Type</label>
			<select class="field-select" id="type" bind:value={type}>
				{#each TYPES as t (t.value)}
					<option value={t.value}>{t.label}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label class="field-label" for="severity">Severity</label>
			<select class="field-select" id="severity" bind:value={severity}>
				{#each SEVERITIES as s (s)}
					<option value={s}>{s}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label class="field-label" for="description">What happened?</label>
			<textarea class="field-textarea" id="description" bind:value={description} rows="4" required></textarea>
		</div>
		<div class="field">
			<label class="field-label" for="photo">Photo (optional)</label>
			<input class="field-input" id="photo" type="file" accept="image/*" capture="environment" onchange={onFileChange} style="height: auto; padding: 8px 10px;" />
		</div>

		{#if error}<p class="field-error" style="margin-top: 4px;">{error}</p>{/if}
		{#if success}<span class="badge success" style="margin-top: 4px;">Reported - thanks for flagging it</span>{/if}

		<button class="btn btn-primary full-width" style="margin-top: 4px;" type="submit" disabled={submitting}>
			{submitting ? 'Submitting…' : 'Submit report'}
		</button>
	</div>
</form>
