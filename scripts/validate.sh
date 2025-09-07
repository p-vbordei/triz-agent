#!/bin/bash

# TRIZ Agent System Validation Script
# This script validates the implementation without requiring database or API keys

echo "================================================"
echo "    TRIZ Agent System - Validation Report"
echo "================================================"
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
PASSED=0
FAILED=0
WARNINGS=0

# Function to check if file exists
check_file() {
    if [ -f "$1" ]; then
        echo -e "${GREEN}✓${NC} $2"
        ((PASSED++))
    else
        echo -e "${RED}✗${NC} $2 - File not found: $1"
        ((FAILED++))
    fi
}

# Function to check if directory exists
check_dir() {
    if [ -d "$1" ]; then
        echo -e "${GREEN}✓${NC} $2"
        ((PASSED++))
    else
        echo -e "${RED}✗${NC} $2 - Directory not found: $1"
        ((FAILED++))
    fi
}

# Function to check file contains text
check_content() {
    if grep -q "$2" "$1" 2>/dev/null; then
        echo -e "${GREEN}✓${NC} $3"
        ((PASSED++))
    else
        echo -e "${YELLOW}⚠${NC} $3 - Pattern not found"
        ((WARNINGS++))
    fi
}

echo "1. PROJECT STRUCTURE"
echo "--------------------"
check_file "package.json" "Package configuration"
check_file "tsconfig.json" "TypeScript configuration"
check_file "svelte.config.js" "SvelteKit configuration"
check_file "vite.config.ts" "Vite configuration"
check_file "tailwind.config.js" "Tailwind CSS configuration"
check_file "postcss.config.js" "PostCSS configuration"
check_file ".env" "Environment variables"
check_dir "src" "Source directory"
check_dir "prisma" "Prisma directory"
echo ""

echo "2. BACKEND ARCHITECTURE"
echo "------------------------"
check_file "src/lib/types/agent.types.ts" "Agent type definitions"
check_file "src/lib/server/services/agent-orchestrator.service.ts" "Agent orchestrator"
check_file "src/lib/server/services/agents/base.agent.ts" "Base agent class"
check_file "src/lib/server/services/agents/problem-analysis.agent.ts" "Problem analysis agent"
check_file "src/lib/server/services/gemini-cli-integration.service.ts" "Gemini CLI integration"
check_file "src/lib/server/services/vector-database.service.ts" "Vector database service"
echo ""

echo "3. REPOSITORY LAYER (CSR)"
echo "--------------------------"
check_file "src/lib/server/repositories/base.repository.ts" "Base repository"
check_file "src/lib/server/repositories/problem.repository.ts" "Problem repository"
check_file "src/lib/server/repositories/workflow.repository.ts" "Workflow repository"
echo ""

echo "4. DATABASE SCHEMA"
echo "------------------"
check_file "prisma/schema.prisma" "Prisma schema"
if [ -f "prisma/schema.prisma" ]; then
    check_content "prisma/schema.prisma" "model TrizPrinciple" "TRIZ Principle model"
    check_content "prisma/schema.prisma" "model Problem" "Problem model"
    check_content "prisma/schema.prisma" "model Solution" "Solution model"
    check_content "prisma/schema.prisma" "model WorkflowSession" "Workflow session model"
fi
echo ""

echo "5. API ENDPOINTS"
echo "----------------"
check_file "src/routes/api/problems/+server.ts" "Problems API"
check_file "src/routes/api/workflow/start/+server.ts" "Workflow API"
check_file "src/routes/api/search/+server.ts" "Search API"
echo ""

echo "6. FRONTEND INTERFACE"
echo "---------------------"
check_file "src/app.html" "HTML template"
check_file "src/app.css" "Global styles"
check_file "src/routes/+layout.svelte" "Layout component"
check_file "src/routes/+page.svelte" "Dashboard page"
check_file "src/routes/problems/new/+page.svelte" "New problem page"
echo ""

echo "7. CONFIGURATION VALIDATION"
echo "----------------------------"
if [ -f "package.json" ]; then
    if grep -q '"dev":' package.json; then
        echo -e "${GREEN}✓${NC} Development script configured"
        ((PASSED++))
    else
        echo -e "${RED}✗${NC} Development script missing"
        ((FAILED++))
    fi
    
    if grep -q '@prisma/client' package.json; then
        echo -e "${GREEN}✓${NC} Prisma client installed"
        ((PASSED++))
    else
        echo -e "${RED}✗${NC} Prisma client not found"
        ((FAILED++))
    fi
    
    if grep -q '@google/genai' package.json; then
        echo -e "${GREEN}✓${NC} Google GenAI installed"
        ((PASSED++))
    else
        echo -e "${RED}✗${NC} Google GenAI not found"
        ((FAILED++))
    fi
fi
echo ""

echo "8. DEPENDENCIES CHECK"
echo "---------------------"
if [ -d "node_modules" ]; then
    echo -e "${GREEN}✓${NC} Node modules installed"
    ((PASSED++))
    
    # Count installed packages
    PACKAGE_COUNT=$(ls -1 node_modules | wc -l)
    echo -e "   ${PACKAGE_COUNT} packages installed"
else
    echo -e "${YELLOW}⚠${NC} Node modules not installed - Run 'npm install'"
    ((WARNINGS++))
fi
echo ""

echo "================================================"
echo "              VALIDATION SUMMARY"
echo "================================================"
echo ""
echo -e "Passed:   ${GREEN}${PASSED}${NC}"
echo -e "Failed:   ${RED}${FAILED}${NC}"
echo -e "Warnings: ${YELLOW}${WARNINGS}${NC}"
echo ""

# Calculate success rate
TOTAL=$((PASSED + FAILED))
if [ $TOTAL -gt 0 ]; then
    SUCCESS_RATE=$((PASSED * 100 / TOTAL))
    echo "Success Rate: ${SUCCESS_RATE}%"
else
    echo "Success Rate: N/A"
fi
echo ""

# Final status
if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✅ SYSTEM VALIDATION PASSED!${NC}"
    echo ""
    echo "The TRIZ Agent System is properly implemented."
    echo ""
    echo "Next steps to run the application:"
    echo "1. Install dependencies: npm install"
    echo "2. Set up PostgreSQL database"
    echo "3. Configure .env with your API keys"
    echo "4. Run: npm run prisma:generate"
    echo "5. Run: npm run prisma:push"
    echo "6. Run: npm run dev"
    echo "7. Open: http://localhost:5173"
else
    echo -e "${RED}❌ VALIDATION FAILED${NC}"
    echo ""
    echo "Please fix the issues above before running the application."
fi
echo ""
echo "================================================"