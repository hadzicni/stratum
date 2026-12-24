#!/bin/sh
# Starts the database and the development server. It takes the options of `next dev`.
set -e

echo "INFO  Starting the database"
docker compose --progress quiet up -d --wait

export MIGRATE_ON_START=true
export NODE_OPTIONS="--import ./scripts/quiet-start.mjs ${NODE_OPTIONS:-}"
exec next dev "$@"
