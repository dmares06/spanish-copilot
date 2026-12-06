#!/bin/bash
# Spanish Copilot — Start Script
# Voice role-play practice for real-life Spanish conversations

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${BLUE}"
echo "  ╔══════════════════════════════════════╗"
echo "  ║       Copiloto Español 🗣️🇪🇸         ║"
echo "  ║  Practice real-life conversations     ║"
echo "  ╚══════════════════════════════════════╝"
echo -e "${NC}"

# Load .env if it exists
if [ -f .env ]; then
  set -a
  source .env
  set +a
fi

# Check for OpenRouter API key
if [ -z "$OPENROUTER_API_KEY" ]; then
  echo -e "${YELLOW}⚠️  OPENROUTER_API_KEY is not set.${NC}"
  echo -e "   The app needs an OpenRouter API key so the other person can answer."
  echo -e "   Get one at ${CYAN}https://openrouter.ai/keys${NC}"
  echo ""
  echo -n "   Enter your OpenRouter API key: "
  read -r key
  if [ -n "$key" ]; then
    echo "OPENROUTER_API_KEY=$key" > .env
    echo -e "${GREEN}   ✓ Saved to .env${NC}"
    export OPENROUTER_API_KEY="$key"
  else
    echo -e "${RED}   ✗ No key provided. The app won't work without it.${NC}"
    exit 1
  fi
fi

# Setup Python venv
if [ ! -d "venv" ]; then
  echo -e "${BLUE}📦 Creating Python virtual environment...${NC}"
  python3 -m venv venv
fi
source venv/bin/activate

# Install deps
echo -e "${BLUE}📦 Installing dependencies...${NC}"
pip install -q -r requirements.txt

echo ""
echo -e "${GREEN}🚀 Starting Copiloto Español...${NC}"
echo -e "   Open: ${CYAN}http://localhost:8080${NC}"
echo -e "   Use Chrome, Edge or Safari for voice."
echo ""

# Start server
exec python3 backend/server.py