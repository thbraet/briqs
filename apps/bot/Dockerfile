FROM node:22-slim AS base

RUN corepack enable && corepack prepare pnpm@10.30.3 --activate

WORKDIR /app

# Copy workspace root files needed for pnpm install
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY turbo.json ./

# Copy package.json files for all workspaces (enables pnpm to resolve workspace graph)
COPY apps/bot/package.json apps/bot/
COPY packages/db/package.json packages/db/
COPY packages/services/package.json packages/services/

# Install all workspace dependencies
RUN pnpm install --frozen-lockfile

# Copy source code for all packages the bot depends on
COPY packages/db/ packages/db/
COPY packages/services/ packages/services/
COPY apps/bot/ apps/bot/

# Copy tsconfig files needed for compilation
COPY tsconfig.base.json ./

# Generate Prisma client (required before building packages that import @briqs/db)
RUN cd packages/db && npx prisma generate

# Build all packages the bot depends on, then the bot itself
RUN pnpm turbo run build --filter=@briqs/bot...

# Production stage — copy only what is needed to run
FROM node:22-slim AS production

RUN corepack enable && corepack prepare pnpm@10.30.3 --activate

WORKDIR /app

# Copy workspace root files
COPY --from=base /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=base /app/turbo.json ./

# Copy built output and source packages
COPY --from=base /app/node_modules/ ./node_modules/
COPY --from=base /app/apps/bot/ ./apps/bot/
COPY --from=base /app/packages/db/ ./packages/db/
COPY --from=base /app/packages/services/ ./packages/services/

WORKDIR /app/apps/bot

ENV NODE_ENV=production

# Main Teams SDK port
EXPOSE 3978
# Health check port (node:http server, separate from Teams SDK)
EXPOSE 3979

CMD ["node", "dist/index.js"]
