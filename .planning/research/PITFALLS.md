# Pitfalls Research

**Domain:** Consent-based digital identity self-assessment prototype (HIBP breach/k-anonymity checking, client-side EXIF inspection, privacy self-assessment, deterministic risk scoring, DPDP Act compliance)
**Researched:** 2026-12-14
**Confidence:** HIGH

## Critical Pitfalls

### Pitfall 1: HIBP k-Anonymity Implementation & Padding Mistakes

**What goes wrong:**
Three distinct failure modes occur when implementing Have I Been Pwned (HIBP) Pwned Passwords k-anonymity (`/range/{5-char-prefix}`):
1. **False positives from `Add-Padding: true`:** When `Add-Padding: true` is sent (to prevent passive TLS packet-length side-channel analysis), HIBP pads every response to 800–1,000 lines with randomly generated hash suffixes that have an occurrence count of `0`. Naive string-matching that checks `responseText.includes(suffix)` without parsing `:count > 0` treats synthetic padding entries as real breaches.
2. **Broken suffix matching:** HIBP returns uppercase hexadecimal SHA-1 suffixes (`[35 hex chars]:[count]`). Comparing against a lowercase Web Crypto SHA-1 digest without `.toUpperCase()` produces 100% false negatives ("password is safe!").
3. **Missing `User-Agent` or server-side proxying:** Omitting the mandatory `User-Agent` header causes `403 Forbidden`, while proxying the password or full SHA-1 hash through the Express backend violates zero-transmission guarantees.

**Why it happens:**
Developers test with unpadded responses or hardcoded mock strings, forget that Web Crypto `crypto.subtle.digest('SHA-1', ...)` outputs raw bytes that are usually formatted as lowercase hex, or treat `Add-Padding` as a transparent network flag rather than a payload-format change.

**How to avoid:**
- Perform SHA-1 hashing and suffix comparison **100% in the browser** using `crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))`.
- Convert the 20-byte digest to **uppercase** hex, send only `hash.slice(0, 5)` to `https://api.pwnedpasswords.com/range/${prefix}` with headers `Add-Padding: true` and a descriptive `User-Agent` (note: browsers restrict setting `User-Agent` in `fetch()`—if calling directly from browser, verify CORS/header behavior; if using a thin stateless backend proxy for the 5-char prefix only, attach `User-Agent` there and never log the prefix).
- Parse each line on `\r?\n` and `:`, explicitly requiring `parseInt(count, 10) > 0` before flagging a match.
- Write unit tests using known compromised passwords (e.g., `password123`) AND synthetic `0`-count padding lines to verify zero-count entries are ignored.

**Warning signs:**
- Every checked password returns "not pwned" (case mismatch or `403` swallowed as empty).
- Random strong passwords intermittently report as "pwned with 0 occurrences".
- Network tab shows a 40-character hash or plaintext password in any request payload.

**Phase to address:**
Phase covering Module A (`credentials/`) password k-anonymity & HIBP adapter.

---

### Pitfall 2: Accidental Raw Password Logging, Persistence, or Cross-Step Retention

**What goes wrong:**
Even when developers intend "zero raw password storage," the plaintext password leaks into one of four places:
1. **Express request/error logs:** Sending the password to the backend for strength scoring (`zxcvbn`) or hashing, where middleware (`morgan`, `console.log(req.body)`, error serializers) writes it to stdout/files.
2. **Browser storage persistence:** Storing the wizard's form state in `localStorage` or `sessionStorage` so users don't lose progress on refresh—which writes the plaintext password to disk.
3. **React state / Context retention:** Keeping `password` in top-level wizard state across Steps 1–4, making it visible in React DevTools and included if the user exports the assessment JSON.
4. **Live keystroke API leaks:** Calling HIBP on every `onChange` keystroke instead of on explicit submit/blur, leaking partial password prefixes over the network.

**Why it happens:**
Convenience patterns in React/Express prototypes (global wizard context, auto-persisting form state, shared backend validation endpoints) conflict with strict ephemeral credential handling.

**How to avoid:**
- Run password strength evaluation (`zxcvbn` or custom entropy/pattern checks) and SHA-1 hashing **exclusively client-side** inside a local component state/ref.
- Clear the plaintext password state immediately after deriving the boolean/count findings (`isBreached`, `breachCount`, `strengthScore`, `reuseFlag`), **before** advancing to Module B or storing anything in shared wizard state.
- Never allow the standardized findings JSON schema to contain a `password` or `hash` field—only derived findings (`security_weakness` / `verified_exposure`).
- Trigger k-anonymity checks only on explicit user action (button click / form submit), never on every keystroke.

**Warning signs:**
- Backend `/api/credentials/*` route accepts a `password` field in its TypeScript request type.
- `JSON.stringify(wizardState)` or exported report JSON contains any user-entered secret.
- Refreshing the browser on Step 3 still shows the password input populated from storage.

**Phase to address:**
Foundation / Schema Contract phase (forbid secret fields in shared types) and Module A (`credentials/`) implementation phase.

---

### Pitfall 3: Evidence-Tier Mixing & False-Negative Overconfidence

**What goes wrong:**
The platform's core value is strictly separating `verified_exposure`, `security_weakness`, and `potential_privacy_risk`. Projects in this domain routinely break this trust in three ways:
1. **Blended risk scores:** Module C (`risk-engine/`) averages or sums all findings into a single "Privacy Score: 64/100" without separating confirmed breaches from self-reported guesses, causing users to either panic over unverified self-reports or ignore real breaches buried in noise.
2. **Mock-mode / empty-result illusions:** Showing a green "0 Breaches Found — Your Identity Is Safe!" banner when HIBP returns empty (or worse, when running in offline mock mode), directly violating the requirement to disclose dataset limitations.
3. **Cross-module schema drift:** In a 3-member split (`credentials/`, `privacy/`, `risk-engine/`), Member 1 and Member 2 emit slightly different finding shapes or invent ad-hoc severity/category labels, forcing Member 3 to guess or silently drop findings.

**Why it happens:**
Without a locked, shared TypeScript contract before parallel module development begins, each developer optimizes for their own UI step, and scoring logic gets improvised late in integration.

**How to avoid:**
- Define and freeze the canonical **Finding Schema** (discriminated union or strict enum for `evidenceTier: 'verified_exposure' | 'security_weakness' | 'potential_privacy_risk'`, `severity: 'Critical' | 'High' | 'Medium' | 'Low'`, `sourceModule`, `explanation`, `remediationSteps`) in Phase 1 before Module A/B coding starts.
- Group the Module C report and severity rules explicitly by evidence tier—never display a `potential_privacy_risk` as a confirmed compromise, and never let `potential_privacy_risk` alone trigger a "Confirmed Breach" alert.
- Badge the data source clearly in the report (`Mock HIBP Dataset` vs `Live HIBP API`) and include mandatory transparency disclaimers: absence from breach datasets does not guarantee safety, and self-reported scores reflect user input accuracy.

**Warning signs:**
- Report UI shows a single undifferentiated list of findings without tier badges.
- Severity rules assign `Critical` to a self-reported "I might reuse usernames" without a verified exposure.
- Member 3 has `if (finding.type === ... || finding.category === ...)` adapter hacks to normalize Module A and Module B outputs.

**Phase to address:**
Phase 1 (Shared Finding Schema & Contract) and Module C (`risk-engine/` + `report/`) phase.

---

### Pitfall 4: EXIF Parsing Blind Spots, Stored/DOM XSS, and Facial-Recognition Scope Creep

**What goes wrong:**
Client-side profile photo inspection fails in four domain-specific ways:
1. **HEIC/PNG/WebP silent failures:** Smartphones (especially iOS) default to HEIC (an ISOBMFF container, not JPEG `FFE1` APP1). Naive JPEG-only EXIF parsers silently return `{}` for HEIC or stripped PNGs, falsely reassuring users that "no GPS or device metadata was found."
2. **XSS via crafted EXIF strings:** EXIF tags (`ImageDescription`, `Artist`, `Copyright`, `Make`, `Model`) accept arbitrary strings. An attacker can embed `<script>` or HTML payloads via `exiftool`; rendering raw metadata into HTML or unescaped DOM sinks triggers XSS.
3. **Main-thread browser freeze:** Malformed IFD pointer loops or huge 50MB RAW/image files parsed synchronously lock the React UI thread.
4. **Scope creep / accidental upload:** Uploading the photo to the Express backend to run `exiftool` or adding face-detection/landmark libraries violates the "local EXIF/location metadata only, no facial recognition, no unnecessary server retention" boundary.

**Why it happens:**
Developers pick lightweight legacy JPEG-only libraries (`exif-js`, unmaintained since 2017) or reach for backend `multer` uploads when browser HEIC parsing seems tricky.

**How to avoid:**
- Use a modern, actively maintained client-side parser such as **`exifr`** (supports JPEG, TIFF, HEIC/HEIF, PNG, WebP, and selective tag parsing like `{ gps: true, exif: true }`) executed inside a **try/catch** (and ideally a Web Worker for large files) with a strict file-size cap (e.g., 10–15 MB).
- Explicitly report unsupported/unparseable formats as `"Unable to inspect metadata for this file format"` rather than `"No metadata found"`.
- Treat all extracted EXIF strings as untrusted input: render strictly via React text interpolation (`{value}`), never `dangerouslySetInnerHTML`, and truncate overly long tag strings.
- Never upload the profile photo to the Express backend; revoke `URL.createObjectURL()` immediately after inspection.

**Warning signs:**
- `package.json` includes `exif-js` (legacy, JPEG-only) or `face-api.js` / `@vladmandic/human` / `multer` for photo uploads.
- Uploading an iPhone `.heic` photo reports "0 metadata tags" without warning.
- Report UI uses `innerHTML` or `dangerouslySetInnerHTML` for metadata previews.

**Phase to address:**
Module B (`privacy/`) EXIF inspection implementation phase.

---

### Pitfall 5: OTP Verification Abuse & Dev-Mode Leakage

**What goes wrong:**
Because the prototype uses simulated dev OTPs (logged/shown in UI) alongside a real verification gate to prevent unauthorized third-party email lookups, two major vulnerabilities emerge:
1. **Dev-OTP leakage into production/live mode:** Returning `{ otp: "123456" }` in the `/api/otp/send` HTTP response unconditionally—or leaving a "dev bypass" active when live mode is toggled—allows anyone to verify any arbitrary email address without owning it.
2. **Brute-force & enumeration on `/verify`:** Rate-limiting only `/send` (or rate-limiting only by `req.ip` which is trivially spoofed via `X-Forwarded-For`) allows an attacker to brute-force a 6-digit OTP on `/verify` or enumerate which emails have active sessions via distinct error messages.

**Why it happens:**
Prototype convenience ("let's just return the OTP in the JSON so the frontend can show a toast in dev") gets wired into the main API contract instead of an isolated dev-only channel.

**How to avoid:**
- Gate simulated OTP display strictly behind an explicit server-side environment flag (`DEV_SIMULATE_OTP=true` / `NODE_ENV !== 'production'`), and **never** include the OTP code in production API responses.
- Bind every OTP server-side to `(email, sessionId, expiresAt, attemptsRemaining)` using a cryptographically random 6-digit code (`crypto.randomInt(100000, 1000000)`), a short TTL (3–5 minutes), and **immediate invalidation after 3–5 failed verification attempts**.
- Rate-limit **both** `/send` and `/verify` using a composite key (`email + IP`), returning uniform generic error messages (`"Invalid or expired verification code"`).
- Issue a short-lived, signed/opaque verification token bound to the verified email so Module A's breach-check endpoint refuses unverified emails.

**Warning signs:**
- `/api/otp/verify` does not increment a failure counter or invalidate the code after 5 wrong guesses.
- `/api/breach-check` accepts any `email` parameter without checking a server-side verified-session token.
- Frontend reads `response.data.debugOtp` without checking an explicit dev-mode banner/state.

**Phase to address:**
Consent & OTP Verification phase (before Module A live breach checking).

---

### Pitfall 6: DPDP Act (Effective 13 May 2027) Consent & Ephemeral-State Gaps

**What goes wrong:**
Even an ephemeral prototype can fail DPDP Act alignment (Chapter II Data Fiduciary obligations & Section 5 Consent Notice) in subtle ways:
1. **Bundled / vague consent:** Using a single generic "I agree to terms" checkbox instead of an unbundled, itemized Consent Notice explaining *what* personal data is processed (email for OTP + breach check, self-reported attributes, local photo metadata), *why*, and *how* to withdraw consent.
2. **Zombie in-memory state & missing withdrawal:** Keeping verified emails, OTPs, and assessment results in an unpurged Express `Map<sessionId, Data>` with no TTL or "Withdraw Consent & Erase Data" button—causing both a memory leak and retention after purpose completion.
3. **Grievance & DPO contact omission:** Failing to surface a clear grievance/contact point and DPBI complaint rights in the consent notice.

**Why it happens:**
Developers treat "we don't have a database" as "we are automatically DPDP-compliant," overlooking that in-memory server state, HTTP access logs, and UI consent flows are still regulated processing activities.

**How to avoid:**
- Implement Step 1 (Consent) as a genuine Section 5-aligned **Consent Notice**: itemized data categories, explicit purpose limitation, right to withdraw & erase, and grievance contact details, with consent recorded with a timestamp before any OTP or assessment step unlocks.
- Enforce **strict TTLs** (e.g., 15–30 minutes auto-expiry via periodic sweep) on all in-memory Express session/OTP/report Maps, plus an explicit **"Clear Session & Erase My Data"** action available at any step that wipes both server memory and React state.
- Strip email addresses and PII from Express HTTP request logs (`morgan`/custom logger redaction).

**Warning signs:**
- Step 1 is just a "Start Assessment" button or a single unmarked checkbox.
- Express server holds `sessions = new Map()` with no `expiresAt` cleanup interval and no `DELETE /api/session` endpoint.
- Clicking "Start Over" only resets React router state while leaving the user's email and findings in server memory.

**Phase to address:**
Consent & Privacy-by-Design Foundation phase, verified again in the Wizard UI & Report Export phase.

---

## Technical Debt Patterns

Shortcuts that seem reasonable in a 3-member internship prototype but create major integration or security problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Storing wizard state in `localStorage` | Survives page refresh during dev | Persists sensitive PII/secrets to disk, violating DPDP minimal retention | **Never** for passwords; only acceptable for non-sensitive UI step if explicitly cleared on exit |
| Returning `otp` in `/api/otp/send` JSON | Fast UI testing without email server | Complete bypass of third-party lookup protection if left in demo/prod | **Only** when strictly gated behind `NODE_ENV === 'development'` with visible dev badge |
| Skipping shared TypeScript schema package | Member 1 & 2 can code immediately | Module C breaks during integration; evidence tiers get mixed or dropped | **Never** — define shared `Finding` types in Phase 1 |
| Inline `console.log(req.body)` for debugging | Quick API troubleshooting | Leaks user emails, OTPs, or attributes into terminal/log files | **Only** during local debugging; must be removed/redacted before phase completion |
| Hardcoding `Add-Padding` off in HIBP calls | Simpler line parsing | Exposes password prefix bucket size via TLS packet-length side channel | **Never** — `Add-Padding: true` + `count > 0` filter is ~5 lines of code |

## Integration Gotchas

Common mistakes when connecting to external services and across team modules.

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| **HIBP Pwned Passwords API** | Forgetting `Add-Padding: true`, or forgetting to ignore `0`-count padding lines; lowercase hex comparison | Hash SHA-1 locally, uppercase hex, send 5-char prefix with `Add-Padding: true`, parse `suffix:count` and require `count > 0` |
| **HIBP Breached Account v3 API** | Exposing `hibp-api-key` in Vite `VITE_*` env vars (leaks key to browser!), or ignoring `429 Retry-After` rate limits | Keep HIBP v3 API key strictly on Express backend; implement mock adapter fallback + `429` backoff handling |
| **Browser EXIF Inspection** | Using legacy `exif-js` (breaks on HEIC/PNG) or rendering raw EXIF strings into HTML | Use `exifr` in try/catch with file-size cap; render strings via React `{text}` escaping; explicitly warn on unsupported formats |
| **3-Member Module Integration** | Member 1 (`credentials/`) and Member 2 (`privacy/`) returning raw UI strings instead of structured findings | All modules emit the standardized `Finding[]` JSON contract; Module C (`risk-engine/`) owns all severity calculation and report prose |
| **PDF / Print Export** | Using `window.print()` without `@media print` CSS, clipping wizard sidebars/buttons or hiding collapsed accordions | Add dedicated `@media print` stylesheet that hides navigation/wizard chrome and expands all remediation sections cleanly |

## Performance Traps

Patterns that work during small tests but fail in real demos or edge cases.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Synchronous EXIF parsing on large photos | Browser tab freezes for 2–5s when user drops a 25MB DSLR/iPhone photo | Enforce file-size limit (e.g., 15MB), use `exifr` selective tag mode (`{ gps: true, exif: true }`), or offload to a Web Worker | Any photo > 10MB or malformed TIFF/IFD file |
| Live HIBP API call on every password keystroke | UI lag, `429` rate-limiting, and leaking partial prefixes | Debounce local strength check; run HIBP k-anonymity fetch **only** on explicit button click / submit | Typing a 16-character password triggers 16 network requests |
| Unbounded in-memory Express `Map` for sessions/OTPs | Memory usage grows indefinitely over long-running demos | Implement periodic TTL sweep (`setInterval` every 5 min) + max-session cap | Long-running server or automated test loops |

## Security Mistakes

Domain-specific security issues beyond general web security.

| Mistake | Risk | Prevention |
|---------|------|------------|
| **Unverified email lookup** | Anyone can check if a target person's email is in breaches (stalkerware/doxxing risk) | Require server-verified OTP token bound to that exact `email` before `/api/breach-check` executes |
| **Stored/DOM XSS via EXIF tags** | Crafted image metadata (`ImageDescription="<script>..."`) executes JS in user's browser | Never use `dangerouslySetInnerHTML`; treat all EXIF values as untrusted strings |
| **HIBP API key in Vite frontend** | Paid HIBP v3 key extracted from JS bundle in 10 seconds | Proxy live HIBP v3 requests through Express backend; read key only from server `process.env` |
| **OTP brute-force via IP header spoofing** | Attacker rotates `X-Forwarded-For` to guess 6-digit OTPs | Rate-limit by `email` + `IP`, and **invalidate OTP after 3–5 failed attempts** |
| **Exported JSON containing secrets** | User shares "Identity Report JSON" for support and leaks their password or OTP | Validate exported JSON schema so only findings, tiers, and remediation appear—never raw inputs/secrets |

## UX Pitfalls

Common user experience mistakes in identity self-assessment tools.

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| **Alarmist "CRITICAL BREACH" on self-reported risks** | User panics over a `potential_privacy_risk` (e.g., public birth year) as if their account was hacked | Visually separate the 3 evidence tiers with distinct badges, colors, and plain-language explanations ("Confirmed Breach" vs "Hygiene Weakness" vs "Potential Exposure") |
| **"0 Breaches = You Are 100% Safe" messaging** | False sense of security; ignores unindexed breaches, phishing, or mock-mode limitations | Explicitly state: *"No breaches found in this dataset—this reduces known risk but does not guarantee safety"* + show `Mock` vs `Live` badge |
| **Jargon-heavy remediation ("Enable MFA & rotate SHA-1")** | Non-technical users abandon the report without taking action | Module C report must answer: **What is exposed**, **Why it matters**, and **What to do first** in plain language |
| **No "Erase My Data" exit hatch** | Privacy-conscious users feel trapped after entering their email/photo metadata | Provide a persistent "Clear & Exit" button that wipes server session + local state with confirmation |

## "Looks Done But Isn't" Checklist

- [ ] **HIBP k-Anonymity:** Sends only 5-char uppercase SHA-1 prefix + `Add-Padding: true`, and **ignores `0`-count padding entries** — verify with unit test containing a synthetic `0`-count match.
- [ ] **Zero Raw Password Storage:** Password never leaves the browser, never enters Express logs, never enters `localStorage`, and is cleared from React state immediately after Module A evaluation — verify in Network tab + Application Storage tab.
- [ ] **OTP Verification Gate:** `/api/breach-check` rejects unverified emails, and `/api/otp/verify` locks/invalidates the OTP after 3–5 failed attempts — verify with negative integration tests.
- [ ] **EXIF Inspection:** Handles JPEG and HEIC/PNG gracefully without crashing, escapes all metadata strings, and never uploads the photo to the server — verify with a real smartphone photo + an XSS-tagged test JPEG.
- [ ] **Evidence-Tier Separation:** Every finding from Module A & B has a valid `evidenceTier` (`verified_exposure`, `security_weakness`, `potential_privacy_risk`), and Module C never conflates them — verify via schema validation on report export.
- [ ] **DPDP Consent & Erasure:** Step 1 presents an itemized Section 5 Consent Notice, and "Clear Session" deletes in-memory backend state — verify by calling `GET /api/report` after `DELETE /api/session` and confirming `404`.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| **Module A/B schema mismatch discovered during integration** | MEDIUM | Introduce a strict TypeScript `Finding` schema in `shared/` and add thin mapper functions in Module A/B before Module C consumes them |
| **Raw password found in Express/React state** | LOW | Remove backend password endpoint, move hashing/strength check to browser component, clear state on step transition, scrub any dev logs |
| **EXIF parser fails on HEIC demo photos** | LOW | Swap legacy parser for `exifr`, wrap in try/catch, and display explicit unsupported-format notice |
| **HIBP live API rate-limits (`429`) during live demo** | LOW | Automatically fall back to mock HIBP adapter with a visible `"Live API rate-limited — showing mock dataset"` banner |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Evidence-tier mixing & 3-member schema drift | Phase 1: Shared Schema & Architecture | TypeScript compiler + runtime schema validation rejects any finding missing a valid `evidenceTier` |
| DPDP consent notice & ephemeral state TTL | Phase 2: Consent & Session Foundation | Manual walkthrough of itemized Section 5 notice + automated test for TTL expiry and `DELETE /api/session` |
| OTP abuse & dev-mode leakage | Phase 2: Consent & OTP Verification | Integration test verifying 5 failed OTP attempts invalidate code + breach endpoint rejects unverified email |
| HIBP k-anonymity padding/case bugs & password leakage | Phase 3: Module A (`credentials/`) | Unit tests for `count === 0` padding filtering + Network/Storage audit confirming zero password transmission |
| EXIF XSS, HEIC blind spots & facial-recognition scope creep | Phase 4: Module B (`privacy/`) | Test with XSS-injected EXIF tag + HEIC photo; confirm zero image upload requests in Network tab |
| False-negative overconfidence & print/export leaks | Phase 5: Module C (`risk-engine/` & `report/`) + Wizard | Print preview check + JSON export audit confirming disclaimers, tier grouping, and zero secrets |

## Sources

- Have I Been Pwned Pwned Passwords API documentation & Cloudflare k-anonymity padding analysis (`Add-Padding: true`, 800–1,000 padded entries with `0` count, mandatory `User-Agent`).
- OWASP / browser EXIF metadata security advisories (Stored/DOM XSS via EXIF tags, malformed IFD DoS, HEIC ISOBMFF container differences).
- India Digital Personal Data Protection (DPDP) Act, 2023 & DPDP Rules, 2025 phased enforcement timeline (Data Fiduciary obligations, Section 5 Consent Notice, retention/erasure effective 13 May 2027).
- OWASP Authentication / OTP security best practices (composite rate limiting, verification endpoint throttling, automatic code invalidation, enumeration prevention).

---
*Pitfalls research for: Personal Identity Platform (consent-based digital identity self-assessment prototype)*
*Researched: 2026-12-14*
