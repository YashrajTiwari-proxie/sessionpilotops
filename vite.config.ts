import adapter from '@sveltejs/adapter-vercel';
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

			// Actually deployed on Vercel (app.sessionpilot.nl), not the Docker/Dokploy
			// setup the Dockerfile at the repo root describes - that Dockerfile is
			// stale. Node runtime (not edge) because server code uses Node-only APIs
			// (node:crypto in qrCheckin.ts, pdfkit, docx, playwright).
			adapter: adapter({ runtime: 'nodejs22.x' })
		})
	]
});
