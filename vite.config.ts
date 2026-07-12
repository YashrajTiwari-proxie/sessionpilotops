import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Deployed as a plain Docker container on the VPS (via Dokploy), not on a
			// platform adapter-auto can detect - adapter-node builds a standalone Node
			// server (build/index.js) that runs anywhere, which is what the Dockerfile
			// at the repo root starts.
			adapter: adapter()
		})
	]
});
