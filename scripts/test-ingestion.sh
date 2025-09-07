#!/bin/bash

echo "🧪 Testing TRIZ Knowledge Ingestion System"
echo "==========================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Step 1: Check Ollama
echo "1. Checking Ollama installation..."
if command -v ollama &> /dev/null; then
    echo -e "${GREEN}✓ Ollama is installed${NC}"
    
    # Check if Ollama is running
    if curl -s http://localhost:11434/api/version > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Ollama service is running${NC}"
    else
        echo -e "${YELLOW}⚠ Ollama service not running. Starting...${NC}"
        ollama serve > /dev/null 2>&1 &
        sleep 3
    fi
    
    # Check for embedding model
    if ollama list | grep -q "nomic-embed-text"; then
        echo -e "${GREEN}✓ Embedding model (nomic-embed-text) is available${NC}"
    else
        echo -e "${YELLOW}⚠ Embedding model not found. Pulling...${NC}"
        ollama pull nomic-embed-text
    fi
else
    echo -e "${RED}✗ Ollama not installed${NC}"
    echo "Please run: ./setup-ollama.sh"
    exit 1
fi

echo ""
echo "2. Installing Node.js dependencies..."
npm install --silent

echo ""
echo "3. Testing document processing..."
echo "Processing sample TRIZ document..."

# Create a simple test
node -e "
const fs = require('fs');
const path = require('path');

// Check if materials folder exists
const materialsPath = path.join(__dirname, 'materials');
if (fs.existsSync(materialsPath)) {
    const files = fs.readdirSync(materialsPath);
    console.log('Found', files.length, 'files in materials folder');
    files.forEach(file => console.log('  -', file));
} else {
    console.log('Materials folder not found');
}
"

echo ""
echo "4. Testing embedding generation..."
curl -s -X POST http://localhost:11434/api/embeddings \
  -H "Content-Type: application/json" \
  -d '{
    "model": "nomic-embed-text",
    "prompt": "TRIZ inventive principles for contradiction resolution"
  }' | head -c 100

if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✓ Embedding generation successful${NC}"
else
    echo -e "${RED}✗ Embedding generation failed${NC}"
fi

echo ""
echo "5. Running knowledge ingestion..."
if [ -f "scripts/ingest-knowledge.js" ]; then
    node scripts/ingest-knowledge.js process -d ./materials -o ./test-embeddings.json
    
    if [ -f "test-embeddings.json" ]; then
        echo -e "${GREEN}✓ Ingestion completed successfully${NC}"
        echo ""
        echo "6. Testing search functionality..."
        node scripts/ingest-knowledge.js search "segmentation principle" -i ./test-embeddings.json
    else
        echo -e "${RED}✗ Ingestion failed${NC}"
    fi
else
    echo -e "${YELLOW}⚠ Ingestion script not found${NC}"
fi

echo ""
echo "==========================================="
echo -e "${GREEN}Testing complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Place your TRIZ documents in the 'materials' folder"
echo "2. Run: npm run ingest:knowledge"
echo "3. Search: npm run ingest:search \"your query\""
echo "4. View stats: npm run ingest:stats"