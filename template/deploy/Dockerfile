# One file builds every service: docker build --target api|web|docs
ARG NODE_IMAGE=node:24-slim
FROM ${NODE_IMAGE} AS base
# In China you can pass a mirror, e.g. https://registry.npmmirror.com
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV COREPACK_NPM_REGISTRY=${NPM_REGISTRY} NPM_CONFIG_REGISTRY=${NPM_REGISTRY} CI=1 TURBO_TELEMETRY_DISABLED=1 NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@10.33.4 --registry=${NPM_REGISTRY}
WORKDIR /app

FROM base AS source
COPY . .
RUN pnpm install --frozen-lockfile && pnpm gen

FROM source AS console-build
RUN pnpm --filter @app/console build

# Production dependencies of the backend only. Keep the workspace layout: Node won't run TypeScript inside node_modules, so pnpm deploy doesn't work here
FROM base AS api-build
COPY . .
RUN pnpm install --prod --frozen-lockfile --filter "@app/api..." && node scripts/gen.mjs
# An optional dependency of better-auth pulls in all of Next. The backend doesn't use it; removing it saves about 300 MB
RUN rm -rf node_modules/.pnpm/next@* node_modules/.pnpm/@next+*

FROM ${NODE_IMAGE} AS api
ENV NODE_ENV=production DATA_DIR=/data
WORKDIR /app/apps/api
COPY --from=api-build /app/package.json /app/package.json
COPY --from=api-build /app/node_modules /app/node_modules
COPY --from=api-build /app/packages /app/packages
COPY --from=api-build /app/apps/api ./
COPY --from=console-build /app/apps/console/dist /app/apps/console/dist
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3001
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:3001/readyz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "src/main.ts"]

# #if web
FROM source AS web-build
ARG WEB_URL=http://localhost:3000
# Internal addresses written into the build output; they match the service names in compose
ENV API_ORIGIN=http://api:3001 WEB_URL=${WEB_URL}
RUN pnpm --filter @app/web build

FROM ${NODE_IMAGE} AS web
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 API_ORIGIN=http://api:3001
WORKDIR /app
COPY --from=web-build --chown=node:node /app/apps/web/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
# #endif

# #if docs-site
FROM source AS docs-build
ARG DOCS_URL=http://localhost:3002
ENV DOCS_URL=${DOCS_URL}
RUN pnpm --filter @app/docs build

FROM ${NODE_IMAGE} AS docs
ENV NODE_ENV=production PORT=3002 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=docs-build --chown=node:node /app/apps/docs/.next/standalone ./
USER node
EXPOSE 3002
CMD ["node", "apps/docs/server.js"]
# #endif
