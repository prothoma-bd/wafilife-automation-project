# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Run all tests (headless)
npx playwright test

# Run tests with browser visible
npx playwright test --headed

# Run Playwright UI mode (interactive test runner with trace viewer)
npx playwright test --ui

# Run a single test file
npx playwright test tests/HomePage.spec.js

# Run with Allure reporter output
npx playwright test --reporter=allure-playwright

# View Allure report (after test run)
npx allure serve allure-results
```

## Architecture

This is a Playwright end-to-end test suite for [wafilife.com](https://www.wafilife.com) (Bangladeshi Islamic bookshop). The project uses ES modules (`"type": "module"` in package.json), so all files use `import/export` syntax.

**Single test file:** `tests/HomePage.spec.js` — covers the full user journey: Login → Browse Authors → View Book → Order → Logout.

**Config:** `playwright.config.js` — runs Chromium only (Firefox/WebKit commented out), uses `allure-playwright` reporter alongside the default list reporter, no base URL set.

## Key Wafilife Login Flow

The login flow is non-obvious and has changed from a simple form to a multi-step process:

1. Navigate to `https://www.wafilife.com/signin` (clicking "Sign In" in the header redirects here)
2. Click **"ইমেইল দিয়ে লগইন করুন"** — opens a headlessui `role="dialog"`
3. Fill Email Address + Password → click **"লগইন/রেজিস্টার"**
4. The dialog **stays open** and transforms into a **4-digit OTP screen** (4 separate `<input>` boxes)
   - OTP is sent to the email inbox; read it from Mailinator using the `readOTPFromMailinator(context)` helper
   - Fill each digit into `dialog.getByRole('textbox').nth(i)` in a loop
5. Click **"সাবমিট"** → dialog closes → user is logged in

The OTP check must happen **before** waiting for the dialog to close, not after.

## Test Credentials & OTP

- Email: `wafilife.autoqa@mailinator.com`
- Password: `123456`
- Mailinator inbox: `https://www.mailinator.com/v4/public/inboxes.jsp?to=wafilife.autoqa`
- OTP is always 4 digits; the `readOTPFromMailinator` helper polls up to 8 times with 5s gaps

## Navigation Landmarks (Bengali UI)

| Label | Meaning |
|-------|---------|
| লেখক | Authors |
| অর্ডার করুন | Place Order |
| অর্ডার সম্পন্ন করুন | Complete Order |
| সাবমিট | Submit |
| লগইন/রেজিস্টার | Login/Register |
