import { test, expect } from '@playwright/test';

test.describe('Workflow Execution', () => {
  let problemId: string;

  test.beforeAll(async ({ request }) => {
    // Create a test problem via API
    const response = await request.post('/api/problems', {
      data: {
        title: 'E2E Test Problem',
        description: 'Problem created for E2E workflow testing',
        industry: 'Software',
        domain: 'Testing'
      }
    });
    
    const data = await response.json();
    problemId = data.data?.id;
  });

  test('should start a workflow for a problem', async ({ page, request }) => {
    // Start workflow via API
    const response = await request.post('/api/workflows', {
      data: { problemId }
    });
    
    const data = await response.json();
    expect(data.success).toBeTruthy();
    
    const sessionId = data.data?.sessionId;
    expect(sessionId).toBeTruthy();
    
    // Navigate to workflows page
    await page.goto('/workflows');
    
    // Check if workflow appears in active workflows
    await expect(page.locator('h2:has-text("Active Workflows")')).toBeVisible();
    await expect(page.locator(`text=E2E Test Problem`)).toBeVisible();
  });

  test('should display workflow progress', async ({ page }) => {
    await page.goto('/workflows');
    
    // Check for progress indicators
    await expect(page.locator('.bg-blue-600')).toBeVisible(); // Progress bar
    await expect(page.locator('text=/Stage:/')).toBeVisible();
  });

  test('should pause and resume workflow', async ({ page }) => {
    await page.goto('/workflows');
    
    // Find pause button for active workflow
    const pauseButton = page.locator('button:has-text("Pause")').first();
    if (await pauseButton.isVisible()) {
      await pauseButton.click();
      
      // Wait for status update
      await page.waitForTimeout(1000);
      
      // Should show resume button
      await expect(page.locator('button:has-text("Resume")')).toBeVisible();
      
      // Resume workflow
      await page.locator('button:has-text("Resume")').first().click();
      await page.waitForTimeout(1000);
      
      // Should show pause button again
      await expect(page.locator('button:has-text("Pause")')).toBeVisible();
    }
  });

  test('should display workflow details', async ({ page, request }) => {
    // Get workflow session
    const response = await request.get(`/api/workflows?problemId=${problemId}`);
    const data = await response.json();
    
    if (data.data && data.data.length > 0) {
      const sessionId = data.data[0].id;
      
      // Navigate to workflow detail page
      await page.goto(`/workflows/${sessionId}`);
      
      // Check for workflow information
      await expect(page.locator('text=Workflow Details')).toBeVisible();
      await expect(page.locator('text=Current Stage')).toBeVisible();
      await expect(page.locator('text=Agent Logs')).toBeVisible();
    }
  });
});

test.describe('WebSocket Real-time Updates', () => {
  test('should connect to WebSocket server', async ({ page }) => {
    await page.goto('/');
    
    // Check WebSocket connection in console
    const consoleMessages: string[] = [];
    page.on('console', msg => {
      if (msg.text().includes('WebSocket')) {
        consoleMessages.push(msg.text());
      }
    });
    
    await page.waitForTimeout(2000);
    
    // Should have WebSocket connection message
    const hasConnection = consoleMessages.some(msg => 
      msg.includes('connected') || msg.includes('WebSocket')
    );
    expect(hasConnection).toBeTruthy();
  });

  test('should receive real-time workflow updates', async ({ page, request }) => {
    // Create and start a workflow
    const problemResponse = await request.post('/api/problems', {
      data: {
        title: 'WebSocket Test Problem',
        description: 'Testing real-time updates',
        industry: 'Testing'
      }
    });
    
    const problemData = await problemResponse.json();
    const problemId = problemData.data?.id;
    
    // Navigate to workflows page
    await page.goto('/workflows');
    
    // Start workflow
    const workflowResponse = await request.post('/api/workflows', {
      data: { problemId }
    });
    
    const workflowData = await workflowResponse.json();
    expect(workflowData.success).toBeTruthy();
    
    // Wait for real-time update
    await page.waitForTimeout(3000);
    
    // Should see the new workflow appear
    await expect(page.locator('text=WebSocket Test Problem')).toBeVisible();
  });
});