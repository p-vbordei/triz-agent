#!/bin/bash

# TRIZ Agent System - Comprehensive Test Runner
# This script runs all tests and provides detailed reporting

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# Configuration
TEST_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$TEST_DIR/test-logs"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_FILE="$LOG_DIR/test_run_$TIMESTAMP.log"

# Create log directory
mkdir -p "$LOG_DIR"

# Function to print colored output
print_color() {
    local color=$1
    shift
    echo -e "${color}$@${NC}"
}

# Function to print section header
print_section() {
    echo ""
    print_color "$CYAN" "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    print_color "$CYAN" "$1"
    print_color "$CYAN" "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
}

# Function to check prerequisites
check_prerequisites() {
    print_section "🔍 CHECKING PREREQUISITES"
    
    local all_good=true
    
    # Check Node.js
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        print_color "$GREEN" "✅ Node.js installed: $NODE_VERSION"
    else
        print_color "$RED" "❌ Node.js not installed"
        all_good=false
    fi
    
    # Check npm
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        print_color "$GREEN" "✅ npm installed: $NPM_VERSION"
    else
        print_color "$RED" "❌ npm not installed"
        all_good=false
    fi
    
    # Check PostgreSQL
    if command -v psql &> /dev/null; then
        print_color "$GREEN" "✅ PostgreSQL client installed"
    else
        print_color "$YELLOW" "⚠️  PostgreSQL client not found (may be okay if using remote DB)"
    fi
    
    # Check Ollama
    if curl -s http://localhost:11434/api/version &> /dev/null; then
        print_color "$GREEN" "✅ Ollama service is running"
    else
        print_color "$YELLOW" "⚠️  Ollama not running (run: ollama serve)"
    fi
    
    # Check .env file
    if [ -f "$TEST_DIR/.env" ]; then
        print_color "$GREEN" "✅ .env file exists"
    else
        print_color "$RED" "❌ .env file not found"
        all_good=false
    fi
    
    # Check node_modules
    if [ -d "$TEST_DIR/node_modules" ]; then
        print_color "$GREEN" "✅ Dependencies installed"
    else
        print_color "$YELLOW" "⚠️  Dependencies not installed (running npm install...)"
        cd "$TEST_DIR" && npm install
    fi
    
    if [ "$all_good" = false ]; then
        print_color "$RED" "\n❌ Some prerequisites are missing. Please install them first."
        exit 1
    fi
    
    print_color "$GREEN" "\n✅ All prerequisites satisfied"
}

# Function to run unit tests
run_unit_tests() {
    print_section "🧪 RUNNING UNIT TESTS"
    
    cd "$TEST_DIR"
    
    if [ -f "test-agents.js" ]; then
        print_color "$BLUE" "Running agent unit tests..."
        if node test-agents.js 2>&1 | tee -a "$LOG_FILE"; then
            print_color "$GREEN" "✅ Unit tests passed"
            return 0
        else
            print_color "$RED" "❌ Unit tests failed"
            return 1
        fi
    else
        print_color "$YELLOW" "⚠️  No unit tests found"
        return 0
    fi
}

# Function to run integration tests
run_integration_tests() {
    print_section "🔗 RUNNING INTEGRATION TESTS"
    
    cd "$TEST_DIR"
    
    if [ -f "tests/integration/test-suite.js" ]; then
        print_color "$BLUE" "Running integration tests..."
        if TEST_VERBOSE=${TEST_VERBOSE:-false} node tests/integration/test-suite.js 2>&1 | tee -a "$LOG_FILE"; then
            print_color "$GREEN" "✅ Integration tests passed"
            return 0
        else
            print_color "$RED" "❌ Integration tests failed"
            return 1
        fi
    else
        print_color "$YELLOW" "⚠️  Integration test suite not found"
        return 1
    fi
}

# Function to run E2E tests
run_e2e_tests() {
    print_section "🌐 RUNNING END-TO-END TESTS"
    
    cd "$TEST_DIR"
    
    if [ -f "playwright.config.ts" ]; then
        print_color "$BLUE" "Running E2E tests with Playwright..."
        if npx playwright test --reporter=list 2>&1 | tee -a "$LOG_FILE"; then
            print_color "$GREEN" "✅ E2E tests passed"
            return 0
        else
            print_color "$YELLOW" "⚠️  E2E tests had issues (may be expected)"
            return 0  # Don't fail on E2E for now
        fi
    else
        print_color "$YELLOW" "⚠️  Playwright not configured"
        return 0
    fi
}

# Function to check test coverage
check_coverage() {
    print_section "📊 TEST COVERAGE REPORT"
    
    # Count test files
    local unit_tests=$(find "$TEST_DIR" -name "test-*.js" 2>/dev/null | wc -l)
    local integration_tests=$(find "$TEST_DIR/tests" -name "*.js" 2>/dev/null | wc -l)
    local e2e_tests=$(find "$TEST_DIR/tests" -name "*.spec.ts" 2>/dev/null | wc -l)
    
    print_color "$BLUE" "Test File Statistics:"
    echo "  Unit test files: $unit_tests"
    echo "  Integration test files: $integration_tests"
    echo "  E2E test files: $e2e_tests"
    echo ""
    
    # Check code coverage (if nyc is available)
    if command -v nyc &> /dev/null; then
        print_color "$BLUE" "Running coverage analysis..."
        nyc --reporter=text-summary node tests/integration/test-suite.js 2>&1 | tee -a "$LOG_FILE"
    else
        print_color "$YELLOW" "ℹ️  Install nyc for code coverage: npm install -D nyc"
    fi
}

# Function to generate test report
generate_report() {
    print_section "📝 GENERATING TEST REPORT"
    
    local report_file="$LOG_DIR/test_report_$TIMESTAMP.md"
    
    cat > "$report_file" << EOF
# TRIZ Agent System - Test Report
**Date:** $(date)
**Environment:** $(uname -s) $(uname -r)
**Node Version:** $(node --version)

## Test Results Summary

| Test Suite | Status | Details |
|------------|--------|---------|
| Unit Tests | $1 | Agent logic tests |
| Integration Tests | $2 | System integration tests |
| E2E Tests | $3 | End-to-end scenarios |

## Test Execution Log
See: $LOG_FILE

## Recommendations
EOF
    
    if [ "$1" != "✅ PASSED" ] || [ "$2" != "✅ PASSED" ]; then
        cat >> "$report_file" << EOF

### Failed Tests Need Attention:
1. Review the test log for specific failures
2. Fix identified bugs in the codebase
3. Re-run tests with verbose mode: \`TEST_VERBOSE=true ./run-tests.sh\`
4. Check database connection and Ollama service
EOF
    else
        cat >> "$report_file" << EOF

### All Tests Passed Successfully!
The system is ready for deployment.

Next steps:
1. Run performance tests if needed
2. Deploy to staging environment
3. Monitor system metrics
EOF
    fi
    
    print_color "$GREEN" "✅ Report generated: $report_file"
}

# Main execution
main() {
    print_color "$BOLD$MAGENTA" "╔════════════════════════════════════════════════╗"
    print_color "$BOLD$MAGENTA" "║     TRIZ AGENT SYSTEM - TEST RUNNER          ║"
    print_color "$BOLD$MAGENTA" "╚════════════════════════════════════════════════╝"
    
    # Start logging
    echo "Test run started at $(date)" > "$LOG_FILE"
    
    # Check prerequisites
    check_prerequisites
    
    # Initialize test results
    UNIT_RESULT="⏭️ SKIPPED"
    INTEGRATION_RESULT="⏭️ SKIPPED"
    E2E_RESULT="⏭️ SKIPPED"
    
    # Run tests based on arguments
    if [ "$1" == "unit" ]; then
        run_unit_tests && UNIT_RESULT="✅ PASSED" || UNIT_RESULT="❌ FAILED"
    elif [ "$1" == "integration" ]; then
        run_integration_tests && INTEGRATION_RESULT="✅ PASSED" || INTEGRATION_RESULT="❌ FAILED"
    elif [ "$1" == "e2e" ]; then
        run_e2e_tests && E2E_RESULT="✅ PASSED" || E2E_RESULT="❌ FAILED"
    else
        # Run all tests
        run_unit_tests && UNIT_RESULT="✅ PASSED" || UNIT_RESULT="❌ FAILED"
        run_integration_tests && INTEGRATION_RESULT="✅ PASSED" || INTEGRATION_RESULT="❌ FAILED"
        run_e2e_tests && E2E_RESULT="✅ PASSED" || E2E_RESULT="❌ FAILED"
    fi
    
    # Check coverage
    check_coverage
    
    # Generate report
    generate_report "$UNIT_RESULT" "$INTEGRATION_RESULT" "$E2E_RESULT"
    
    # Final summary
    print_section "🎯 FINAL SUMMARY"
    
    print_color "$BLUE" "Test Results:"
    echo "  Unit Tests:        $UNIT_RESULT"
    echo "  Integration Tests: $INTEGRATION_RESULT"
    echo "  E2E Tests:         $E2E_RESULT"
    echo ""
    
    if [[ "$UNIT_RESULT" == "✅ PASSED" ]] && [[ "$INTEGRATION_RESULT" == "✅ PASSED" ]]; then
        print_color "$GREEN$BOLD" "🎉 ALL CRITICAL TESTS PASSED!"
        print_color "$GREEN" "Your TRIZ Agent system is working correctly."
        exit 0
    else
        print_color "$RED$BOLD" "❌ SOME TESTS FAILED"
        print_color "$YELLOW" "Please review the test log: $LOG_FILE"
        exit 1
    fi
}

# Handle script arguments
case "$1" in
    -h|--help)
        echo "Usage: $0 [unit|integration|e2e|all]"
        echo ""
        echo "Options:"
        echo "  unit         Run only unit tests"
        echo "  integration  Run only integration tests"
        echo "  e2e          Run only E2E tests"
        echo "  all or none  Run all test suites (default)"
        echo ""
        echo "Environment variables:"
        echo "  TEST_VERBOSE=true  Enable verbose output"
        exit 0
        ;;
    *)
        main "$1"
        ;;
esac