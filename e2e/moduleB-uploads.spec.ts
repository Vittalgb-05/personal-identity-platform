import path from 'node:path';
import { expect, test } from '@playwright/test';

const PDF_FIXTURE = path.resolve('tests/fixtures/synthetic-resume.pdf');
const PHOTO_FIXTURE = path.resolve('tests/fixtures/synthetic-photo.jpg');

test('End-to-end live browser demo including 4B, 4C, and 4D file uploads & downloads', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/');

  // Step 1: Overview -> Consent & OTP
  await page.getByRole('button', { name: /Start Security Assessment/i }).click();
  await page.getByRole('button', { name: /Demo Exposed Email/i }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Accept & Send Verification OTP/i }).click();
  await expect(page.getByText('123456', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /1-Click Fill & Verify/i }).click();
  await expect(page.getByText(/Module A: Credential Security Center/i)).toBeVisible();
  await page.getByText('Offline Mock Adapter (DEMO DATA)').click();
  await page.getByRole('button', { name: /Test Weak\/Pwned Sample/i }).click();
  await expect(page.getByText(/Client-Side Strength \(zxcvbn-ts\)/i)).toBeVisible();
  await page.getByRole('button', { name: /Run Credential Security Check/i }).click();
  await expect(page.getByText('CloudCart Marketplace', { exact: true })).toBeVisible();

  // Step 4: Module B Privacy Intelligence Center
  await page.getByRole('button', { name: /Continue to Privacy Assessment/i }).click();

  // 4B: Personal Data Scanner (PDF upload + confirm/dismiss)
  await page.getByRole('tab', { name: /Personal Data Scanner/i }).click();
  await page.setInputFiles('input[type="file"]', PDF_FIXTURE);
  await expect(page.getByText('d******@example.com', { exact: true })).toBeVisible({ timeout: 15_000 });
  const confirmButtons = page.getByRole('button', { name: /^Confirm$/i });
  await confirmButtons.first().click();
  const dismissButtons = page.getByRole('button', { name: /^Dismiss$/i });
  await dismissButtons.nth(1).click();

  // 4C: Document Metadata Scanner (PDF upload + strip + verify + download)
  await page.getByRole('tab', { name: /Document Metadata/i }).click();
  await page.setInputFiles('input[type="file"]', PDF_FIXTURE);
  await expect(page.getByText('Demo Candidate')).toBeVisible();
  await page.getByRole('button', { name: /Strip Metadata & Verify/i }).click();
  await expect(page.getByText(/Verified: Re-opened exported document/i)).toBeVisible();

  const [docDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Download Cleaned PDF/i }).click(),
  ]);
  expect(docDownload.suggestedFilename()).toContain('-clean.pdf');

  // 4D: Photo Privacy Center (JPEG upload + EXIF/GPS + strip + verify + download)
  await page.getByRole('tab', { name: /Photo Privacy Center/i }).click();
  await page.setInputFiles('input[type="file"]', PHOTO_FIXTURE);
  await expect(page.getByText(/DemoCam PixelTest/i)).toBeVisible();
  await expect(page.getByText(/Embedded GPS Detected/i)).toBeVisible();
  await page.getByRole('button', { name: /Reveal Local GPS Coordinates/i }).click();
  await expect(page.getByText(/12\.971/i)).toBeVisible();

  await page.getByRole('button', { name: /Download Clean Photo \(EXIF & GPS Stripped\)/i }).click();
  await expect(
    page.getByText(/Verified: Post-export exifr scan confirmed 0 EXIF and 0 GPS tags remain/i)
  ).toBeVisible();

  const [photoDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Save Clean Image/i }).click(),
  ]);
  expect(photoDownload.suggestedFilename()).toContain('-clean.jpg');

  // Sync Module B -> Module C Report -> Verify Findings & Cleanup
  await page.getByRole('button', { name: /Run \/ Sync Privacy Intelligence/i }).click();
  await page.getByRole('button', { name: /Continue to Risk Analysis/i }).click();
  await expect(page.getByText(/passed canonical Zod schema validation/i)).toBeVisible();

  await page.getByRole('button', { name: 'Protection Report', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Identity Protection Report/i })).toBeVisible();

  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Download JSON/i }).click(),
  ]);
  expect(jsonDownload.suggestedFilename()).toMatch(/identity-protection-report-.*\.json/);

  // Clear Session & Erase My Data
  await page.getByRole('button', { name: /Clear Session & Erase My Data/i }).click();
  await page.getByRole('button', { name: /Yes, Erase Everything/i }).click();
  await expect(page.getByText(/0 \/ 3 Core Stages Completed/i)).toBeVisible();

  expect(consoleErrors).toEqual([]);
});
