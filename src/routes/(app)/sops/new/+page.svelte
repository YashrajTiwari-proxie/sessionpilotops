<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>New SOP - SessionPilot OPS</title>
</svelte:head>

<a href="/sops" class="back-link">&larr; Back to SOPs</a>

<h1 class="page-title" style="margin-bottom: 20px;">New SOP</h1>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="max-width: 560px; margin: 0 auto;">
	<div class="card-body">
		<form method="POST" enctype="multipart/form-data" use:enhance>
			<div class="field">
				<label class="field-label" for="title">Title</label>
				<input class="field-input" id="title" name="title" required />
			</div>
			<div class="field">
				<label class="field-label" for="description">Description</label>
				<textarea class="field-textarea" id="description" name="description" rows="6"></textarea>
			</div>
			<div class="field">
				<label class="field-label" for="attachments">Attachments (images, video, PDF)</label>
				<input type="file" id="attachments" name="attachments" multiple />
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create SOP</button>
		</form>
	</div>
</div>
