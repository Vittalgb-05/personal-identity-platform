# Personal Identity Platform

A consent-based, privacy-first **Digital Identity Self-Assessment & Protection** web application. It helps individuals evaluate email and credential exposure, scan local documents and photos for sensitive personal data and metadata, correlate breach intelligence, and generate a prioritized, plain-language **Identity Protection Report**.

---

## Core Design Principles

- **Strict 3-Tier Evidence Separation (No Opaque 0–100 Score):**
  Every finding is validated against a canonical Zod schema (`shared/schemas.ts`) and strictly classified into one of three evidence tiers:
  - `verified_exposure` — Confirmed email breach or SHA-1 k-anonymity password match
  - `security_weakness` — Weak password strength or self-reported password reuse
  - `potential_privacy_risk` — Breach-to-PII correlations, local document PII/metadata, photo EXIF/GPS metadata, declared username reuse, or self-reported exposure
- **Zero Raw Password Storage:** Passwords are hashed and evaluated locally in the browser; only the first 5 characters of the SHA-1 hash are sent for k-anonymity lookup.
- **Local-Only Document & Photo Processing:** Uploaded TXT, CSV, PDF, DOCX files and photographs are processed strictly in browser memory—never uploaded to the backend.
- **Ephemeral In-Memory Sessions:** Session state is held in server RAM (30-minute TTL, zero database persistence) with one-click **Clear Session & Erase My Data**.

---

## Architecture & Modules

```text
personal-identity-platform/
├── shared/          # Canonical TypeScript types & Zod schemas
├── credentials/     # Module A: Email breach adapters (XposedOrNot/HIBP/Mock), Web Crypto SHA-1, zxcvbn-ts
├── privacy/         # Module B: Breach-to-PII correlation, local PII & doc metadata scanners, photo EXIF/GPS, username reuse
├── risk-engine/     # Module C: Zod validation, deduplication, deterministic severity sorting
├── report/          # Module C: Executive report builder, top actions, DPDP Act limitations, JSON/PDF export
├── server/          # Express API with rate limiting, OTP expiration/lockout, and verified-session middleware
├── client/          # React + TypeScript + Vite dark-navy SaaS UI
├── tests/           # Vitest unit & Supertest API integration tests (22 tests)
└── e2e/             # Playwright end-to-end browser tests & demo recording
```

### Key Features
1. **Consent & Email OTP Verification:** Itemized DPDP-aligned consent notice, 6-digit OTP verification (real SMTP via `nodemailer` or `@example.com` demo OTP `123456`), 5-minute TTL, 5-attempt lockout, and 30-second resend cooldown.
2. **Module A — Credential Security Center:** Live email breach lookup via XposedOrNot (or HIBP v3 if `HIBP_API_KEY` is configured) plus an offline `DEMO DATA` mock adapter, client-side `@zxcvbn-ts/core` strength & crack resistance, and SHA-1 k-anonymity (`Add-Padding: true` with `0`-count filtering).
3. **Module B — Advanced Privacy Intelligence Center:**
   - **Breach Correlation Engine:** 5 deterministic rules separating `confirmedFacts` from `inferredContext` and limitations.
   - **Personal Data Scanner:** Local TXT/CSV/PDF/DOCX text extraction (`pdfjs-dist`, `jszip`) with masked PII previews and user Confirm/Dismiss controls.
   - **Document Metadata Scanner:** Local PDF/DOCX property inspection (`pdf-lib`, `jszip`) and verified metadata stripping.
   - **Photo Privacy Center:** Local `exifr` EXIF/GPS inspection and Canvas-based stripping with post-export verification.
   - **Username Footprint Analyzer & Privacy Audit:** Declared cross-platform handle reuse analysis and 4-state visibility audit (`public`, `private`, `not_sure`, `not_applicable`).
   - **Privacy Action Center:** Filterable remediation tracking in ephemeral session state.
4. **Module C — Risk Analysis & Protection Report:** Deduplicated, severity-sorted findings (`Critical`, `High`, `Medium`, `Low`), `Mock` vs `Live` dataset badge, **Download JSON** (secret-free), and **Print / Save PDF**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, `lucide-react`, `@zxcvbn-ts/core`, `exifr`, `pdfjs-dist`, `pdf-lib`, `jszip`, `zod`
- **Backend:** Node.js, Express, TypeScript, `zod`, `nodemailer`, `dotenv`, `cors`
- **Testing:** Vitest, Supertest, Playwright

---

## Local Setup & Commands

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Optional Environment Configuration (`server/.env`)
Copy `server/.env.example` to `server/.env` if you want real SMTP OTP email delivery or a paid HIBP v3 key:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM="Personal Identity Platform <your.email@gmail.com>"
```
*(Without `server/.env`, or when using `@example.com` emails, the app uses simulated dev OTP `123456`.)*

### 3. Run Development Servers
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:4000

### 4. Run Tests & Production Build
```bash
npm test            # Vitest unit + API integration tests
npm run test:e2e    # Playwright end-to-end browser tests (requires dev server running)
npm run build       # TypeScript + Vite production build
```
