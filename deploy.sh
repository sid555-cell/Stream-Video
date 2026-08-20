#!/bin/bash

# Exit on first error
set -e

echo "=== Starting StreamWave Deployment ==="

# 1. Pull the latest code
echo "Pulling latest changes from git..."
git pull origin main

# 2. Install production dependencies
echo "Installing npm dependencies..."
npm install --production=false

# 3. Apply database migrations
echo "Applying database migrations..."
npx prisma migrate deploy

# 4. Build Next.js project
echo "Building Next.js application..."
npm run build

# 5. Restart application with PM2
echo "Reloading process in PM2..."
if pm2 describe streamwave > /dev/null 2>&1; then
    pm2 reload streamwave
else
    pm2 start ecosystem.config.js --env production
fi

echo "=== Deployment Completed Successfully! ==="
