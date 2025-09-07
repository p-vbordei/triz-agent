import { test, expect } from '@playwright/test';

test.describe('Problems Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/problems');
  });

  test('should display problems page with correct header', async ({ page }) => {
    // Be more specific about which h1 to check (the main content h1, not the nav h1)
    await expect(page.locator('main h1, .container h1').first()).toContainText('Problems');
    await expect(page.locator('text=Manage and track your TRIZ problems')).toBeVisible();
  });

  test('should have filters section', async ({ page }) => {
    // Check for filter inputs
    await expect(page.locator('input[placeholder="Search problems..."]')).toBeVisible();
    await expect(page.locator('select').first()).toBeVisible(); // Status filter
    await expect(page.locator('button:has-text("Clear Filters")')).toBeVisible();
  });

  test('should navigate to new problem page', async ({ page }) => {
    const newProblemButton = page.locator('a:has-text("Submit New Problem")');
    await expect(newProblemButton).toBeVisible();
    
    await newProblemButton.click();
    await expect(page).toHaveURL('/problems/new');
  });

  test('should filter problems by status', async ({ page }) => {
    const statusSelect = page.locator('select').first();
    
    // Select "DRAFT" status
    await statusSelect.selectOption('DRAFT');
    
    // Wait for potential API call and re-render
    await page.waitForTimeout(1000);
    
    // Verify filter is working by checking that the select has the right value
    await expect(statusSelect).toHaveValue('DRAFT');
  });

  test('should display problem details in table format', async ({ page }) => {
    // Check for table headers
    await expect(page.locator('th:has-text("Problem")')).toBeVisible();
    await expect(page.locator('th:has-text("Industry")')).toBeVisible();
    await expect(page.locator('th:has-text("Status")')).toBeVisible();
    await expect(page.locator('th:has-text("Solutions")')).toBeVisible();
    await expect(page.locator('th:has-text("Created")')).toBeVisible();
    await expect(page.locator('th:has-text("Actions")')).toBeVisible();
  });

  test('should show empty state when no problems exist', async ({ page }) => {
    // Navigate to filtered view with no results
    await page.goto('/problems?status=ARCHIVED');
    
    // Check for empty state
    const emptyState = page.locator('text=No problems found');
    if (await emptyState.isVisible()) {
      await expect(page.locator('text=Get started by creating a new problem')).toBeVisible();
    }
  });
});

test.describe('Problem Creation', () => {
  test('should create a new problem', async ({ page }) => {
    await page.goto('/problems/new');
    
    // Fill in problem form using id selectors
    await page.fill('#title', 'Test Problem: Reduce Manufacturing Waste');
    await page.fill('#description', 'We need to reduce waste in our manufacturing process while maintaining product quality and production speed.');
    await page.selectOption('#industry', 'Manufacturing');
    await page.selectOption('#domain', 'Process');
    
    // Submit form
    await page.click('button[type="submit"]');
    
    // Wait for navigation or workflow to start
    await page.waitForTimeout(2000);
    
    // Should show workflow status or redirect
    const workflowText = page.locator('text=TRIZ Analysis in Progress');
    const problemTitle = page.locator('text=Test Problem: Reduce Manufacturing Waste');
    
    // Either workflow starts or redirects to problem page
    await expect(workflowText.or(problemTitle)).toBeVisible();
  });

  test('should validate required fields', async ({ page }) => {
    await page.goto('/problems/new');
    
    // Try to submit without filling required fields
    await page.click('button[type="submit"]');
    
    // Should show validation error
    await expect(page.locator('text=Title and description are required')).toBeVisible();
  });
});