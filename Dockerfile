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
COPY --from=build /app/build ./build
EXPOSE 3000
CMD ["node", "build/index.js"]
