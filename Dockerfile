# Keep the Node.js version in sync with mise.toml.
FROM node:26.15.1-alpine AS base
WORKDIR /app
# For the build as well as the server.
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# Installs the pnpm version from the packageManager field.
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_OUTPUT=standalone
RUN pnpm build
# The standalone server lacks its source maps, which the log needs.
RUN cp -R .next/server .next/standalone/.next/

FROM base AS runtime
ENV NODE_ENV=production
# Docker sets HOSTNAME to the container ID, which Next.js would listen on.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV MIGRATE_ON_START=true
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/drizzle ./drizzle
COPY --from=build --chown=node:node /app/scripts/quiet-start.mjs ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --start-interval=2s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "--import", "/app/quiet-start.mjs", "server.js"]
