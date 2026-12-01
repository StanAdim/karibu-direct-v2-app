# syntax=docker/dockerfile:1
FROM node:22-alpine AS base

WORKDIR /app

RUN apk add --no-cache libc6-compat python3 make g++

# ---------------------------------------------------------------------------
FROM base AS deps

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

# ---------------------------------------------------------------------------
FROM base AS builder

ARG NUXT_PUBLIC_APP_NAME
ARG NUXT_PUBLIC_API_BASE
ARG NUXT_PUBLIC_APP_BASE
ARG NUXT_APP_NAME

ENV NODE_ENV=production \
    NITRO_PRESET=node-server \
    NUXT_PUBLIC_APP_NAME=$NUXT_PUBLIC_APP_NAME \
    NUXT_PUBLIC_API_BASE=$NUXT_PUBLIC_API_BASE \
    NUXT_PUBLIC_APP_BASE=$NUXT_PUBLIC_APP_BASE \
    NUXT_APP_NAME=$NUXT_APP_NAME

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN yarn build

# ---------------------------------------------------------------------------
FROM node:22-alpine AS production

WORKDIR /app

RUN apk add --no-cache dumb-init wget \
    && addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nuxt

COPY --from=builder --chown=nuxt:nodejs /app/.output ./output

USER nuxt

EXPOSE 3000

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    NITRO_PRESET=node-server

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:3000/ || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "output/server/index.mjs"]
