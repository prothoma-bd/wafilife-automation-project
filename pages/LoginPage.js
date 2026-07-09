// @ts-check
const { readOTPFromSession } = require('../utils/helpers');

class LoginPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;

    this.emailLoginBtn = page.locator('button').filter({ hasText: 'ইমেইল' });

    // headlessui renders two elements: the dialog wrapper (role="dialog") and the panel
    // (id="headlessui-dialog-panel-…"). Adding [role="dialog"] picks only the wrapper.
    this.dialog    = page.locator('[id^="headlessui-dialog"][role="dialog"]');

    this.emailInput    = this.dialog.getByRole('textbox').first();
    this.passwordInput = this.dialog.getByRole('textbox').nth(1);
    this.loginBtn      = this.dialog.getByRole('button', { name: 'লগইন/রেজিস্টার' });
    this.submitBtn     = this.dialog.getByRole('button', { name: 'সাবমিট' });
  }

  async goto() {
    await this.page.goto('https://www.wafilife.com/signin', {
      waitUntil: 'domcontentloaded',
      timeout:   60000,
    });
    await this.page.waitForLoadState('load', { timeout: 30000 }).catch(() => {});
    // Let the page settle so the promo popup has time to render
    await this.page.waitForTimeout(3000);
  }

  async openEmailDialog() {
    // Close the promotional popup — wait actively for it to appear then dismiss it
    await this._closePromoPopup();

    await this.emailLoginBtn.waitFor({ state: 'visible', timeout: 15000 });
    await this.emailLoginBtn.click({ force: true });

    // Wait for the headlessui login dialog wrapper to open
    await this.page.locator('[id^="headlessui-dialog"][role="dialog"]')
      .waitFor({ state: 'visible', timeout: 15000 });
    console.log('[Login] Email login dialog opened');
  }

  async fillCredentials(email, password) {
    await this.emailInput.waitFor({ state: 'visible', timeout: 15000 });
    await this.emailInput.fill(email);
    await this.page.waitForTimeout(300);
    await this.passwordInput.fill(password);
  }

  async submitCredentials() {
    await this.loginBtn.click();
    await this.page.waitForTimeout(2000);
  }

  /**
   * Wait for the OTP screen, then fill it using the pre-loaded YOPmail session.
   * Pass the session returned by preloadYopmail() (called BEFORE submitCredentials).
   */
  async handleOTP(session) {
    const otpScreenReady = await this._waitForOTPScreen(25000);
    if (!otpScreenReady) {
      console.log('[OTP] No OTP screen — auto-login detected');
      if (session) await session.browser.close().catch(() => {});
      return;
    }

    console.log('[OTP] OTP screen visible — reading from YOPmail…');
    const otp = session ? await readOTPFromSession(session) : null;

    if (otp) {
      await this._fillOTPBoxes(otp);
    } else {
      console.log('[OTP] Could not read OTP automatically');
    }
  }

  async waitForLoginDone() {
    await this.dialog.waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
    await this.page.waitForTimeout(2000);
    console.log('[Login] Logged in successfully');
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /** Actively wait for and close the Wafilife promo popup. */
  async _closePromoPopup() {
    const promoDialog = this.page.locator('div[role="dialog"][aria-label="/"]');
    const closeBtn    = promoDialog.locator('button').first();

    for (let i = 0; i < 5; i++) {
      try {
        const promoVisible = await promoDialog.isVisible({ timeout: 2000 }).catch(() => false);
        if (!promoVisible) {
          console.log('[Popup] Promo not visible — continuing');
          return;
        }

        const btnVisible = await closeBtn.isVisible({ timeout: 2000 }).catch(() => false);
        if (btnVisible) {
          await closeBtn.click();
          await this.page.waitForTimeout(800);
          const stillOpen = await promoDialog.isVisible({ timeout: 1000 }).catch(() => false);
          if (!stillOpen) {
            console.log('[Popup] Promo dismissed');
            return;
          }
        }
      } catch { /* keep trying */ }
      await this.page.waitForTimeout(1000);
    }
    console.log('[Popup] Could not dismiss promo — proceeding anyway');
  }

  /** Poll until the OTP screen (4 single-char inputs) appears or dialog closes. */
  async _waitForOTPScreen(maxMs = 25000) {
    console.log('[OTP] Waiting for OTP screen…');
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      const dialogVisible = await this.dialog.isVisible({ timeout: 1000 }).catch(() => false);
      if (!dialogVisible) {
        console.log('[OTP] Dialog closed — auto-login');
        return false;
      }

      for (const loc of [
        this.dialog.getByRole('textbox'),
        this.dialog.getByRole('spinbutton'),
        this.dialog.locator('input[maxlength="1"]'),
        this.dialog.locator('input:not([type="hidden"])'),
      ]) {
        if ((await loc.count().catch(() => 0)) >= 4) {
          console.log('[OTP] OTP screen found');
          return true;
        }
      }
      await this.page.waitForTimeout(800);
    }
    console.log('[OTP] _waitForOTPScreen timed out');
    return false;
  }

  /** Fill the 4 OTP digit boxes and click সাবমিট. */
  async _fillOTPBoxes(otp) {
    console.log(`[OTP] Filling OTP: ${otp}`);
    if (!(await this.dialog.isVisible({ timeout: 2000 }).catch(() => false))) {
      console.log('[OTP] Dialog closed before fill — skipping');
      return;
    }

    let boxes = null;
    for (const loc of [
      this.dialog.getByRole('textbox'),
      this.dialog.getByRole('spinbutton'),
      this.dialog.locator('input[maxlength="1"]'),
      this.dialog.locator('input:not([type="hidden"])'),
    ]) {
      if ((await loc.count().catch(() => 0)) >= 4) { boxes = loc; break; }
    }

    if (!boxes) { console.log('[OTP] OTP boxes not found'); return; }

    for (let i = 0; i < otp.length; i++) {
      await boxes.nth(i).fill(otp[i]);
      await this.page.waitForTimeout(150);
    }

    const submitVisible = await this.submitBtn.isVisible({ timeout: 5000 }).catch(() => false);
    if (submitVisible) {
      await this.submitBtn.click();
      console.log('[OTP] সাবমিট clicked');
    } else {
      console.log('[OTP] সাবমিট not visible');
    }
  }
}

module.exports = { LoginPage };
