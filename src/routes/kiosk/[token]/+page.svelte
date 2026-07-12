<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatTime } from '$lib/time';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let pin = $state('');
	let submitting = $state(false);
	let showResult = $state(false);
	let resetTimer: ReturnType<typeof setTimeout> | null = null;

	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(t);
	});

	$effect(() => {
		const ping = () => fetch(`/kiosk/${data.kioskToken}/heartbeat`, { method: 'POST' }).catch(() => {});
		ping();
		const t = setInterval(ping, 20000);
		return () => clearInterval(t);
	});

	let qrDataUrl = $state<string | null>(null);
	$effect(() => {
		if (data.checkinMethod !== 'qr') return;

		let cancelled = false;
		async function refresh() {
			try {
				const res = await fetch(`/kiosk/${data.kioskToken}/qr-data`);
				if (!res.ok || cancelled) return;
				const body = await res.json();
				if (!cancelled) qrDataUrl = body.dataUrl;
			} catch {
				// transient network hiccup - the next 5s tick will retry
			}
		}
		refresh();
		const t = setInterval(refresh, 5000);
		return () => {
			cancelled = true;
			clearInterval(t);
		};
	});

	$effect(() => {
		if (form && 'punched' in (form ?? {})) {
			showResult = true;
			if (resetTimer) clearTimeout(resetTimer);
			resetTimer = setTimeout(() => (showResult = false), 6000);
		}
	});

	function press(digit: string) {
		if (pin.length < 8) pin += digit;
	}

	function backspace() {
		pin = pin.slice(0, -1);
	}

	function formatDuration(minutes: number) {
		const h = Math.floor(minutes / 60);
		const m = minutes % 60;
		return h > 0 ? `${h}h ${m}m` : `${m}m`;
	}
</script>

<svelte:head>
	<title>Time Clock · {data.branchName} - SessionPilot OPS</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="kiosk">
	<div class="kiosk-card">
		<div class="kiosk-head">
			<span class="brand-mark">
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
					<circle cx="12" cy="12" r="10" />
					<path d="M12 6v6l4 2" />
				</svg>
			</span>
			<div>
				<p class="kiosk-branch">{data.branchName}</p>
				<p class="kiosk-restaurant">{data.restaurantName} · Time clock</p>
			</div>
			<p class="kiosk-clock">{formatTime(now, data.timeFormat)}</p>
		</div>

		{#if showResult && form && 'punched' in form}
			<div class="result {form.punched === 'in' ? 'result-in' : 'result-out'}">
				<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					{#if form.punched === 'in'}
						<path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
					{:else}
						<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" />
					{/if}
				</svg>
				<p class="result-name">{form.name}</p>
				{#if form.punched === 'in'}
					<p class="result-detail">
						Clocked in at {formatTime(form.time ?? Date.now(), data.timeFormat)}
						{#if form.late}· marked late{/if}
					</p>
					<p class="result-msg">Have a great shift!</p>
				{:else}
					<p class="result-detail">
						Clocked out at {formatTime(form.time ?? Date.now(), data.timeFormat)}
						· worked {formatDuration(form.workedMinutes ?? 0)}
					</p>
					<p class="result-msg">See you next time!</p>
				{/if}
				<button class="btn btn-ghost" onclick={() => (showResult = false)}>Done</button>
			</div>
		{:else if data.checkinMethod === 'qr'}
			<p class="kiosk-hint">Scan with your phone's camera to clock in or out</p>
			<div class="qr-wrap">
				{#if qrDataUrl}
					<img src={qrDataUrl} alt="Scan to clock in or out" class="qr-image" />
				{:else}
					<div class="qr-image qr-loading"></div>
				{/if}
			</div>
			<p class="qr-refresh-hint">Refreshes automatically - always scan the current code</p>
		{:else}
			<p class="kiosk-hint">Enter your personal code to clock in or out</p>

			{#if form?.error && !showResult}
				<p class="field-error kiosk-error">{form.error}</p>
			{/if}

			<div class="pin-dots" aria-label="Entered code">
				{#each Array(Math.max(4, pin.length)) as _, i}
					<span class="dot" class:filled={i < pin.length}></span>
				{/each}
			</div>

			<form
				method="POST"
				action="?/punch"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
						pin = '';
					};
				}}
			>
				<input type="hidden" name="pin" value={pin} />
				<div class="pad">
					{#each ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as digit}
						<button type="button" class="pad-key" onclick={() => press(digit)}>{digit}</button>
					{/each}
					<button type="button" class="pad-key pad-aux" onclick={() => (pin = '')} aria-label="Clear">C</button>
					<button type="button" class="pad-key" onclick={() => press('0')}>0</button>
					<button type="button" class="pad-key pad-aux" onclick={backspace} aria-label="Backspace">⌫</button>
				</div>
				<button class="btn btn-primary punch-btn" type="submit" disabled={pin.length < 4 || submitting}>
					{submitting ? 'Checking…' : 'Clock in / out'}
				</button>
			</form>
		{/if}

		<p class="kiosk-foot">
			<img src="/branding/icon-dark.svg" alt="" class="kiosk-foot-icon" />
			Powered by SessionPilot OPS
		</p>
	</div>
</div>

<style>
	.kiosk {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background:
			radial-gradient(800px 400px at 80% -10%, var(--primary-soft), transparent),
			var(--bg);
	}

	.kiosk-card {
		width: min(420px, 100%);
		background: var(--surface);
		border: 1px solid var(--border-2);
		border-radius: var(--radius);
		box-shadow: var(--shadow-md);
		padding: 22px 22px 16px;
		display: flex;
		flex-direction: column;
		animation: slideUp var(--dur) var(--ease);
	}

	.kiosk-head {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--border-2);
		margin-bottom: 16px;
	}

	.kiosk-branch {
		font-size: 15px;
		font-weight: 700;
		letter-spacing: -0.01em;
	}

	.kiosk-restaurant {
		font-size: 11.5px;
		color: var(--muted);
	}

	.kiosk-clock {
		margin-left: auto;
		font-size: 18px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--primary-dark);
	}

	.kiosk-hint {
		text-align: center;
		font-size: 13px;
		color: var(--muted);
		margin-bottom: 12px;
	}

	.kiosk-error {
		margin-bottom: 12px;
		text-align: center;
	}

	.qr-wrap {
		display: flex;
		justify-content: center;
		margin-bottom: 12px;
	}

	.qr-image {
		width: 220px;
		height: 220px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--border-2);
	}

	.qr-loading {
		background: var(--surface-2);
		animation: fadeIn var(--dur) var(--ease);
	}

	.qr-refresh-hint {
		text-align: center;
		font-size: 11px;
		color: var(--muted-2);
		margin-bottom: 16px;
	}

	.pin-dots {
		display: flex;
		justify-content: center;
		gap: 10px;
		margin-bottom: 18px;
		min-height: 14px;
	}

	.dot {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--border);
		transition: background var(--dur) var(--ease), transform var(--dur) var(--ease);
	}

	.dot.filled {
		background: var(--primary-dark);
		transform: scale(1.1);
	}

	.pad {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 10px;
		margin-bottom: 14px;
	}

	.pad-key {
		height: 58px;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		font-size: 20px;
		font-weight: 600;
		cursor: pointer;
		transition: background var(--dur) var(--ease), transform 80ms var(--ease);
		touch-action: manipulation;
	}

	.pad-key:hover {
		background: var(--primary-soft);
	}

	.pad-key:active {
		transform: scale(0.95);
		background: var(--primary-soft);
	}

	.pad-aux {
		font-size: 16px;
		color: var(--muted);
	}

	.punch-btn {
		width: 100%;
		height: 44px;
		font-size: 14px;
	}

	.result {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		text-align: center;
		padding: 26px 8px;
		animation: slideUp var(--dur) var(--ease);
	}

	.result-in svg {
		color: var(--success);
	}

	.result-out svg {
		color: var(--primary-dark);
	}

	.result-name {
		font-size: 18px;
		font-weight: 700;
		letter-spacing: -0.01em;
	}

	.result-detail {
		font-size: 13px;
		color: var(--text-2);
	}

	.result-msg {
		font-size: 12px;
		color: var(--muted);
		margin-bottom: 10px;
	}

	.kiosk-foot {
		margin-top: 16px;
		padding-top: 12px;
		border-top: 1px solid var(--border-2);
		text-align: center;
		font-size: 10.5px;
		color: var(--muted-2);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
	}

	.kiosk-foot-icon {
		width: 11px;
		height: 11px;
		opacity: 0.6;
	}
</style>
