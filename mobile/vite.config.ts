import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import path from 'node:path';

// Set by `tauri android dev` / `tauri ios dev` so the webview on a device or
// emulator can reach this machine's dev server instead of localhost.
const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},

			// Tauri's mobile webview has no Node runtime to run server routes, so
			// this ships as a static SPA and talks to the existing server over
			// HTTPS instead (see src/lib/api.ts).
			adapter: adapter({ fallback: 'index.html' }),

			// $shared/* reaches into the main app's src/lib for the modules
			// confirmed portable (nav.ts, tokens.css, types.ts, time.ts,
			// currency.ts, foodSafety.ts) instead of duplicating them here.
			alias: { $shared: path.resolve('../src/lib') }
		})
	],
	resolve: {
		alias: {
			$shared: path.resolve('../src/lib')
		}
	},
	clearScreen: false,
	server: {
		// $shared imports reach outside this project's root.
		fs: { allow: ['..'] },
		port: 1420,
		strictPort: true,
		host: host || false,
		hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
		watch: { ignored: ['**/src-tauri/**'] }
	}
});
