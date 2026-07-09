// @ts-check
const { chromium } = require('@playwright/test');

/**
 * Dismisses any Wafilife overlay/popup that blocks clicks.
 * @param {import('@playwright/test').Page} page
 */
async function dismissPopup(page) {
  // Close any visible promotional/overlay popup that is NOT the headlessui login modal.
  // Wafilife shows multiple types of promos — we match all non-login dialogs.
  for (let attempt = 0; attempt < 4; attempt++) {
    let dismissed = false;

    // All visible [role="dialog"] elements excluding the login dialog
    const dialogs = page.locator('[role="dialog"]:not([id^="headlessui"])');
    const count = await dialogs.count().catch(() => 0);

    for (let i = 0; i < count; i++) {
      const dlg = dialogs.nth(i);
      if (!(await dlg.isVisible({ timeout: 1000 }).catch(() => false))) continue;
      // Click the first button inside (typically the × close button)
      const btn = dlg.locator('button').first();
      if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
        await btn.click().catch(() => {});
        await page.waitForTimeout(600);
        dismissed = true;
      }
    }

    // Also try any visible overlay that has no role but looks like a modal
    if (!dismissed) {
      const closeBtn = page.locator(
        'button[aria-label*="close" i], button[aria-label*="Close" i], ' +
        '.modal button.close, [class*="modal"] button:first-of-type'
      ).first();
      if (await closeBtn.isVisible({ timeout: 800 }).catch(() => false)) {
        await closeBtn.click().catch(() => {});
        await page.waitForTimeout(500);
        dismissed = true;
      }
    }

    if (!dismissed) break; // nothing more to close
    await page.waitForTimeout(400);
  }
}

/**
 * Phase-1: Open a headless YOPmail session and record the CURRENT email count.
 * Call this BEFORE submitting login credentials so the count baseline is set
 * before Wafilife sends the OTP email.
 *
 * @param {string} user  YOPmail username (without @yopmail.com)
 * @returns {Promise<{ browser: import('playwright-core').Browser, yPage: import('playwright-core').Page, initialCount: number }>}
 */
async function preloadYopmail(user) {
  console.log(`[YOPmail] Pre-loading inbox for: ${user}…`);
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-blink-features=AutomationControlled'],
  });
  const yPage = await browser.newPage();
  await yPage.setViewportSize({ width: 1280, height: 800 });

  await yPage.goto('https://yopmail.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await yPage.waitForTimeout(2000);

  const loginInput = yPage.locator('input#login, input[name="login"]').first();
  if (await loginInput.isVisible({ timeout: 8000 }).catch(() => false)) {
    await loginInput.fill(user);
    await loginInput.press('Enter');
    await yPage.waitForTimeout(3000);
  }

  await _refreshInbox(yPage);
  await yPage.waitForTimeout(1500);

  const initialCount = await _getEmailCount(yPage);
  console.log(`[YOPmail] Baseline email count: ${initialCount}`);

  return { browser, yPage, initialCount };
}

/**
 * Phase-2: Using the already-open YOPmail session, wait for a NEW email to arrive
 * (count > initialCount) then extract the 4-digit OTP from the newest email.
 *
 * @param {{ browser: import('playwright-core').Browser, yPage: import('playwright-core').Page, initialCount: number }} session
 * @returns {Promise<string|null>}
 */
async function readOTPFromSession(session) {
  const { browser, yPage, initialCount } = session;
  try {
    for (let attempt = 0; attempt < 18; attempt++) {
      await yPage.waitForTimeout(4000);
      await _refreshInbox(yPage);
      await yPage.waitForTimeout(1500);

      const count = await _getEmailCount(yPage);
      console.log(`[YOPmail] Count: ${count} (baseline: ${initialCount}) — attempt ${attempt + 1}/18`);

      if (count > initialCount) {
        console.log(`[YOPmail] New email detected (${initialCount} → ${count})!`);
        const otp = await _readNewestEmail(yPage);
        if (otp) return otp;
      }
    }
    console.log('[YOPmail] Timed out waiting for new email');
    return null;
  } finally {
    await browser.close();
  }
}

/** Standalone helper — opens its own browser, reads the newest OTP (less reliable, use preloadYopmail instead) */
async function readOTPFromYopmail(user) {
  const browser = await chromium.launch({ headless: true });
  const yPage = await browser.newPage();
  await yPage.setViewportSize({ width: 1280, height: 800 });
  try {
    await yPage.goto('https://yopmail.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await yPage.waitForTimeout(2000);
    const loginInput = yPage.locator('input#login, input[name="login"]').first();
    if (await loginInput.isVisible({ timeout: 8000 }).catch(() => false)) {
      await loginInput.fill(user);
      await loginInput.press('Enter');
      await yPage.waitForTimeout(3000);
    }
    await _refreshInbox(yPage);
    await yPage.waitForTimeout(1500);
    return await _readNewestEmail(yPage);
  } catch (err) {
    console.log(`[YOPmail] Error: ${err.message}`);
    return null;
  } finally {
    await browser.close();
  }
}

// ── Internal helpers ──────────────────────────────────────────────────────────

async function _refreshInbox(page) {
  const btn = page.locator('#refresh, [onclick*="checkmail"], [title*="Refresh" i], [title*="refresh" i]').first();
  if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await btn.click().catch(() => {});
  }
  await page.waitForTimeout(500);
}

async function _getEmailCount(page) {
  for (const selector of ['iframe#ifinbox', 'iframe[name="ifinbox"]', 'iframe']) {
    try {
      const frame = page.frameLocator(selector);
      const count = await frame
        .getByRole('button')
        .filter({ hasText: /wafilife|verification/i })
        .count({ timeout: 3000 });
      return count;
    } catch { /* try next */ }
  }
  return 0;
}

async function _readNewestEmail(page) {
  for (const selector of ['iframe#ifinbox', 'iframe[name="ifinbox"]', 'iframe']) {
    try {
      const frame = page.frameLocator(selector);
      const btn = frame.getByRole('button').filter({ hasText: /wafilife|verification/i }).first();
      if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(2500);
        const body = await _readMailBody(page);
        const otp = _extractOTP(body);
        if (otp) {
          console.log(`[YOPmail] Extracted OTP: ${otp}`);
          return otp;
        }
      }
    } catch { /* try next */ }
  }
  return null;
}

async function _readMailBody(page) {
  for (const selector of ['iframe#ifmail', 'iframe[name="ifmail"]']) {
    try {
      const text = await page.frameLocator(selector).locator('body').textContent({ timeout: 5000 });
      if (text && text.trim().length > 10) return text;
    } catch { /* try next */ }
  }
  try {
    const text = await page.frameLocator('iframe').nth(1).locator('body').textContent({ timeout: 5000 });
    if (text && text.trim().length > 10) return text;
  } catch { /* ignore */ }
  return '';
}

function _extractOTP(body) {
  const kw = body.match(/(?:code|কোড|ভেরিফিকেশন|verification|otp|pin)[^0-9]{0,30}(\d{4})/i);
  if (kw) return kw[1];
  const line = body.match(/^\s*(\d{4})\s*$/m);
  if (line) return line[1];
  const all = [...body.matchAll(/\b(\d{4})\b/g)].map(m => m[1]);
  return all.find(n => { const v = parseInt(n, 10); return v < 2000 || v > 2099; }) ?? null;
}

module.exports = { dismissPopup, preloadYopmail, readOTPFromSession, readOTPFromYopmail };
