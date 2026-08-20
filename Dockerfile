# --- Stage 1: Install dependencies ---
FROM node:20-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Copy lockfiles
COPY package*.json ./
RUN npm ci

# --- Stage 2: Rebuild the source code ---
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Generate Prisma Client (build phase)
RUN npx prisma generate

# Build Next.js app
RUN npm run build

# --- Stage 3: Runner ---
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV production

# Create a directory for the persistent SQLite data volume
RUN mkdir -p /data

# Copy static assets and compiled builds
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000
ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

# Startup script:
# 1. Create directories on the persistent /data volume for videos and thumbnails
# 2. Symlink the public/uploads directory to the persistent /data volume so that uploads persist
# 3. Apply Prisma database migrations
# 4. Start Next.js server
CMD ["sh", "-c", "mkdir -p /data/videos /data/thumbnails && rm -rf /app/public/uploads && ln -sf /data /app/public/uploads && npx prisma migrate deploy && node_modules/.bin/next start"]
