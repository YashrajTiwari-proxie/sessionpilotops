<script lang="ts">
	import 'leaflet/dist/leaflet.css';

	interface MapBranch {
		id: string;
		name: string;
		restaurantId: string;
		restaurantName: string;
		lat: number;
		lng: number;
		isActive: boolean;
		isLocked: boolean;
	}

	let { branches }: { branches: MapBranch[] } = $props();
	let mapEl: HTMLDivElement;

	$effect(() => {
		let map: import('leaflet').Map | undefined;
		const markers: import('leaflet').Marker[] = [];
		let disposed = false;

		(async () => {
			const L = (await import('leaflet')).default;
			if (disposed) return;

			map = L.map(mapEl, { scrollWheelZoom: false });
			L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
				attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
				maxZoom: 18
			}).addTo(map);

			if (branches.length > 0) {
				const bounds = L.latLngBounds(branches.map((b) => [b.lat, b.lng] as [number, number]));
				map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
			} else {
				map.setView([20, 0], 2);
			}

			for (const b of branches) {
				const statusClass = b.isActive ? 'active' : b.isLocked ? 'locked' : '';
				const icon = L.divIcon({
					className: 'branch-marker',
					html: `<span class="marker-dot ${statusClass}">${b.isActive ? '<span class="marker-ping"></span>' : ''}</span>`,
					iconSize: [16, 16],
					iconAnchor: [8, 8]
				});
				const marker = L.marker([b.lat, b.lng], { icon }).addTo(map);
				marker.bindPopup(
					`<strong>${escapeHtml(b.restaurantName)}</strong><br/>${escapeHtml(b.name)}<br/>${
						b.isActive ? '🟢 Active now' : b.isLocked ? '🔒 Suspended' : 'No recent activity'
					}`
				);
				markers.push(marker);
			}
		})();

		return () => {
			disposed = true;
			markers.forEach((m) => m.remove());
			map?.remove();
		};
	});

	function escapeHtml(value: string) {
		return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
	}
</script>

<div bind:this={mapEl} class="map-container"></div>

<style>
	.map-container {
		width: 100%;
		height: 420px;
		border-radius: var(--radius);
		overflow: hidden;
		border: 1px solid var(--border-2);
	}

	:global(.marker-dot) {
		display: block;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		background: var(--muted-2);
		border: 2px solid #fff;
		box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.15);
		position: relative;
	}

	:global(.marker-dot.locked) {
		background: var(--danger);
	}

	:global(.marker-dot.active) {
		background: var(--success);
	}

	:global(.marker-ping) {
		position: absolute;
		top: 50%;
		left: 50%;
		width: 14px;
		height: 14px;
		margin: -7px 0 0 -7px;
		border-radius: 50%;
		background: var(--success);
		opacity: 0.6;
		animation: map-ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
	}

	@keyframes map-ping {
		0% {
			transform: scale(1);
			opacity: 0.6;
		}
		100% {
			transform: scale(3.2);
			opacity: 0;
		}
	}
</style>
