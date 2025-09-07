import { test, expect } from '@playwright/test';

test.describe('Dashboard Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display dashboard with correct title', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('TRIZ Innovation Dashboard');
    await expect(page).toHaveTitle(/TRIZ Agent/);
  });

  test('should show stats cards', async ({ page }) => {
    // Check for stats cards
    await expect(page.locator('.card-dark')).toHaveCount(6); // Stats + Quick Actions + Recent + Workflow
    
    // Check specific stat cards
    await expect(page.locator('text=Active Problems')).toBeVisible();
    await expect(page.locator('text=Generated Solutions')).toBeVisible();
    await expect(page.locator('text=TRIZ Principles')).toBeVisible();
    await expect(page.locator('text=Active Sessions')).toBeVisible();
  });

  test('should have working quick actions', async ({ page }) => {
    // Check quick action buttons
    const newProblemButton = page.locator('a:has-text("New Problem")');
    await expect(newProblemButton).toBeVisible();
    await expect(newProblemButton).toHaveAttribute('href', '/problems/new');
    
    const knowledgeButton = page.locator('a:has-text("Browse Knowledge")');
    await expect(knowledgeButton).toBeVisible();
    await expect(knowledgeButton).toHaveAttribute('href', '/knowledge');
  });

  test('should display recent problems section', async ({ page }) => {
    const recentProblemsSection = page.locator('h2:has-text("Recent Problems")');
    await expect(recentProblemsSection).toBeVisible();
    
    // Should show either problems or empty state
    const problemsList = page.locator('.card-dark').filter({ hasText: 'Recent Problems' });
    await expect(problemsList).toBeVisible();
  });

  test('should display TRIZ workflow stages', async ({ page }) => {
    const workflowSection = page.locator('h2:has-text("TRIZ Workflow")');
    await expect(workflowSection).toBeVisible();
    
    // Check for workflow stages
    const stages = [
      'Problem Definition',
      'Function Analysis',
      'Contradiction Identification',
      'Parameter Mapping',
      'Principle Selection',
      'Solution Generation',
      'Cross-Industry Search',
      'Feasibility Analysis',
      'Implementation Planning'
    ];
    
    for (const stage of stages) {
      await expect(page.locator(`text=${stage}`)).toBeVisible();
    }
  });
});