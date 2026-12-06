#!/bin/bash
# Starts the Copiloto API for local development. Start the app separately: cd app && npm start
set -e
cd "$(dirname "$0")"

# Settings live in .env (see .env.example).
if [ -f .env ]; then set -a; source .env; set +a; fi
if [ -z "$OPENROUTER_API_KEY" ]; then
  echo "OPENROUTER_API_KEY is not set. Copy .env.example to .env and fill it in."
  exit 1
fi

[ -d venv ] || python3 -m venv venv
source venv/bin/activate
pip install -q -r requirements.txt
exec python3 backend/server.py
