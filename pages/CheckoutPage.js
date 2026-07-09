// @ts-check

/**
 * Page Object for the Billing & Shipping form on Wafilife.
 *
 * Wafilife's checkout form uses Bengali labels. Locators use broad
 * regex patterns so they still match if label text has minor variations.
 */
class CheckoutPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
  }

  /**
   * Fill all billing and shipping fields.
   *
   * @param {{
   *   name: string,
   *   phone: string,
   *   email: string,
   *   address: string,
   *   district: string
   * }} data
   */
  async fillBillingInfo(data) {
    const p = this.page;

    // ── Name ──────────────────────────────────────────────────────────────
    const nameField = p.getByRole('textbox', { name: /নাম|name/i }).first();
    if (await nameField.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nameField.fill(data.name);
    } else {
      // Fallback: first text input on the page
      await p.locator('input[type="text"]').first().fill(data.name).catch(() => {});
    }

    // ── Phone ─────────────────────────────────────────────────────────────
    const phoneField = p.getByRole('textbox', { name: /ফোন|phone|mobile|মোবাইল/i }).first();
    if (await phoneField.isVisible({ timeout: 3000 }).catch(() => false)) {
      await phoneField.fill(data.phone);
    } else {
      await p.locator('input[type="tel"], input[placeholder*="phone" i]').first().fill(data.phone).catch(() => {});
    }

    // ── Email ─────────────────────────────────────────────────────────────
    const emailField = p.getByRole('textbox', { name: /ইমেইল|email/i }).first();
    if (await emailField.isVisible({ timeout: 3000 }).catch(() => false)) {
      await emailField.fill(data.email).catch(() => {});
    }

    // ── Address ───────────────────────────────────────────────────────────
    const addressField = p.getByRole('textbox', { name: /ঠিকানা|address/i }).first();
    if (await addressField.isVisible({ timeout: 3000 }).catch(() => false)) {
      await addressField.fill(data.address).catch(() => {});
    } else {
      await p.locator('textarea').first().fill(data.address).catch(() => {});
    }

    // ── District (select / combobox) ──────────────────────────────────────
    const districtSelect = p
      .getByRole('combobox', { name: /জেলা|district/i })
      .or(p.locator('select[name*="district" i], select[id*="district" i]'))
      .first();

    if (await districtSelect.isVisible({ timeout: 5000 }).catch(() => false)) {
      try {
        await districtSelect.selectOption({ label: data.district });
        await p.waitForTimeout(1500); // wait for thana options to load
      } catch {
        try {
          await districtSelect.selectOption({ index: 1 });
          await p.waitForTimeout(1500);
        } catch { /* ignore */ }
      }
    }

    // ── Thana / Upazila ───────────────────────────────────────────────────
    const thanaSelect = p
      .getByRole('combobox', { name: /থানা|thana|upazila|area/i })
      .or(p.locator('select[name*="thana" i], select[id*="thana" i], select[name*="upazila" i]'))
      .first();

    if (await thanaSelect.isVisible({ timeout: 4000 }).catch(() => false)) {
      try {
        await thanaSelect.selectOption({ index: 1 });
      } catch { /* ignore */ }
    }
  }

  /** Select Cash on Delivery payment option if present. */
  async selectCashOnDelivery() {
    const radio = this.page
      .getByRole('radio', { name: /ক্যাশ অন ডেলিভারি|cash on delivery/i })
      .or(this.page.locator('input[type="radio"][value*="cod" i], input[type="radio"][value*="cash" i]'))
      .first();

    if (await radio.isVisible({ timeout: 5000 }).catch(() => false)) {
      await radio.check().catch(() => {});
    }
  }

  /** Submit the order. */
  async submitOrder() {
    const submitBtn = this.page
      .getByRole('button', { name: /অর্ডার সাবমিট|submit order|নিশ্চিত|place order|confirm/i })
      .or(this.page.locator('button[type="submit"]'))
      .first();

    if (await submitBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
      await submitBtn.scrollIntoViewIfNeeded().catch(() => {});
      await submitBtn.click();
      await this.page.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
      await this.page.waitForTimeout(2000);
    } else {
      console.log('[Checkout] Submit button not found — check billing form locators');
    }
  }
}

module.exports = { CheckoutPage };
