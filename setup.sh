#!/bin/bash

echo "🚀 TRIZ Agent System Setup"
echo "=========================="
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Function to check command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if PostgreSQL is running
check_postgres() {
    if command_exists psql; then
        psql -U postgres -c '\q' 2>/dev/null
        return $?
    else
        return 1
    fi
}

# Step 1: Check prerequisites
echo "1️⃣ Checking prerequisites..."

if ! command_exists node; then
    echo -e "${RED}✗ Node.js not found${NC}"
    echo "Please install Node.js from https://nodejs.org"
    exit 1
fi
echo -e "${GREEN}✓ Node.js $(node -v)${NC}"

if ! command_exists npm; then
    echo -e "${RED}✗ npm not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm $(npm -v)${NC}"

if ! check_postgres; then
    echo -e "${YELLOW}⚠ PostgreSQL not running${NC}"
    echo "Please start PostgreSQL or install from https://www.postgresql.org"
    echo "On macOS: brew services start postgresql"
    read -p "Continue anyway? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
else
    echo -e "${GREEN}✓ PostgreSQL is running${NC}"
fi

# Step 2: Install dependencies
echo ""
echo "2️⃣ Installing dependencies..."
npm install

# Step 3: Setup environment
echo ""
echo "3️⃣ Setting up environment..."

if [ ! -f .env ]; then
    cp .env.example .env
    echo -e "${YELLOW}⚠ Created .env file from template${NC}"
    echo "Please add your API keys to .env:"
    echo "  - GEMINI_API_KEY"
    echo "  - OPENAI_API_KEY"
else
    echo -e "${GREEN}✓ .env file exists${NC}"
fi

# Step 4: Database setup
echo ""
echo "4️⃣ Setting up database..."

if check_postgres; then
    # Create database if it doesn't exist
    createdb triz_agent 2>/dev/null && echo -e "${GREEN}✓ Created database 'triz_agent'${NC}" || echo -e "${YELLOW}⚠ Database 'triz_agent' already exists${NC}"
    
    # Run Prisma migrations
    echo "Running Prisma setup..."
    npx prisma generate
    npx prisma db push
    
    # Seed database
    echo "Seeding database with TRIZ data..."
    npx tsx prisma/seed.ts
else
    echo -e "${YELLOW}⚠ Skipping database setup (PostgreSQL not available)${NC}"
fi

# Step 5: Setup Ollama for embeddings
echo ""
echo "5️⃣ Setting up Ollama for local embeddings..."

if command_exists ollama; then
    echo -e "${GREEN}✓ Ollama is installed${NC}"
    
    # Check if Ollama is running
    if curl -s http://localhost:11434/api/version > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Ollama service is running${NC}"
    else
        echo -e "${YELLOW}⚠ Starting Ollama service...${NC}"
        ollama serve > /dev/null 2>&1 &
        sleep 3
    fi
    
    # Pull embedding model
    echo "Pulling embedding model..."
    ollama pull nomic-embed-text
else
    echo -e "${YELLOW}⚠ Ollama not installed${NC}"
    echo "To install: curl -fsSL https://ollama.ai/install.sh | sh"
fi

# Step 6: Process materials (if folder exists)
echo ""
echo "6️⃣ Processing TRIZ materials..."

MATERIALS_PATH="/Users/vladbordei/Documents/Development/triz/materials books"
if [ -d "$MATERIALS_PATH" ]; then
    echo "Found materials folder at: $MATERIALS_PATH"
    read -p "Process materials for knowledge base? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        node scripts/ingest-knowledge.js process -d "$MATERIALS_PATH"
    fi
else
    echo -e "${YELLOW}⚠ Materials folder not found${NC}"
    echo "Expected at: $MATERIALS_PATH"
fi

# Step 7: Test the system
echo ""
echo "7️⃣ Running system tests..."
node test-system.js
node test-agents.js

# Step 8: Final check
echo ""
echo "============================================"
echo -e "${GREEN}✅ Setup complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Add your API keys to .env file:"
echo "   - GEMINI_API_KEY"
echo "   - OPENAI_API_KEY"
echo ""
echo "2. Start the development server:"
echo "   npm run dev"
echo ""
echo "3. Access the application:"
echo "   http://localhost:5173"
echo ""
echo "4. Optional: Run materials ingestion:"
echo "   npm run ingest:knowledge"
echo ""
echo "5. Optional: Start Python worker:"
echo "   cd python-worker && uv run uvicorn app.main:app"
echo "============================================"