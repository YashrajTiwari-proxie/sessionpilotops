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

<div class="screen">
	<h1>Report an Incident</h1>

	<form class="card" onsubmit={submit}>
		<label>
			Type
			<select bind:value={type}>
				{#each TYPES as t (t.value)}
					<option value={t.value}>{t.label}</option>
				{/each}
			</select>
		</label>
		<label>
			Severity
			<select bind:value={severity}>
				{#each SEVERITIES as s (s)}
					<option value={s}>{s}</option>
				{/each}
			</select>
		</label>
		<label>
			What happened?
			<textarea bind:value={description} rows="4" required></textarea>
		</label>
		<label>
			Photo (optional)
			<input type="file" accept="image/*" capture="environment" onchange={onFileChange} />
		</label>

		{#if error}<p class="error">{error}</p>{/if}
		{#if success}<p class="success">Reported. Thanks for flagging it.</p>{/if}

		<button class="btn primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit report'}</button>
	</form>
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
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 500;
		color: var(--text-2, #444);
	}
	input,
	select,
	textarea {
		padding: 10px 12px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		font-size: 14px;
		background: var(--surface, #fff);
		font-family: inherit;
	}
	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 0;
	}
	.success {
		color: var(--success, #1a7f37);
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
