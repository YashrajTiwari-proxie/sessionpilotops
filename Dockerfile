# SvelteKit + adapter-node - a standalone Node server, run as a plain Docker
# container (Dokploy builds/runs this directly, no platform-specific adapter
# needed).

# This app reads its Supabase/Gemini keys via SvelteKit's *static* env
# imports ($env/static/public and $env/static/private), which Vite inlines
# at build time - so these need to be real values during `npm run build`,
# not just set on the running container. Dokploy's "Build Args" field
# (distinct from its regular runtime "Environment Variables") is where these
# get supplied.
FROM node:22-slim AS build
WORKDIR /app
ARG PUBLIC_SUPABASE_URL
ARG PUBLIC_SUPABASE_ANON_KEY
ARG SUPABASE_SERVICE_ROLE_KEY
ARG GEMINI_API_KEY
ENV PUBLIC_SUPABASE_URL=$PUBLIC_SUPABASE_URL
ENV PUBLIC_SUPABASE_ANON_KEY=$PUBLIC_SUPABASE_ANON_KEY
ENV SUPABASE_SERVICE_ROLE_KEY=$SUPABASE_SERVICE_ROLE_KEY
ENV GEMINI_API_KEY=$GEMINI_API_KEY
# Contract Maker's PDF renderer uses Playwright/Chromium at runtime, not
# build time - skip the browser download here so `npm ci` doesn't fetch a
# browser this stage never runs.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# Contract Maker renders PDFs by loading the exact HTML/CSS design from the
# offline ContractMaker tool into headless Chromium (pixel-accurate output,
# per requirement) - installs the browser plus its OS-level deps here, where
# it will actually run.
RUN npx playwright install --with-deps chromium
COPY --from=build /app/build ./build
EXPOSE 3000
CMD ["node", "build/index.js"]
