import { expect, request as apiRequest, test } from '@playwright/test';

import {
  FRONTEND_URL,
  TEST_DOMAIN,
  WORKER_URL,
  createTestAddress,
  deleteAddress,
} from '../../fixtures/test-helpers';

test('shows the verification code on the row and copies it from the row and the email', async ({ page, context }) => {
  const request = await apiRequest.newContext();
  let jwt: string | undefined;
  try {
    const mailbox = await createTestAddress(request, 'copy-code-browser');
    jwt = mailbox.jwt;
    const code = String(100000 + Math.floor(Math.random() * 900000));
    const subject = `Account security code ${Date.now()}`;
    const raw = [
      `From: Account team <security@${TEST_DOMAIN}>`,
      `To: ${mailbox.address}`,
      `Subject: ${subject}`,
      `Message-ID: <e2e-copy-code-${Date.now()}@test>`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      '',
      'Please use the following security code for your account.',
      '',
      `Security code: ${code}`,
      '',
      'If you did not request this code, you can ignore this email.',
    ].join('\r\n');
    const seedResponse = await request.post(`${WORKER_URL}/__test/seed_mail`, {
      data: { address: mailbox.address, raw },
    });
    expect(seedResponse.ok()).toBe(true);

    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(FRONTEND_URL).origin });
    const readClipboard = () => page.evaluate(() => navigator.clipboard.readText());
    const resetClipboard = () => page.evaluate(() => navigator.clipboard.writeText('-'));

    await page.goto(`${FRONTEND_URL}/en/?jwt=${jwt}`);

    const row = page.getByTestId('mail-row').filter({ hasText: subject });
    await expect(row).toBeVisible({ timeout: 10_000 });
    const rowChip = row.getByTestId('row-code-chip');
    await expect(rowChip).toHaveText(code);

    // The row chip copies without opening the email.
    await resetClipboard();
    await rowChip.click();
    const snackbar = page.getByTestId('snackbar');
    await expect(snackbar).toContainText('Code copied');
    await expect.poll(readClipboard).toBe(code);
    await expect(page.getByTestId('mail-view')).toHaveCount(0);

    // The open email shows the full "Copy code" chip.
    await row.click();
    await expect(page.getByTestId('mail-subject')).toHaveText(subject);
    const viewChip = page.getByTestId('mail-view').getByTestId('code-chip');
    await expect(viewChip).toHaveText(`Copy code ${code}`);

    await snackbar.getByRole('button', { name: 'Close' }).click();
    await expect(snackbar).toHaveCount(0);
    await resetClipboard();
    await viewChip.click();
    await expect(snackbar).toContainText('Code copied');
    await expect.poll(readClipboard).toBe(code);
  } finally {
    try {
      if (jwt) await deleteAddress(request, jwt);
    } finally {
      await request.dispose();
    }
  }
});
