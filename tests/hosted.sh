#!/bin/sh
set -eu
# Never read an existing deployment's secrets or attach to a production database.
if test -e .env; then echo "Use um checkout descartável sem .env"; exit 1; fi
export COMPOSE_PROJECT_NAME=doze-hosted-$$
export COMPOSE_FILE=compose.cloud.yaml:tests/compose.hosted.yaml
export WEB_PORT=3817 MCP_PORT=3818 WORKER_INTERVAL_MS=750
export PUBLIC_URL=http://app:3000 DOZE_ISSUER=http://localhost:3818
export DOZE_ALLOWED_HOSTS=localhost,127.0.0.1 DOZE_REDIRECT_URIS=https://example.org/callback
sh setup.sh
set -a
. ./.env
set +a
export DATABASE_URL="postgres://doze:$POSTGRES_PASSWORD@db/doze"
export DATABASE_URL_UNPOOLED="$DATABASE_URL"
trap 'docker compose down -v; rm -f .env' EXIT
docker compose up -d --build --wait
node tests/hosted.mjs
