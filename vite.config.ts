import adapter from '@sveltejs/adapter-auto';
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

			// adapter-auto detects the hosting platform (Vercel, Netlify, Cloudflare, Node, etc.)
			// at deploy time and swaps in the matching adapter automatically - no per-host
			// config needed. "No adapter specified"/"Could not detect..." during a local
			// `npm run build` is expected; the real host's build environment resolves it.
			adapter: adapter()
		})
	]
});
