#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-3000}"
MODE="${1:-dev}"
PNPM=(npx --yes pnpm@12.4.2)

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Use Node 22.18+ or 24.11+." >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies…"
  "${PNPM[@]}" install
fi

if [ ! -f .env.local ] && [ ! -f .env ]; then
  echo "Warning: .env.local is missing. Copy .env.example and add your Google OAuth credentials." >&2
fi

if [ "$MODE" = "prod" ]; then
  echo "Building production bundle…"
  "${PNPM[@]}" build
  echo "Starting production server at http://localhost:${PORT}"
  exec "${PNPM[@]}" exec next start --hostname 127.0.0.1 --port "$PORT"
fi

echo "Starting Drive Player at http://localhost:${PORT}"
exec "${PNPM[@]}" exec next dev --hostname 127.0.0.1 --port "$PORT"
