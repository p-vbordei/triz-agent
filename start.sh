#!/bin/bash

echo "🚀 Starting TRIZ Agent System"
echo "============================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${RED}✗ .env file not found${NC}"
    echo "Please run ./setup.sh first"
    exit 1
fi

# Check for API keys
if ! grep -q "GEMINI_API_KEY=\"[^\"]*[^\"]" .env; then
    echo -e "${YELLOW}⚠ GEMINI_API_KEY not set in .env${NC}"
fi

if ! grep -q "OPENAI_API_KEY=\"[^\"]*[^\"]" .env; then
    echo -e "${YELLOW}⚠ OPENAI_API_KEY not set in .env${NC}"
fi

# Start services
echo "Starting services..."

# 1. Start Ollama (if available)
if command -v ollama >/dev/null 2>&1; then
    if ! curl -s http://localhost:11434/api/version > /dev/null 2>&1; then
        echo "Starting Ollama..."
        ollama serve > /dev/null 2>&1 &
        OLLAMA_PID=$!
        sleep 2
        echo -e "${GREEN}✓ Ollama started (PID: $OLLAMA_PID)${NC}"
    else
        echo -e "${GREEN}✓ Ollama already running${NC}"
    fi
fi

# 2. Start Python worker (if available)
if [ -d "python-worker" ] && [ -f "python-worker/app/main.py" ]; then
    echo "Starting Python worker..."
    cd python-worker
    if command -v uv >/dev/null 2>&1; then
        uv run uvicorn app.main:app --host 0.0.0.0 --port 8001 > ../python-worker.log 2>&1 &
        PYTHON_PID=$!
        cd ..
        sleep 2
        echo -e "${GREEN}✓ Python worker started (PID: $PYTHON_PID)${NC}"
    else
        cd ..
        echo -e "${YELLOW}⚠ uv not installed, skipping Python worker${NC}"
    fi
fi

# 3. Start SvelteKit application
echo ""
echo "Starting TRIZ Agent application..."
echo "=================================="
echo ""
echo -e "${GREEN}Application will be available at: http://localhost:5173${NC}"
echo ""
echo "Press Ctrl+C to stop all services"
echo ""

# Trap to cleanup on exit
cleanup() {
    echo ""
    echo "Shutting down services..."
    
    if [ ! -z "$OLLAMA_PID" ]; then
        kill $OLLAMA_PID 2>/dev/null
    fi
    
    if [ ! -z "$PYTHON_PID" ]; then
        kill $PYTHON_PID 2>/dev/null
    fi
    
    # Kill any npm dev process
    pkill -f "npm run dev" 2>/dev/null
    
    echo "Goodbye!"
    exit 0
}

trap cleanup INT TERM

# Start the main application
npm run dev

# Keep script running
wait