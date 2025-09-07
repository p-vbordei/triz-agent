import { test, expect } from '@playwright/test';

// Test configuration
const API_BASE_URL = 'http://localhost:5173';

test.describe('TRIZ Agent System - Problem Solving Scenarios', () => {
  
  // Helper function to create a problem via API
  async function createProblem(page: any, problemData: any) {
    const response = await page.request.post(`${API_BASE_URL}/api/problems`, {
      data: problemData
    });
    const result = await response.json();
    expect(response.ok()).toBeTruthy();
    expect(result.success).toBeTruthy();
    return result.data;
  }

  // Helper function to query chat API
  async function queryChatAPI(page: any, message: string) {
    const response = await page.request.post(`${API_BASE_URL}/api/chat`, {
      data: {
        message,
        streaming: false
      }
    });
    const result = await response.json();
    expect(response.ok()).toBeTruthy();
    return result;
  }

  // Helper function to search principles
  async function searchPrinciples(page: any, query: string) {
    const response = await page.request.post(`${API_BASE_URL}/api/search`, {
      data: {
        query,
        type: 'principles'
      }
    });
    const result = await response.json();
    expect(response.ok()).toBeTruthy();
    expect(result.success).toBeTruthy();
    return result.data;
  }

  test('Scenario 1: Manufacturing - Weight Reduction', async ({ page }) => {
    console.log('🏭 Testing Manufacturing Weight Reduction Problem...');
    
    // Create the problem
    const problem = await createProblem(page, {
      title: 'Automotive Component Weight Reduction',
      description: 'Reduce automotive component weight by 40% while maintaining structural integrity',
      industry: 'Manufacturing',
      domain: 'Automotive'
    });
    
    console.log(`✅ Problem created: ${problem.id}`);
    
    // Query the chat API for solutions
    const chatResponse = await queryChatAPI(page, 
      'I need to reduce automotive component weight by 40% while maintaining structural integrity. What TRIZ principles can help?'
    );
    
    console.log(`📊 Chat API returned ${chatResponse.data?.length || 0} responses`);
    
    // Search for specific principles
    const segmentationResults = await searchPrinciples(page, 'segmentation weight reduction');
    const compositeResults = await searchPrinciples(page, 'composite materials');
    
    console.log(`🔍 Found ${segmentationResults.length} results for segmentation`);
    console.log(`🔍 Found ${compositeResults.length} results for composite materials`);
    
    // Verify expected principles are suggested
    expect(segmentationResults.length).toBeGreaterThan(0);
    expect(compositeResults.length).toBeGreaterThan(0);
  });

  test('Scenario 2: Software - Performance vs Features', async ({ page }) => {
    console.log('💻 Testing Software Performance vs Features Problem...');
    
    const problem = await createProblem(page, {
      title: 'Mobile App Performance Optimization',
      description: 'Mobile app needs more features but must maintain fast load times',
      industry: 'Software',
      domain: 'Mobile Development'
    });
    
    console.log(`✅ Problem created: ${problem.id}`);
    
    const chatResponse = await queryChatAPI(page,
      'How can I add more features to a mobile app while keeping load times fast using TRIZ?'
    );
    
    console.log(`📊 Chat API processed software problem`);
    
    const modularResults = await searchPrinciples(page, 'modular segmentation');
    const lazyLoadResults = await searchPrinciples(page, 'preliminary action preloading');
    
    expect(modularResults.length).toBeGreaterThan(0);
    console.log(`✅ Modular/segmentation principle found`);
  });

  test('Scenario 3: Energy - Solar Panel Efficiency', async ({ page }) => {
    console.log('☀️ Testing Solar Panel Efficiency Problem...');
    
    const problem = await createProblem(page, {
      title: 'Solar Panel Space Optimization',
      description: 'Increase solar panel efficiency in limited roof space',
      industry: 'Energy',
      domain: 'Solar Power'
    });
    
    console.log(`✅ Problem created: ${problem.id}`);
    
    const chatResponse = await queryChatAPI(page,
      'How can TRIZ help increase solar panel efficiency in limited roof space?'
    );
    
    const dimensionResults = await searchPrinciples(page, 'another dimension');
    const periodicResults = await searchPrinciples(page, 'periodic action');
    
    console.log(`🔍 3D arrangement principles: ${dimensionResults.length}`);
    console.log(`🔍 Periodic action principles: ${periodicResults.length}`);
    
    expect(chatResponse.data).toBeDefined();
  });

  test('Scenario 4: Medical - Drug Delivery', async ({ page }) => {
    console.log('💊 Testing Medical Drug Delivery Problem...');
    
    const problem = await createProblem(page, {
      title: 'Non-Invasive Drug Delivery',
      description: 'Deliver medication precisely without invasive procedures',
      industry: 'Healthcare',
      domain: 'Medical Devices'
    });
    
    console.log(`✅ Problem created: ${problem.id}`);
    
    const chatResponse = await queryChatAPI(page,
      'What TRIZ principles can help with precise drug delivery without invasive procedures?'
    );
    
    const intermediaryResults = await searchPrinciples(page, 'intermediary carrier');
    const parameterResults = await searchPrinciples(page, 'parameter changes phase');
    
    console.log(`🔍 Intermediary principle results: ${intermediaryResults.length}`);
    console.log(`🔍 Parameter changes results: ${parameterResults.length}`);
    
    expect(chatResponse.success || chatResponse.data).toBeTruthy();
  });

  test('Scenario 5: Electronics - Heat Dissipation', async ({ page }) => {
    console.log('🔥 Testing Electronics Heat Dissipation Problem...');
    
    const problem = await createProblem(page, {
      title: 'Chip Heat Management',
      description: 'Dissipate heat from high-performance chips in compact devices',
      industry: 'Electronics',
      domain: 'Thermal Management'
    });
    
    console.log(`✅ Problem created: ${problem.id}`);
    
    const chatResponse = await queryChatAPI(page,
      'How can TRIZ principles help dissipate heat from chips in compact devices?'
    );
    
    const localQualityResults = await searchPrinciples(page, 'local quality cooling');
    const porousResults = await searchPrinciples(page, 'porous materials heat');
    
    console.log(`🔍 Local quality results: ${localQualityResults.length}`);
    console.log(`🔍 Porous materials results: ${porousResults.length}`);
    
    // Verify we get responses
    expect(chatResponse).toBeDefined();
    expect(localQualityResults.length + porousResults.length).toBeGreaterThan(0);
  });

  test('Integration Test: Full Workflow', async ({ page }) => {
    console.log('🔄 Testing Complete TRIZ Workflow...');
    
    // Navigate to chat interface
    await page.goto(`${API_BASE_URL}/chat`);
    await expect(page).toHaveTitle(/TRIZ/i);
    
    // Test chat interface
    const chatInput = page.locator('textarea[placeholder*="problem"]');
    await chatInput.fill('I need to make a battery last longer but also charge faster');
    
    const sendButton = page.locator('button:has-text("Send")');
    await sendButton.click();
    
    // Wait for response
    await page.waitForTimeout(2000);
    
    // Check for response elements
    const messages = page.locator('.message-container');
    const messageCount = await messages.count();
    
    console.log(`💬 Chat interface returned ${messageCount} messages`);
    
    // Navigate to search
    await page.goto(`${API_BASE_URL}/search`);
    
    const searchInput = page.locator('input[type="text"]');
    await searchInput.fill('contradiction');
    
    const searchButton = page.locator('button:has-text("Search")');
    if (await searchButton.isVisible()) {
      await searchButton.click();
      await page.waitForTimeout(1000);
    }
    
    console.log('✅ Full workflow test completed');
  });

  test('Performance Test: API Response Times', async ({ page }) => {
    console.log('⚡ Testing API Performance...');
    
    const startTime = Date.now();
    
    // Test search API performance
    const searchResponse = await page.request.post(`${API_BASE_URL}/api/search`, {
      data: {
        query: 'innovation',
        type: 'principles'
      }
    });
    
    const searchTime = Date.now() - startTime;
    console.log(`🔍 Search API response time: ${searchTime}ms`);
    expect(searchTime).toBeLessThan(1000); // Should respond within 1 second
    
    // Test chat API performance
    const chatStart = Date.now();
    const chatResponse = await page.request.post(`${API_BASE_URL}/api/chat`, {
      data: {
        message: 'What is TRIZ?',
        streaming: false
      }
    });
    
    const chatTime = Date.now() - chatStart;
    console.log(`💬 Chat API response time: ${chatTime}ms`);
    expect(chatTime).toBeLessThan(3000); // Should respond within 3 seconds
    
    console.log('✅ Performance tests passed');
  });
});

// Summary test
test.describe('System Health Check', () => {
  test('All APIs are operational', async ({ page }) => {
    console.log('🏥 Running system health check...');
    
    const endpoints = [
      '/api/problems',
      '/api/search',
      '/api/chat',
      '/api/principles'
    ];
    
    for (const endpoint of endpoints) {
      const response = await page.request.get(`${API_BASE_URL}${endpoint}`);
      console.log(`${endpoint}: ${response.status()}`);
      expect([200, 201, 400, 405]).toContain(response.status()); // API should respond
    }
    
    console.log('✅ All APIs are responding');
  });
});