import { expect, test } from '@playwright/test';

test.describe('RatePulse India core user journeys', () => {
  test('homepage renders core proposition and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /What changed, and how does it affect your money\?/i }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Calculate Loan Impact/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Calculate FD & Savings/i })).toBeVisible();
  });

  test('loan calculator computes EMI and +50 bps scenarios interactively', async ({ page }) => {
    await page.goto('/calculators/loan');
    await expect(
      page.getByRole('heading', { name: /Loan EMI Impact Calculator/i }),
    ).toBeVisible();

    await expect(page.getByText('₹43,391', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '+50 bps' }).click();
    await expect(page.getByText('9.00%')).toBeVisible();
    await expect(page.getByText('Option A: Adjust EMI')).toBeVisible();
    await expect(page.getByText('Option B: Maintain EMI & Adjust Tenure')).toBeVisible();

    // Negative principal shows validation error and hides results
    const principalInput = page.getByLabel(/Outstanding Principal/i);
    await principalInput.fill('-100000');
    await expect(page.getByText(/Outstanding principal must be greater than ₹0/i)).toBeVisible();
  });

  test('unknown route renders 404 page', async ({ page }) => {
    await page.goto('/unknown-page-xyz');
    await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible();
  });

  test('FD & Savings calculator computes maturity and switches tabs', async ({ page }) => {
    await page.goto('/calculators/fd');
    await expect(page.getByText('₹1,07,186')).toBeVisible();
    await page.getByRole('button', { name: 'Savings Account' }).click();
    await expect(page.getByText(/Estimated Savings Interest/i)).toBeVisible();
  });

  test('methodology page and report page render with privacy guard', async ({ page }) => {
    await page.goto('/methodology');
    await expect(page.getByText(/Five-State Verification Model/i)).toBeVisible();

    await page.goto('/report');
    await expect(page.getByText(/Never enter your Loan Account Number, PAN, Aadhaar/i)).toBeVisible();
  });

  test('transmission board and bank profile pages render cleanly', async ({ page }) => {
    await page.goto('/transmission');
    await expect(
      page.getByRole('heading', { name: /RBI-to-Bank Rate Transmission Board/i }),
    ).toBeVisible();

    await page.goto('/banks/bank-of-baroda');
    await expect(page.getByText(/Back to Transmission Board/i)).toBeVisible();
  });
});
