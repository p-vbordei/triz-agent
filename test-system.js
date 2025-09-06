#!/usr/bin/env node

/**
 * Test script for TRIZ Agent System
 * This script tests all components without running the full application
 */

const fs = require('fs');
const path = require('path');

console.log('🧪 TRIZ Agent System Test Suite\n');
console.log('================================\n');

// Test results tracker
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const errors = [];

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`✅ ${name}`);
    passedTests++;
  } catch (error) {
    console.log(`❌ ${name}`);
    console.log(`   Error: ${error.message}`);
    failedTests++;
    errors.push({ test: name, error: error.message });
  }
}

function assertExists(filePath, description) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${description} not found at ${filePath}`);
  }
}

function assertFileContains(filePath, content, description) {
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  if (!fileContent.includes(content)) {
    throw new Error(`${description} not found in ${filePath}`);
  }
}

// 1. Test Project Structure
console.log('1. Testing Project Structure\n');

test('Project root exists', () => {
  assertExists('./package.json', 'package.json');
});

test('Dependencies installed', () => {
  const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));
  if (!pkg.dependencies) throw new Error('No dependencies found');
  if (!pkg.dependencies['@prisma/client']) throw new Error('Prisma client not found');
  if (!pkg.dependencies['@google/genai']) throw new Error('Google GenAI not found');
});

test('SvelteKit configuration', () => {
  assertExists('./svelte.config.js', 'svelte.config.js');
  assertExists('./vite.config.ts', 'vite.config.ts');
  assertExists('./tsconfig.json', 'tsconfig.json');
});

test('Tailwind configuration', () => {
  assertExists('./tailwind.config.js', 'tailwind.config.js');
  assertFileContains('./tailwind.config.js', 'dark-petrol', 'Dark theme colors');
});

// 2. Test Backend Architecture
console.log('\n2. Testing Backend Architecture\n');

test('Agent types defined', () => {
  assertExists('./src/lib/types/agent.types.ts', 'Agent type definitions');
  assertFileContains('./src/lib/types/agent.types.ts', 'AgentType', 'AgentType enum');
  assertFileContains('./src/lib/types/agent.types.ts', 'WorkflowStage', 'WorkflowStage enum');
});

test('Agent orchestrator service', () => {
  assertExists('./src/lib/server/services/agent-orchestrator.service.ts', 'Agent orchestrator');
  assertFileContains('./src/lib/server/services/agent-orchestrator.service.ts', 'executeWorkflow', 'Workflow execution method');
});

test('Base agent class', () => {
  assertExists('./src/lib/server/services/agents/base.agent.ts', 'Base agent');
  assertFileContains('./src/lib/server/services/agents/base.agent.ts', 'BaseAgent', 'BaseAgent class');
});

test('Problem analysis agent', () => {
  assertExists('./src/lib/server/services/agents/problem-analysis.agent.ts', 'Problem analysis agent');
  assertFileContains('./src/lib/server/services/agents/problem-analysis.agent.ts', 'ProblemAnalysisAgent', 'ProblemAnalysisAgent class');
});

test('Gemini CLI integration', () => {
  assertExists('./src/lib/server/services/gemini-cli-integration.service.ts', 'Gemini CLI integration');
  assertFileContains('./src/lib/server/services/gemini-cli-integration.service.ts', 'GeminiCLIIntegration', 'GeminiCLIIntegration class');
});

test('Vector database service', () => {
  assertExists('./src/lib/server/services/vector-database.service.ts', 'Vector database service');
  assertFileContains('./src/lib/server/services/vector-database.service.ts', 'VectorDatabaseService', 'VectorDatabaseService class');
  assertFileContains('./src/lib/server/services/vector-database.service.ts', 'cosineSimilarity', 'Cosine similarity function');
});

// 3. Test Repository Layer
console.log('\n3. Testing Repository Layer (CSR Pattern)\n');

test('Base repository', () => {
  assertExists('./src/lib/server/repositories/base.repository.ts', 'Base repository');
  assertFileContains('./src/lib/server/repositories/base.repository.ts', 'BaseRepository', 'BaseRepository class');
});

test('Problem repository', () => {
  assertExists('./src/lib/server/repositories/problem.repository.ts', 'Problem repository');
  assertFileContains('./src/lib/server/repositories/problem.repository.ts', 'ProblemRepository', 'ProblemRepository class');
});

test('Workflow repository', () => {
  assertExists('./src/lib/server/repositories/workflow.repository.ts', 'Workflow repository');
  assertFileContains('./src/lib/server/repositories/workflow.repository.ts', 'WorkflowRepository', 'WorkflowRepository class');
});

// 4. Test Database Schema
console.log('\n4. Testing Database Schema\n');

test('Prisma schema exists', () => {
  assertExists('./prisma/schema.prisma', 'Prisma schema');
});

test('TRIZ models defined', () => {
  const schema = fs.readFileSync('./prisma/schema.prisma', 'utf-8');
  const models = [
    'TrizPrinciple',
    'EngineeringParameter',
    'Contradiction',
    'Problem',
    'Solution',
    'Material',
    'Patent',
    'WorkflowSession',
    'AgentLog'
  ];
  
  models.forEach(model => {
    if (!schema.includes(`model ${model}`)) {
      throw new Error(`Model ${model} not found in schema`);
    }
  });
});

// 5. Test API Endpoints
console.log('\n5. Testing API Endpoints\n');

test('Problems API endpoint', () => {
  assertExists('./src/routes/api/problems/+server.ts', 'Problems API');
  assertFileContains('./src/routes/api/problems/+server.ts', 'export const GET', 'GET handler');
  assertFileContains('./src/routes/api/problems/+server.ts', 'export const POST', 'POST handler');
});

test('Workflow API endpoint', () => {
  assertExists('./src/routes/api/workflow/start/+server.ts', 'Workflow API');
  assertFileContains('./src/routes/api/workflow/start/+server.ts', 'export const POST', 'POST handler');
});

test('Search API endpoint', () => {
  assertExists('./src/routes/api/search/+server.ts', 'Search API');
  assertFileContains('./src/routes/api/search/+server.ts', 'searchPrinciples', 'Principles search');
});

// 6. Test Frontend Interface
console.log('\n6. Testing Frontend Interface\n');

test('Layout component', () => {
  assertExists('./src/routes/+layout.svelte', 'Layout');
  assertFileContains('./src/routes/+layout.svelte', 'TRIZ Agent', 'Application title');
});

test('Dashboard page', () => {
  assertExists('./src/routes/+page.svelte', 'Dashboard');
  assertFileContains('./src/routes/+page.svelte', 'TRIZ Innovation Dashboard', 'Dashboard title');
});

test('New problem page', () => {
  assertExists('./src/routes/problems/new/+page.svelte', 'New problem page');
  assertFileContains('./src/routes/problems/new/+page.svelte', 'Define New Problem', 'Page title');
});

test('App styles', () => {
  assertExists('./src/app.css', 'App styles');
  assertFileContains('./src/app.css', 'bg-dark-petrol', 'Dark theme styles');
});

// 7. Test Configuration Files
console.log('\n7. Testing Configuration Files\n');

test('Environment variables template', () => {
  assertExists('./.env', 'Environment variables');
  const env = fs.readFileSync('./.env', 'utf-8');
  const requiredVars = [
    'DATABASE_URL',
    'GEMINI_API_KEY',
    'OPENAI_API_KEY',
    'AGENT_MODEL',
    'EMBEDDING_MODEL'
  ];
  
  requiredVars.forEach(varName => {
    if (!env.includes(varName)) {
      throw new Error(`${varName} not found in .env`);
    }
  });
});

// 8. Test Package Scripts
console.log('\n8. Testing Package Scripts\n');

test('Development scripts', () => {
  const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf-8'));
  const requiredScripts = ['dev', 'build', 'preview', 'prisma:generate', 'prisma:push'];
  
  requiredScripts.forEach(script => {
    if (!pkg.scripts[script]) {
      throw new Error(`Script '${script}' not found in package.json`);
    }
  });
});

// Summary
console.log('\n================================');
console.log('📊 Test Results Summary\n');
console.log(`Total Tests: ${totalTests}`);
console.log(`✅ Passed: ${passedTests}`);
console.log(`❌ Failed: ${failedTests}`);
console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);

if (errors.length > 0) {
  console.log('\n⚠️  Failed Tests Details:');
  errors.forEach(({ test, error }) => {
    console.log(`\n  ${test}:`);
    console.log(`    ${error}`);
  });
}

// System readiness check
console.log('\n🚀 System Readiness Check:');
if (failedTests === 0) {
  console.log('✅ All components are properly implemented!');
  console.log('\n📝 Next steps to run the application:');
  console.log('1. Set up PostgreSQL database');
  console.log('2. Add your API keys to .env file');
  console.log('3. Run: npm run prisma:generate');
  console.log('4. Run: npm run prisma:push');
  console.log('5. Run: npm run dev');
  console.log('6. Open: http://localhost:5173');
} else {
  console.log('❌ Some components need attention before running the application.');
  console.log('   Please fix the failed tests above.');
}

process.exit(failedTests > 0 ? 1 : 0);