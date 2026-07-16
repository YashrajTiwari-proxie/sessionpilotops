// navigator.onLine and the online/offline events reflect actual OS-level
// network reachability in both the iOS and Android WebViews Tauri uses here -
// this is a real signal, not just a browser-tab heuristic.
let online = $state(typeof navigator !== 'undefined' ? navigator.onLine : true);

if (typeof window !== 'undefined') {
	window.addEventListener('online', () => {
		online = true;
	});
	window.addEventListener('offline', () => {
		online = false;
	});
}

export const connectivity = {
	get online() {
		return online;
	}
};
