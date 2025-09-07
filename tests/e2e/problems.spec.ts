import { test, expect } from '@playwright/test';

test.describe('Problems Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/problems');
  });

  test('should display problems page with correct header', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Problems');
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
    
    // Wait for potential API call
    await page.waitForTimeout(500);
    
    // Verify filter is applied (URL or content change)
    const url = page.url();
    expect(url).toContain('status=DRAFT');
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
    
    // Fill in problem form
    await page.fill('input[name="title"]', 'Test Problem: Reduce Manufacturing Waste');
    await page.fill('textarea[name="description"]', 'We need to reduce waste in our manufacturing process while maintaining product quality and production speed.');
    await page.selectOption('select[name="industry"]', 'Manufacturing');
    await page.selectOption('select[name="domain"]', 'Process Optimization');
    
    // Submit form
    await page.click('button[type="submit"]');
    
    // Should redirect to problem detail page or problems list
    await expect(page).toHaveURL(/\/problems\/.+/);
    
    // Verify problem was created
    await expect(page.locator('text=Test Problem: Reduce Manufacturing Waste')).toBeVisible();
  });

  test('should validate required fields', async ({ page }) => {
    await page.goto('/problems/new');
    
    // Try to submit without filling required fields
    await page.click('button[type="submit"]');
    
    // Should show validation errors
    await expect(page.locator('text=Title is required')).toBeVisible();
    await expect(page.locator('text=Description is required')).toBeVisible();
  });
});