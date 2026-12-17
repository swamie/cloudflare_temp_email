import { expect, request as apiRequest, test } from '@playwright/test';

import {
  FRONTEND_URL,
  WORKER_URL,
  createTestAddress,
  deleteAddress,
  seedTestMail,
} from '../../fixtures/test-helpers';

test('keeps refresh unread and supports automatic and manual state changes', async ({ page }) => {
  const request = await apiRequest.newContext();
  let jwt: string | undefined;
  try {
    const mailbox = await createTestAddress(request, 'mail-read-browser');
    jwt = mailbox.jwt;
    const subject = `Unread browser mail ${Date.now()}`;
    await seedTestMail(request, mailbox.address, { subject });

    const row = page.getByTestId('mail-row').filter({ hasText: subject });
    const unreadRow = page.locator('[data-testid="mail-row"].km-row--unread').filter({ hasText: subject });
    // Global loading bar (App.vue); read-state updates must not trigger it.
    const loadingBar = page.locator('.km-loading');

    await page.goto(`${FRONTEND_URL}/en/?jwt=${jwt}`);
    await expect(row).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(row).toBeVisible({ timeout: 10_000 });
    const list = await request.get(`${WORKER_URL}/api/mails?limit=10&offset=0`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    const mail = (await list.json()).results.find((item: any) => item.raw.includes(subject));
    expect(mail.is_unread).toBe(1);
    await expect(unreadRow).toBeVisible();

    await page.route('**/api/mails/*/read', async route => {
      await new Promise(resolve => setTimeout(resolve, 300));
      await route.continue();
    });
    const waitForReadUpdate = (isUnread: boolean) => page.waitForResponse(response =>
      /\/api\/mails\/\d+\/read$/.test(new URL(response.url()).pathname)
      && response.request().method() === 'PATCH'
      && response.request().postDataJSON().isUnread === isUnread
    );

    // Opening the email marks it read right away (before the delayed response).
    const toggleRead = page.getByTestId('mail-toggle-read');
    const readResponse = waitForReadUpdate(false);
    await row.click();
    expect(await unreadRow.count()).toBe(0);
    expect(await loadingBar.count()).toBe(0);
    await expect(toggleRead).toHaveAttribute('aria-label', 'Mark as unread');
    expect((await readResponse).ok()).toBe(true);
    await expect(toggleRead).toHaveAttribute('aria-label', 'Mark as unread');

    // "Mark as unread" from the open email goes back to the list with the row unread.
    const unreadResponse = waitForReadUpdate(true);
    await page.getByRole('button', { name: 'Mark as unread' }).click();
    expect(await unreadRow.count()).toBe(1);
    expect(await loadingBar.count()).toBe(0);
    await expect(page.getByTestId('snackbar')).toContainText('Marked 1 as unread');
    expect((await unreadResponse).ok()).toBe(true);
    await expect(unreadRow).toBeVisible();

    // Manual "Mark as read" from the row's hover actions.
    const manualReadResponse = waitForReadUpdate(false);
    await row.hover();
    await row.getByRole('button', { name: 'Mark as read' }).click();
    expect(await unreadRow.count()).toBe(0);
    expect(await loadingBar.count()).toBe(0);
    expect((await manualReadResponse).ok()).toBe(true);
    await row.hover();
    await expect(row.getByRole('button', { name: 'Mark as unread' })).toBeVisible();

    const updatedList = await request.get(`${WORKER_URL}/api/mails?limit=10&offset=0`, {
      headers: { Authorization: `Bearer ${jwt}` },
    });
    const updatedMail = (await updatedList.json()).results.find((item: any) => item.id === mail.id);
    expect(updatedMail.is_unread).toBe(0);
  } finally {
    try {
      if (jwt) await deleteAddress(request, jwt);
    } finally {
      await request.dispose();
    }
  }
});
