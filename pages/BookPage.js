// @ts-check
const { dismissPopup } = require('../utils/helpers');

/**
 * Page Object for the Book detail and Order flow on Wafilife.
 */
class BookPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
  }

  /**
   * Click the first book card on the author listing page.
   *
   * The author page at /cat/books/author/<name> shows book cards in the main
   * content area. Navigation links in the header also match /cat/books/, so
   * we MUST scope the search to <main> to avoid clicking nav links.
   */
  async openFirstBook() {
    await dismissPopup(this.page);

    // Scope all selectors to <main> to exclude navigation header links
    const selectors = [
      'main a[href*="/product/"]',
      'main a[href*="/cat/books/author/"][href*="/"][href*="-"]',
      'main a:has(img)',
    ];

    for (const sel of selectors) {
      const link = this.page.locator(sel).first();
      if (await link.isVisible({ timeout: 5000 }).catch(() => false)) {
        console.log(`[BookPage] Found book link via: ${sel}`);
        await link.scrollIntoViewIfNeeded().catch(() => {});
        await link.click();
        await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
        await this.page.waitForTimeout(2000);
        return;
      }
    }

    // Last resort: click first image inside main content
    console.log('[BookPage] Fallback: clicking first image in main');
    await this.page.locator('main img').first().click({ timeout: 10000 });
    await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
    await this.page.waitForTimeout(2000);
  }

  /**
   * Click "অর্ডার করুন" on the book detail page, then navigate to the cart.
   *
   * After adding to cart, Wafilife shows a popup with a "শিপিং ব্যাগ" link/button.
   * That element may be an <a> or <button> — try both.  If the popup has already
   * auto-dismissed, fall back to the cart link in the header or direct URL.
   */
  async clickOrder() {
    await dismissPopup(this.page);
    const orderBtn = this.page.getByRole('button', { name: 'অর্ডার করুন' });
    await orderBtn.waitFor({ state: 'visible', timeout: 20000 });
    await orderBtn.scrollIntoViewIfNeeded();
    await orderBtn.click();
    await this.page.waitForTimeout(2500);

    // Attempt 1: popup "শিপিং ব্যাগ" button (may be <a> or <button>)
    const popupCart = this.page.locator(
      'a:has-text("শিপিং ব্যাগ"), button:has-text("শিপিং ব্যাগ"), [role="button"]:has-text("শিপিং ব্যাগ")'
    ).first();
    if (await popupCart.isVisible({ timeout: 4000 }).catch(() => false)) {
      await popupCart.click();
      await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
      await this.page.waitForTimeout(2000);
      console.log('[BookPage] Navigated to cart via popup button — URL:', this.page.url());
      return;
    }

    // Attempt 2: cart icon / "শপিং ব্যাগ" link in the header
    console.log('[BookPage] Popup not found — using header cart link');
    const headerCart = this.page.locator(
      'header a[href*="cart"], header a:has-text("শপিং ব্যাগ"), header a:has-text("ব্যাগ")'
    ).first();
    if (await headerCart.isVisible({ timeout: 4000 }).catch(() => false)) {
      await headerCart.click();
      await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
      await this.page.waitForTimeout(2000);
      console.log('[BookPage] Navigated to cart via header — URL:', this.page.url());
      return;
    }

    // Attempt 3: direct URL
    console.log('[BookPage] Header cart not found — navigating directly to /cart');
    await this.page.goto('https://www.wafilife.com/cart', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await this.page.waitForTimeout(2000);
    console.log('[BookPage] Cart page — URL:', this.page.url());
  }

  /**
   * On the cart page, click the "Proceed to Order" button.
   *
   * Wafilife's cart page shows "অর্ডার করতে এগিয়ে যান" (Proceed to Place Order).
   * Some flows may show "অর্ডার সম্পন্ন করুন" — try both.
   */
  async clickCompleteOrder() {
    await dismissPopup(this.page);
    await this.page.waitForTimeout(1500);

    // The cart "Proceed to Order" button is always the LARGEST button on the page
    // (787×60 px vs tiny quantity +/- and Clear All buttons).
    // Using size-based detection avoids Bengali Unicode normalization mismatches.
    const clicked = await this.page.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      let bigBtn = null;
      let bigArea = 0;

      for (const el of buttons) {
        const r = el.getBoundingClientRect();
        const area = r.width * r.height;
        if (area > bigArea) { bigArea = area; bigBtn = el; }
      }

      if (bigBtn && bigArea > 10000) { // must be at least 100×100 px equivalent
        bigBtn.click();
        return (bigBtn.textContent || '').trim();
      }
      return null;
    });

    if (clicked) {
      console.log(`[BookPage] Clicked largest button: "${clicked}"`);
      await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
      await this.page.waitForTimeout(2000);
      console.log('[BookPage] URL after proceed:', this.page.url());
    } else {
      throw new Error('[BookPage] Could not find checkout button on cart page');
    }
  }
}

module.exports = { BookPage };
