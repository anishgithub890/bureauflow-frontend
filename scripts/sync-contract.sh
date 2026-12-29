#!/bin/sh
# Copies the API contract from the backend repository and records where it came from.
set -eu
cd "$(dirname "$0")/.."
backend="${BACKEND_DIR:-../bureauflow-backend}"

if [ -n "$(git -C "$backend" status --porcelain -- api/openapi.yaml)" ]; then
  echo "The backend's api/openapi.yaml has uncommitted changes. Commit them there first." >&2
  exit 1
fi
cp "$backend/api/openapi.yaml" api/openapi.yaml
git -C "$backend" describe --tags --always --abbrev=40 > api/SOURCE_VERSION
echo "copied contract $(cat api/SOURCE_VERSION); now run: pnpm generate"
