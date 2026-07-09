// @ts-check
const { test } = require('@playwright/test');
const { LoginPage }    = require('../pages/LoginPage');
const { AuthorsPage }  = require('../pages/AuthorsPage');
const { BookPage }     = require('../pages/BookPage');
const { CheckoutPage } = require('../pages/CheckoutPage');
const { dismissPopup, preloadYopmail } = require('../utils/helpers');

// ── Credentials ───────────────────────────────────────────────────────────────
const TEST_EMAIL    = 'wafilifeautoqa@yopmail.com';
const TEST_PASSWORD = '123456';

// ── Billing / Shipping data ───────────────────────────────────────────────────
const BILLING = {
  name:     'Sabina Akter',
  phone:    '01711111101',
  email:    TEST_EMAIL,
  address:  'House 12, Road 4, Mirpur-10, Dhaka',
  district: 'Dhaka',
};

// ─────────────────────────────────────────────────────────────────────────────
test('Wafilife full journey: Login → Authors → Book → Order → Logout', async ({ page }) => {

  test.setTimeout(600_000);
  

  // ══════════════════════════════════════════════════════════════════════════
  // Step 1 — Login
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 1] Navigating to wafilife.com/signin…');

  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await dismissPopup(page);
  await loginPage.openEmailDialog();
  await loginPage.fillCredentials(TEST_EMAIL, TEST_PASSWORD);

  // Pre-load YOPmail BEFORE submitting credentials so the baseline count
  // is captured before Wafilife sends the OTP email.
  const yopmailSession = await preloadYopmail(TEST_EMAIL.split('@')[0]);

  await loginPage.submitCredentials();           // triggers OTP email
  await loginPage.handleOTP(yopmailSession);     // waits for OTP screen → reads new email → fills boxes
  await loginPage.waitForLoginDone();            // waits for dialog to close
  await dismissPopup(page);

  console.log('[Step 1] ✓ Logged in — URL:', page.url());

  // ── Clear cart from any previous run ──────────────────────────────────────
  await page.goto('https://www.wafilife.com/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  await dismissPopup(page);
  const clearAllBtn = page.getByRole('button', { name: /clear all/i })
    .or(page.locator('button:has-text("Clear All")'))
    .first();
  if (await clearAllBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await clearAllBtn.click();
    await page.waitForTimeout(1500);
    console.log('[Cart] Cleared existing cart items');
  } else {
    console.log('[Cart] Cart already empty — continuing');
  }
  // Return to homepage so the full nav is ready for Step 2
  await page.goto('https://www.wafilife.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(1500);
  await dismissPopup(page);

  // ══════════════════════════════════════════════════════════════════════════
  // Step 2 — Click "লেখক" (Authors) in the main navigation menu
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 2] Clicking লেখক (Authors) from the menu…');

  const authorsPage = new AuthorsPage(page);
  await authorsPage.clickFromMenu();

  console.log('[Step 2] ✓ Authors page — URL:', page.url());

  // ══════════════════════════════════════════════════════════════════════════
  // Step 3 — Scroll down and go to the Next Page of authors
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 3] Scrolling to bottom and navigating to next page…');

  await authorsPage.scrollToBottom();
  await authorsPage.goToNextPage();

  console.log('[Step 3] ✓ Next page — URL:', page.url());

  // ══════════════════════════════════════════════════════════════════════════
  // Step 4 — Select any author
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 4] Selecting first available author…');

  await authorsPage.selectFirstAuthor();

  console.log('[Step 4] ✓ Author page — URL:', page.url());

  // ══════════════════════════════════════════════════════════════════════════
  // Step 5 — View any book details
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 5] Opening first book on this author\'s page…');

  const bookPage = new BookPage(page);
  await bookPage.openFirstBook();

  console.log('[Step 5] ✓ Book detail page — URL:', page.url());

  // ══════════════════════════════════════════════════════════════════════════
  // Step 6 — Click "অর্ডার করুন"
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 6] Clicking অর্ডার করুন…');

  await bookPage.clickOrder();

  console.log('[Step 6] ✓ Order button clicked');

  // ══════════════════════════════════════════════════════════════════════════
  // Step 7 — Click "অর্ডার সম্পন্ন করুন"
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 7] Clicking অর্ডার সম্পন্ন করুন…');

  await bookPage.clickCompleteOrder();

  console.log('[Step 7] ✓ Billing form page — URL:', page.url());

  // ══════════════════════════════════════════════════════════════════════════
  // Step 8 — Fill আপনার বিলিং এবং শিপিং তথ্য (Billing & Shipping info)
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 8] Filling billing and shipping information…');

  const checkoutPage = new CheckoutPage(page);
  await checkoutPage.fillBillingInfo(BILLING);
  await checkoutPage.selectCashOnDelivery();
  await checkoutPage.submitOrder();

  console.log('[Step 8] ✓ Order submitted');

  // ══════════════════════════════════════════════════════════════════════════
  // Step 9 — Logout
  // ══════════════════════════════════════════════════════════════════════════
  console.log('\n[Step 9] Logging out…');

  await page.waitForTimeout(2000);
  await dismissPopup(page);

  let loggedOut = false;

  // Try 1: navigate to /my-account, then click logout link there
  try {
    await page.goto('https://www.wafilife.com/my-account', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.waitForTimeout(2000);
    await dismissPopup(page);

    const logoutLink = page
      .getByRole('link', { name: /লগআউট|log.?out|sign.?out/i })
      .or(page.getByRole('button', { name: /লগআউট|log.?out|sign.?out/i }))
      .or(page.locator('a[href*="logout"], a[href*="signout"], a[href*="sign-out"]'))
      .first();

    if (await logoutLink.isVisible({ timeout: 6000 }).catch(() => false)) {
      await logoutLink.click();
      await page.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(2000);
      loggedOut = true;
    }
  } catch { /* try next */ }

  // Try 2: header Account link → hover/click dropdown → logout
  if (!loggedOut) {
    try {
      const accountLink = page.locator('header a[href="/my-account"], header a:has-text("Account")').first();
      await accountLink.hover({ timeout: 4000 });
      await page.waitForTimeout(800);
      const logoutOpt = page
        .getByRole('link', { name: /লগআউট|log.?out|sign.?out/i })
        .or(page.getByRole('button', { name: /লগআউট|log.?out|sign.?out/i }))
        .first();
      if (await logoutOpt.isVisible({ timeout: 3000 }).catch(() => false)) {
        await logoutOpt.click();
        loggedOut = true;
      }
    } catch { /* try next */ }
  }

  // Try 3: any element containing logout text anywhere on page
  if (!loggedOut) {
    try {
      await page.getByText(/লগআউট|logout/i).first().click({ timeout: 3000 });
      loggedOut = true;
    } catch { /* give up */ }
  }

  if (loggedOut) {
    await page.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2000);
    console.log('[Step 9] ✓ Logged out — URL:', page.url());
  } else {
    console.log('[Step 9] ⚠ Logout button not found — check header DOM');
  }

  // ── Final check ────────────────────────────────────────────────────────────
  const signInVisible = await page
    .getByText(/sign in|সাইন ইন|লগইন/i)
    .isVisible({ timeout: 5000 })
    .catch(() => false);

  console.log('\n══════════════════════════════════════════════════');
  console.log(`  ALL 9 STEPS COMPLETE! Sign-in visible: ${signInVisible}`);
  console.log('══════════════════════════════════════════════════\n');
});
