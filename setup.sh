#!/bin/sh
set -eu
umask 077
set -C
secret() { openssl rand -hex 32; }
db=$(secret)
data=$(secret)
runtime=$(secret)
printf 'POSTGRES_PASSWORD=%s\nDATA_KEY=%s\nRUNTIME_TOKEN=%s\nDOZE_OAUTH_KEY=%s\n' "$db" "$data" "$runtime" "$(secret)" > .env
