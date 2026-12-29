#!/bin/sh
# Creates .env for local development. Existing values stay; only missing ones are added.
# Values marked __BACKEND_<NAME>__ are read from the backend's own local .env. Nothing is printed.
set -eu
cd "$(dirname "$0")/.."
backend_env="${BACKEND_DIR:-../bureauflow-backend}/.env"

if [ ! -f "$backend_env" ]; then
  echo "No .env found in the backend. Run 'make dev' there first (or set BACKEND_DIR)." >&2
  exit 1
fi

umask 077
touch .env
redis_password="$(openssl rand -hex 24)"
if grep -q '^SESSION_REDIS_PASSWORD=' .env; then
  redis_password="$(sed -n 's/^SESSION_REDIS_PASSWORD=//p' .env)"
fi

grep -E '^[A-Z0-9_]+=' .env.example | while IFS= read -r line; do
  name="${line%%=*}"
  value="${line#*=}"
  if grep -q "^$name=" .env; then
    continue
  fi
  case "$value" in
    __BACKEND_*__)
      key="${value#__BACKEND_}"
      key="${key%__}"
      value="$(sed -n "s/^$key=//p" "$backend_env")"
      if [ -z "$value" ]; then
        echo "$key is missing in the backend's .env. Run 'make setup' there." >&2
        exit 1
      fi
      ;;
    *__REDIS_PASSWORD__*)
      value="$(printf '%s' "$value" | sed "s/__REDIS_PASSWORD__/$redis_password/")"
      ;;
  esac
  echo "$name=$value" >> .env
  echo "added $name to .env"
done
