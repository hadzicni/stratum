#!/usr/bin/env bash
# Starts an image as on a server and checks that it works, twice: with an empty database,
# and with the one that the first start has left. Needs DATABASE_URL.
set -euo pipefail

image=$1
name=stratum-check
url=http://localhost:3000

trap 'docker rm --force "$name" > /dev/null 2>&1 || true' EXIT

fail() {
  echo "$1" >&2
  docker logs "$name" >&2
  exit 1
}

for start in first second; do
  docker rm --force "$name" > /dev/null 2>&1 || true
  docker run --detach --name "$name" --network host \
    --env DATABASE_URL \
    --env BETTER_AUTH_URL="$url" \
    --env BETTER_AUTH_SECRET=only-for-this-check-and-nowhere-else \
    "$image" > /dev/null

  # As Docker sees it, with the health check of the image.
  for _ in {1..60}; do
    status=$(docker inspect --format '{{.State.Status}} {{.State.Health.Status}}' "$name")
    [[ $status == "running starting" ]] || break
    sleep 1
  done
  [[ $status == "running healthy" ]] || fail "The $start start failed: $status"

  # Nobody has an account yet, so everything leads to where the first one is created.
  page=$(curl --silent --show-error --fail --location "$url/") || page=""
  [[ $page == *"Create the first account"* ]] ||
    fail "The first account cannot be created after the $start start."
  logs=$(docker logs "$name" 2>&1)
  [[ $logs == *"Stratum is ready"* && $logs != *ERROR* ]] ||
    fail "The $start start wrote an error."
  echo "The $start start works: $(grep 'Database is up to date' <<< "$logs")"
done
