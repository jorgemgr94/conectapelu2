import type { Browser, Page } from '@playwright/test';

/** Signs in with an account created by `pnpm db:seed`. Each person gets an isolated session. */
export async function signIn(browser: Browser, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/login');
  await page.fill('input[type=email]', `${name}@example.test`);
  await page.fill('input[type=password]', 'LocalOnly123!');
  await page.click('button[type=submit]');
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  return page;
}
