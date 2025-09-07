#!/bin/bash

# TRIZ Agent System - Comprehensive Test Suite Runner

echo "🧪 TRIZ Agent System - Complete Test Suite"
echo "=========================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if PostgreSQL is running
echo -e "${YELLOW}Checking PostgreSQL...${NC}"
if pg_isready -h localhost -p 5432 > /dev/null 2>&1; then
    echo -e "${GREEN}✓ PostgreSQL is running${NC}"
else
    echo -e "${RED}✗ PostgreSQL is not running. Please start it first.${NC}"
    exit 1
fi

# Check if Ollama is running (for embeddings)
echo -e "${YELLOW}Checking Ollama...${NC}"
if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
    echo -e "${GREEN}✓ Ollama is running${NC}"
else
    echo -e "${YELLOW}⚠ Ollama is not running. Some features may not work.${NC}"
fi

# Reset and seed database
echo -e "${YELLOW}Resetting database...${NC}"
npx prisma db push --force-reset
npx tsx prisma/seed.ts
echo -e "${GREEN}✓ Database seeded${NC}"

# Start Python worker in background
echo -e "${YELLOW}Starting Python worker...${NC}"
cd python-worker
pip3 install -r requirements.txt > /dev/null 2>&1
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8001 &
PYTHON_PID=$!
cd ..
sleep 3
echo -e "${GREEN}✓ Python worker started (PID: $PYTHON_PID)${NC}"

# Build the application
echo -e "${YELLOW}Building application...${NC}"
npm run build
echo -e "${GREEN}✓ Application built${NC}"

# Run Playwright E2E tests
echo -e "${YELLOW}Running E2E tests...${NC}"
npx playwright test

# Capture test results
TEST_RESULT=$?

# Run API integration tests
echo -e "${YELLOW}Running API integration tests...${NC}"
npx playwright test tests/e2e/api.spec.ts

# Stop Python worker
echo -e "${YELLOW}Stopping Python worker...${NC}"
kill $PYTHON_PID 2>/dev/null
echo -e "${GREEN}✓ Python worker stopped${NC}"

# Show test results
echo ""
echo "=========================================="
if [ $TEST_RESULT -eq 0 ]; then
    echo -e "${GREEN}✅ All tests passed!${NC}"
else
    echo -e "${RED}❌ Some tests failed. Check the report.${NC}"
fi
echo "=========================================="

# Open test report
echo -e "${YELLOW}Opening test report...${NC}"
npx playwright show-report

exit $TEST_RESULT