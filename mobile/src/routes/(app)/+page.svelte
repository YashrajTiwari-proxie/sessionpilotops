<script lang="ts">
	import { goto } from '$app/navigation';

	$effect(() => {
		goto('/my-shifts', { replaceState: true });
	});
</script>
