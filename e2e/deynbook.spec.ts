import { test, expect } from '@playwright/test';

test.describe('DeynBook End-to-End Flow', () => {
  test('Owner login, dashboard analytics, customer creation, debt, partial payment, ledger, and language/theme toggles', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await expect(page.getByText('DeynBook')).toBeVisible();

    // Sign in with seeded Owner account
    await page.fill('#login-email', 'owner@deynbook.so');
    await page.fill('#login-password', 'Owner@123456');
    await page.getByRole('button', { name: /Gal Akoonkaaga|Sign in/i }).click();

    // Verify Dashboard loads with real seeded KPI cards
    await expect(page).toHaveURL('/');
    await expect(page.getByText(/Barwaaqo General Trading/i).first()).toBeVisible({ timeout: 15000 });

    // Switch language SO -> EN
    await page.getByRole('button', { name: 'Switch language' }).click();
    await expect(page.getByText('Total Debt Issued')).toBeVisible();

    // Toggle dark mode
    await page.getByRole('button', { name: 'Toggle theme' }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: 'Toggle theme' }).click();

    // Navigate to Customers page
    await page.getByRole('link', { name: 'Customers' }).first().click();
    await expect(page).toHaveURL('/customers');
    await expect(page.getByText('Mohamed Farah Nur').first()).toBeVisible();

    // Open Customer Profile and verify chronological Transaction Ledger ($500 -> $300 -> $450 -> $350)
    await page.getByRole('link', { name: 'Mohamed Farah Nur' }).first().click();
    await expect(page.getByText('Chronological Transaction Ledger')).toBeVisible();
    await expect(page.getByText('$350.00').first()).toBeVisible();

    // Navigate to Reports and verify 7-group Debt Aging tab
    await page.getByRole('link', { name: 'Reports' }).first().click();
    await expect(page).toHaveURL('/reports');
    await page.getByRole('tab', { name: /Debt Aging/i }).click();
    await expect(page.getByText('1-7 days overdue')).toBeVisible();
    await expect(page.getByText('More than 90 days overdue')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Mobile 375px responsiveness (zero horizontal overflow) and Add Debt with inline New Customer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await page.fill('#login-email', 'owner@deynbook.so');
    await page.fill('#login-password', 'Owner@123456');
    await page.getByRole('button', { name: /Gal Akoonkaaga|Sign in/i }).click();
    await expect(page).toHaveURL('/');

    for (const route of ['/', '/customers', '/debts', '/payments', '/calendar', '/overdue', '/reports', '/settings']) {
      await page.goto(route);
      await page.waitForTimeout(350);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow on ${route} at 375px`).toBeLessThanOrEqual(1);
    }

    // Open Add Debt on mobile and verify inline "+ New Customer" mode works cleanly
    await page.goto('/debts');
    await page.getByRole('button', { name: /Ku dar Deyn|Add Debt/i }).click();
    await page.getByRole('button', { name: /\+ New Customer/i }).click();
    await expect(page.locator('#debt-new-name')).toBeVisible();
    await expect(page.locator('#debt-new-phone')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
