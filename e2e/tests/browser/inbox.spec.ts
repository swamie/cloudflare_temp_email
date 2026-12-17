import { test, expect } from '@playwright/test';
import {
  FRONTEND_URL,
  createTestAddress,
  seedTestMail,
  deleteAddress,
} from '../../fixtures/test-helpers';
import { request as apiRequest } from '@playwright/test';

test.describe('Inbox Browser Flow', () => {
  test('login via JWT, view inbox, open email', async ({ page }) => {
    // Create API context for setup
    const api = await apiRequest.newContext();
    let jwt: string | undefined;

    try {
      const created = await createTestAddress(api, 'inbox-browser');
      jwt = created.jwt;
      const address = created.address;

      // Seed an email
      const subject = `Browser Test ${Date.now()}`;
      await seedTestMail(api, address, {
        subject,
        html: '<h1>Welcome</h1><p>This is a <b>browser test</b> email.</p>',
      });

      // Login via JWT query param with /en/ path to force English locale
      await page.goto(`${FRONTEND_URL}/en/?jwt=${jwt}`);

      // The top bar shows the signed-in address
      await expect(page.getByTestId('current-address')).toHaveText(address);

      // The mail subject should be visible in the inbox list row
      const mailItem = page.getByTestId('mail-row').filter({ hasText: subject });
      await expect(mailItem).toBeVisible({ timeout: 10_000 });

      // Click to open the email
      await mailItem.click();

      // Verify the email view shows the subject as a heading
      await expect(page.getByRole('heading', { name: subject })).toBeVisible({ timeout: 5_000 });
      await expect(page.getByTestId('mail-subject')).toHaveText(subject);

      // The HTML body renders inside the sandboxed mail frame
      const body = page.frameLocator('[data-testid=mail-frame]');
      await expect(body.getByRole('heading', { name: 'Welcome' })).toBeVisible();
      await expect(body.locator('b')).toHaveText('browser test');
    } finally {
      try {
        if (jwt) await deleteAddress(api, jwt);
      } finally {
        await api.dispose();
      }
    }
  });
});
