#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting MULESCOPE Backend (FastAPI on :8000)..."
cd "$ROOT_DIR/backend"
source .venv/bin/activate
uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACK_PID=$!

echo "Starting MULESCOPE Frontend (Vite on :5173)..."
cd "$ROOT_DIR/frontend"
export PATH="/opt/homebrew/bin:$PATH"
npm run dev &
FRONT_PID=$!

trap "kill $BACK_PID $FRONT_PID 2>/dev/null || true" EXIT
wait
