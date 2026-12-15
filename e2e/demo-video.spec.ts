import path from 'node:path';
import { expect, test } from '@playwright/test';

const PDF_FIXTURE = path.resolve('tests/fixtures/synthetic-resume.pdf');
const PHOTO_FIXTURE = path.resolve('tests/fixtures/synthetic-photo.jpg');

test.use({
  viewport: { width: 1440, height: 900 },
  video: { mode: 'on', size: { width: 1440, height: 900 } },
  launchOptions: { slowMo: 450 },
});

test('2-Minute Full Feature Demo Walkthrough Video', async ({ page }) => {
  test.setTimeout(180_000);

  // 1. Overview Dashboard (Initial State) (~6s)
  await page.goto('/');
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'smooth' }));
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // 2. Consent & OTP Verification (~10s)
  await page.getByRole('button', { name: /Start Security Assessment/i }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Demo Exposed Email/i }).click();
  await page.getByRole('checkbox').check();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Accept & Send Verification OTP/i }).click();
  await expect(page.getByText('123456', { exact: true })).toBeVisible();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /1-Click Fill & Verify/i }).click();
  await expect(page.getByText(/Module A: Credential Security Center/i)).toBeVisible();
  await page.waitForTimeout(2000);

  // 3. Overview Progress Check (~4s)
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Credential Security', exact: true }).click();

  // 4. Module A: Credential Security (~16s)
  await page.getByText('Offline Mock Adapter (DEMO DATA)').click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Test Weak\/Pwned Sample/i }).click();
  await expect(page.getByText(/Client-Side Strength \(zxcvbn-ts\)/i)).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByText(/Self-Reported Reuse/i).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Run Credential Security Check/i }).click();
  await expect(page.getByText('CloudCart Marketplace', { exact: true })).toBeVisible();
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo({ top: 550, behavior: 'smooth' }));
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // 5. Module B: Privacy Intelligence Center
  await page.getByRole('button', { name: /Continue to Privacy Assessment/i }).click();
  await page.waitForTimeout(2000);

  // 5A. Personal Data Scanner (PDF Upload + Confirm/Dismiss) (~12s)
  await page.getByRole('tab', { name: /Personal Data Scanner/i }).click();
  await page.waitForTimeout(1500);
  await page.setInputFiles('input[type="file"]', PDF_FIXTURE);
  await expect(page.getByText('d******@example.com', { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /^Confirm$/i }).first().click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /^Dismiss$/i }).nth(1).click();
  await page.waitForTimeout(2500);

  // 5B. Document Metadata Scanner (PDF Inspect + Strip + Verify) (~12s)
  await page.getByRole('tab', { name: /Document Metadata/i }).click();
  await page.waitForTimeout(1500);
  await page.setInputFiles('input[type="file"]', PDF_FIXTURE);
  await expect(page.getByText('Demo Candidate')).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Strip Metadata & Verify/i }).click();
  await expect(page.getByText(/Verified: Re-opened exported document/i)).toBeVisible();
  await page.waitForTimeout(3000);

  // 5C. Photo Privacy Center (JPEG Inspect + GPS + Strip + Verify) (~14s)
  await page.getByRole('tab', { name: /Photo Privacy Center/i }).click();
  await page.waitForTimeout(1500);
  await page.setInputFiles('input[type="file"]', PHOTO_FIXTURE);
  await expect(page.getByText(/DemoCam PixelTest/i)).toBeVisible();
  await page.waitForTimeout(2000);
  await page.getByRole('button', { name: /Reveal Local GPS Coordinates/i }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Download Clean Photo \(EXIF & GPS Stripped\)/i }).click();
  await expect(
    page.getByText(/Verified: Post-export exifr scan confirmed 0 EXIF and 0 GPS tags remain/i)
  ).toBeVisible();
  await page.waitForTimeout(3000);

  // 5D. Username Footprint Analyzer (~8s)
  await page.getByRole('tab', { name: /Username Footprint/i }).click();
  await page.waitForTimeout(1500);
  await page.getByPlaceholder('e.g. user_2005').fill('user_2005');
  await page.getByRole('button', { name: 'Reddit' }).click();
  await page.getByRole('button', { name: /Add & Analyze Reuse/i }).click();
  await page.waitForTimeout(3000);

  // 5E. Personal Privacy Audit (~8s)
  await page.getByRole('tab', { name: /Privacy Audit/i }).click();
  await page.waitForTimeout(1500);
  await page.getByLabel('Public Phone Number').selectOption('public');
  await page.getByLabel('Date of Birth Visibility').selectOption('public');
  await page.getByRole('button', { name: /Save Audit & Update Privacy Findings/i }).click();
  await page.waitForTimeout(2500);

  // 5F. Privacy Overview & Breach Correlation (~10s)
  await page.getByRole('tab', { name: /Privacy Overview/i }).click();
  await page.waitForTimeout(3000);
  await page.getByRole('tab', { name: /Breach Correlation/i }).click();
  await page.waitForTimeout(2000);
  await page.evaluate(() => window.scrollTo({ top: 350, behavior: 'smooth' }));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // 5G. Privacy Action Center (~8s)
  await page.getByRole('tab', { name: /Action Center/i }).click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Mark Completed/i }).first().click();
  await page.waitForTimeout(2000);
  await page.getByLabel('Filter actions by status').selectOption('completed');
  await page.waitForTimeout(2000);
  await page.getByLabel('Filter actions by status').selectOption('all');

  // 6. Module C: Risk Analysis + Filters (~10s)
  await page.getByRole('button', { name: /Continue to Risk Analysis/i }).click();
  await expect(page.getByText(/passed canonical Zod schema validation/i)).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByLabel('Filter by evidence tier').selectOption('verified_exposure');
  await page.waitForTimeout(2000);
  await page.getByLabel('Filter by evidence tier').selectOption('all');
  await page.waitForTimeout(2000);

  // 7. Final Protection Report + Download JSON (~12s)
  await page.getByRole('button', { name: 'Protection Report', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Identity Protection Report/i })).toBeVisible();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Download JSON/i }).click();
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'smooth' }));
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.scrollTo({ top: 1100, behavior: 'smooth' }));
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));

  // 8. Settings & Session Cleanup (~8s)
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /Clear Session & Erase My Data/i }).first().click();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Yes, Erase Everything/i }).click();
  await expect(page.getByText(/0 \/ 3 Core Stages Completed/i)).toBeVisible();
  await page.waitForTimeout(2500);
});
