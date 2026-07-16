<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import QrScannerLib from 'qr-scanner';

	let {
		onResult,
		onClose,
		deniedMessage = "Couldn't access the camera - check your browser's camera permission for this site and try again."
	}: {
		onResult: (payload: string) => void;
		onClose: () => void;
		/** Web (browser permission UI) and the native mobile app (OS Settings)
		 * need different wording here - callers on mobile should pass
		 * something pointing at device Settings instead of "browser"/"site". */
		deniedMessage?: string;
	} = $props();

	let videoEl: HTMLVideoElement | null = $state(null);
	let scanner: QrScannerLib | null = null;
	let cameraError = $state('');
	let engineError = $state('');
	let slowHint = $state(false);

	// qr-scanner's default onDecodeError only console.logs anything that
	// isn't a plain "no code in this frame" miss - on a device this silently
	// swallows a genuinely broken scan engine (e.g. the native BarcodeDetector
	// API hanging/timing out, or its WASM fallback worker failing to load
	// under Tauri's asset scheme), and the camera just sits there looking
	// like it's working forever with nothing to tell the user (or us) why.
	// Surface anything that isn't the expected miss instead.
	let consecutiveRealErrors = 0;
	function handleDecodeError(err: unknown) {
		if (err === QrScannerLib.NO_QR_CODE_FOUND) return;
		consecutiveRealErrors++;
		console.error('[qr-scanner] decode error', err);
		if (consecutiveRealErrors >= 5) {
			engineError = "Scanning isn't working on this device right now. Try closing and reopening the scanner, or ask your manager to use the time clock at your branch instead.";
		}
	}

	onMount(async () => {
		if (!videoEl) return;
		try {
			scanner = new QrScannerLib(
				videoEl,
				(result) => {
					scanner?.stop();
					onResult(result.data);
				},
				{
					highlightScanRegion: true,
					highlightCodeOutline: true,
					preferredCamera: 'environment',
					onDecodeError: handleDecodeError
				}
			);
			await scanner.start();
			setTimeout(() => {
				if (scanner && !engineError) slowHint = true;
			}, 8000);
		} catch {
			cameraError = deniedMessage;
		}
	});

	onDestroy(() => {
		scanner?.stop();
		scanner?.destroy();
		scanner = null;
	});
</script>

<div class="qr-scanner-overlay">
	<div class="qr-scanner-head">
		<span class="qr-scanner-title">Scan the check-in code</span>
		<button class="btn btn-ghost icon-btn" type="button" onclick={onClose} aria-label="Close scanner">
			<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
		</button>
	</div>
	{#if cameraError}
		<p class="field-error" style="margin: 16px;">{cameraError}</p>
	{:else}
		<video bind:this={videoEl} class="qr-scanner-video" muted playsinline></video>
		{#if engineError}
			<p class="field-error" style="margin: 16px;">{engineError}</p>
		{:else}
			<p class="qr-scanner-hint">
				{slowHint ? 'Still looking - make sure the code is well-lit, steady, and fills most of the frame.' : "Point your camera at the QR code displayed at your branch."}
			</p>
		{/if}
	{/if}
</div>

<style>
	.qr-scanner-overlay {
		position: fixed;
		inset: 0;
		background: #000;
		z-index: 100;
		display: flex;
		flex-direction: column;
	}

	.qr-scanner-head {
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 16px;
		background: rgba(17, 19, 24, 0.85);
	}

	.qr-scanner-title {
		font-size: 13px;
		font-weight: 600;
		color: #fff;
	}

	.qr-scanner-head .btn-ghost {
		background: rgba(255, 255, 255, 0.12);
		border-color: rgba(255, 255, 255, 0.2);
		color: #fff;
	}

	.qr-scanner-video {
		flex: 1;
		width: 100%;
		object-fit: cover;
		background: #000;
	}

	.qr-scanner-hint {
		flex: 0 0 auto;
		text-align: center;
		font-size: 12px;
		color: rgba(255, 255, 255, 0.75);
		padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
		background: rgba(17, 19, 24, 0.85);
	}
</style>
