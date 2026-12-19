#!/bin/sh
set -eu
# Run in a clean checkout. Never point the restart tests at the main installation.
export COMPOSE_PROJECT_NAME=doze-acceptance-$$
export COMPOSE_FILE=compose.yaml:compose.sandbox.yaml:compose.test.yaml
export WEB_PORT=3717 MCP_PORT=3718 SANDBOX_DB_PORT=5717 MAIL_PORT=8717 MAILPIT_URL=http://127.0.0.1:8717 WORKER_INTERVAL_MS=1000
export DOZE_URL=http://127.0.0.1:3717 MCP_URL=http://127.0.0.1:3718/mcp
export SMTP_URL=smtp://mail:1025 PUBLIC_URL="$DOZE_URL" SMTP_FROM=doze@example.invalid
export PYTHON_IMAGE="$COMPOSE_PROJECT_NAME-runtime"
if test -e .env; then echo "Use um checkout descartável sem .env"; exit 1; fi
sh setup.sh
trap 'docker compose down -v; rm -f .env' EXIT
docker image inspect node:24-alpine >/dev/null 2>&1 || docker pull node:24-alpine
docker compose up -d --build --wait
docker run --rm --network none -v "$PWD/runtime:/app:ro" "$PYTHON_IMAGE" python -m unittest -v
node tests/account.mjs
TEST_RESTART=1 node tests/smoke.mjs
node tests/browser.mjs
node tests/studio.mjs
node --env-file=.env --input-type=module -e 'process.env.DATABASE_URL="postgres://doze:"+process.env.POSTGRES_PASSWORD+"@127.0.0.1:5717/doze";await import("./integrations/acceptance.mjs");await import("./tests/release.mjs")'
