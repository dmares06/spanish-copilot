#!/bin/bash
# Spanish Copilot — Start Script
# Opal-style AI mini-app + VibeVoice voice AI for Spanish learning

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
echo "  ║  Spanish Tutor — Tim Ferriss Method   ║"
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
  echo -e "   The app needs an OpenRouter API key to talk to the AI tutor."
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
pip install -q fastapi uvicorn httpx pydantic 2>/dev/null

# Optional VibeVoice setup
if [ -z "$VIBEVOICE_URL" ]; then
  echo ""
  echo -e "${CYAN}🔊 VibeVoice TTS${NC}"
  echo -e "   VibeVoice gives better Spanish voice quality (needs GPU)."
  echo -e "   Skip this to use your browser's built-in Spanish TTS."
  echo ""
  echo -n "   VibeVoice server URL (press Enter to skip): "
  read -r vibevoice_url
  if [ -n "$vibevoice_url" ]; then
    echo "VIBEVOICE_URL=$vibevoice_url" >> .env
    export VIBEVOICE_URL="$vibevoice_url"
    echo -e "${GREEN}   ✓ VibeVoice configured${NC}"
  else
    echo -e "   ${YELLOW}→ Using browser TTS (no GPU needed)${NC}"
  fi
fi

# Optional stock photos (Pexels)
if [ -z "$PEXELS_API_KEY" ]; then
  echo ""
  echo -e "${CYAN}🖼️  Pictures${NC}"
  echo -e "   A free Pexels key shows a photo for new words and mission scenes."
  echo -e "   Get one at ${CYAN}https://www.pexels.com/api/${NC} — skip to use emoji only."
  echo ""
  echo -n "   Pexels API key (press Enter to skip): "
  read -r pexels_key
  if [ -n "$pexels_key" ]; then
    echo "PEXELS_API_KEY=$pexels_key" >> .env
    export PEXELS_API_KEY="$pexels_key"
    echo -e "${GREEN}   ✓ Stock photos enabled${NC}"
  else
    echo -e "   ${YELLOW}→ Using emoji for pictures${NC}"
  fi
fi

echo ""
echo -e "${GREEN}🚀 Starting Copiloto Español...${NC}"
echo -e "   Open: ${CYAN}http://localhost:8080${NC}"
echo -e "   Say:  ${CYAN}¡Hola! ¿Cómo estás?${NC}"
echo ""

# Start server
exec python3 backend/server.py