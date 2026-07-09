// @ts-check
const { dismissPopup } = require('../utils/helpers');

/**
 * Page Object for the Authors listing page on Wafilife.
 */
class AuthorsPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
  }

  /** Click "লেখক" in the main nav and wait for the authors page to load. */
  async clickFromMenu() {
    await dismissPopup(this.page);
    const link = this.page.getByRole('link', { name: 'লেখক' });
    await link.waitFor({ state: 'visible', timeout: 15000 });
    await link.click();
    await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
    await this.page.waitForTimeout(2000);
    // Dismiss any promo popup that appeared after navigation
    await dismissPopup(this.page);
  }

  /** Scroll to the very bottom of the authors listing page. */
  async scrollToBottom() {
    await this.page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
    );
    await this.page.waitForTimeout(2000);
  }

  /**
   * Navigate to the next page of the authors list.
   * Tries several common pagination patterns.
   */
  async goToNextPage() {
    // Try several common pagination button/link patterns
    const candidates = [
      this.page.getByRole('link', { name: '›' }),
      this.page.getByRole('link', { name: 'Next' }),
      this.page.getByRole('link', { name: '2', exact: true }),
      this.page.locator('a.next, a[rel="next"]').first(),
      this.page.locator('li.next a, .pagination a').last(),
    ];

    for (const btn of candidates) {
      if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await btn.scrollIntoViewIfNeeded().catch(() => {});
        await btn.click();
        await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
        await this.page.waitForTimeout(2000);
        return;
      }
    }
    console.log('[AuthorsPage] No "Next" button found — staying on current page');
  }

  /** Click the first author card visible on the listing page. */
  async selectFirstAuthor() {
    await dismissPopup(this.page);
    // Author links typically contain /author/ in the href
    const authorLink = this.page.locator('a[href*="/author/"]').first();
    await authorLink.waitFor({ state: 'visible', timeout: 15000 });
    await authorLink.scrollIntoViewIfNeeded().catch(() => {});
    await authorLink.click();
    await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 });
    await this.page.waitForTimeout(2000);
  }
}

module.exports = { AuthorsPage };
