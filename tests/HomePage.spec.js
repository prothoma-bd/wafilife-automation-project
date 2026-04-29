import { test, expect } from '@playwright/test';

test('test', async ({ page }) => {
  await page.goto('https://www.wafilife.com/');
  await page.getByRole('button', { name: 'Close popup' }).click();
  await page.getByRole('link', { name: 'Authentication' }).click();
  await page.getByRole('button', { name: 'ইমেইল দিয়ে লগইন করুন' }).click();
  await page.getByRole('textbox', { name: 'Email Address' }).click();
  await page.getByRole('textbox', { name: 'Email Address' }).fill('sabina.prothoma@gmail.com');
  await page.getByRole('textbox', { name: 'Password' }).click();
  await page.getByRole('textbox', { name: 'Password' }).fill('123456');
  await page.locator('#headlessui-dialog-panel-_r_d_').getByRole('button', { name: 'লগইন/রেজিস্টার' }).click();
  await page.getByRole('link', { name: 'লেখক' }).click();
  await page.getByRole('link', { name: '2', exact: true }).click();
  await page.getByRole('link', { name: 'Md. Abdur Razzak Md. Abdur' }).click();
  await page.getByRole('button', { name: 'Count Button' }).click();
  await page.getByRole('button', { name: 'শপিং ব্যাগ' }).click();
  await page.getByRole('button', { name: 'অর্ডার করতে এগিয়ে যান' }).click();
  await page.getByRole('radio', { name: 'sabina mirphujbv-00023 Mirpur' }).click();
  await page.getByRole('radio').nth(1).check();
  await page.getByRole('button', { name: 'অর্ডার সাবমিট করুন' }).click();
  await page.locator('div').filter({ hasText: /^Account$/ }).click();
  await page.getByRole('button', { name: 'Logout' }).click();
});