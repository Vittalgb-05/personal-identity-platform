# Requirements: Personal Identity Platform

**Defined:** 2026-12-14
**Core Value:** Every finding is strictly classified into one of three evidence tiers (`verified_exposure`, `security_weakness`, or `potential_privacy_risk`) so users get an honest, consent-based, actionable protection plan with zero raw password storage and zero false alarms.

## v1 Requirements

Requirements for the initial 3-member internship prototype release. Each maps to roadmap phases.

### Consent, Session & Guided Wizard

- [ ] **CONS-01**: User must review and explicitly accept an itemized DPDP-aligned Consent Notice (purpose, data categories, ephemeral retention, withdrawal) before starting the assessment
- [ ] **CONS-02**: User can verify email ownership via a simulated dev OTP (displayed/logged in dev mode with attempt lockout and rate limiting) before any breach lookup runs
- [ ] **CONS-03**: User is guided through a 4-step linear wizard (Consent → Module A → Module B → Module C Report) with clear step progress
- [ ] **CONS-04**: User can click "Clear Session & Erase My Data" at any time to purge ephemeral in-memory session state and reset the wizard

### Module A — Email & Password Security (`credentials/`)

- [ ] **CRED-01**: User can check a verified email address against breach records using a default Mock HIBP adapter or an optional Live HIBP API toggle
- [ ] **CRED-02**: User can check password exposure via client-side Web Crypto SHA-1 k-anonymity (transmitting only the 5-character uppercase hash prefix and filtering `Add-Padding: true` `0`-count entries)
- [ ] **CRED-03**: User receives client-side password strength feedback (`@zxcvbn-ts/core`) without raw passwords ever leaving the browser or persisting in storage
- [ ] **CRED-04**: User can flag password reuse across accounts (`security_weakness`) without entering or storing plaintext passwords across steps
- [ ] **CRED-05**: Module A emits standardized `Finding` records strictly tagged as `verified_exposure` (breaches/k-anonymity matches) or `security_weakness` (weak/reused passwords)

### Module B — Personal Info & Privacy Assessment (`privacy/`)

- [ ] **PRIV-01**: User can complete a structured self-assessment questionnaire on public visibility of name, phone number, date of birth, and reused/predictable usernames
- [ ] **PRIV-02**: System detects and flags high-risk public PII combinations (e.g., public phone + DOB + reused username) via deterministic combination rules
- [ ] **PRIV-03**: User can inspect a local profile photo in-browser (`exifr`) for sensitive EXIF/GPS/device metadata without uploading the photo or using facial recognition
- [ ] **PRIV-04**: Module B emits standardized `Finding` records strictly tagged as `potential_privacy_risk` with XSS-safe metadata rendering

### Module C — Risk Engine & Identity Protection Report (`risk-engine/` & `report/`)

- [ ] **RISK-01**: Risk engine validates and aggregates Module A and Module B findings against the canonical `shared/` Zod schema, rejecting untagged or malformed findings
- [ ] **RISK-02**: Risk engine enforces strict three-tier evidence separation (`verified_exposure`, `security_weakness`, `potential_privacy_risk`) without blending tiers into a single opaque score
- [ ] **RISK-03**: Risk engine applies deterministic severity rules (`Critical`, `High`, `Medium`, `Low`) and deduplicates/prioritizes findings
- [ ] **REPT-01**: User sees a plain-language Identity Protection Report answering what is exposed/at risk, why it matters, and what to do first, grouped by evidence tier
- [ ] **REPT-02**: Report displays transparent methodology & limitation disclosures (breach absence ≠ guaranteed safety, self-reporting dependency, practical guidance vs probability) and a `Mock` vs `Live` dataset badge
- [ ] **REPT-03**: User can download the standardized findings and prioritized action plan as a secret-free JSON file
- [ ] **REPT-04**: User can print or save the Identity Protection Report as a clean PDF using `@media print` styling

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Production Delivery & UX Enhancements

- **PROD-01**: Real SMTP / email OTP delivery adapter replacing simulated dev OTP
- **PROD-02**: Live HIBP API key management with rate-limit backoff and response caching
- **UX-01**: Interactive in-session remediation checklist allowing users to mark actions done and see updated priority status
- **UX-02**: Multi-email batch assessment in a single verified session
- **LOCL-01**: Regional language localization for plain-language remediation guidance (DPDP Rule 3 accessibility)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Enterprise identity management (IAM) | Strictly focused on individual self-assessment |
| Dark web scraping or social media crawling | Violates consent-first boundaries, platform ToS, and prototype scope |
| Unverified third-party email/phone lookups | Enables stalking/harassment; email OTP verification is mandatory |
| Raw password storage or server-side password transmission | Violates zero-knowledge security hygiene and DPDP data minimization |
| Facial recognition on uploaded profile photos | High biometric privacy risk; only local EXIF/location metadata is inspected |
| Automated external account modifications | Requires storing third-party credentials/tokens; prototype provides user-executed guidance |
| Single opaque "0–100" risk score | Conflates confirmed breaches with self-reported risks, violating strict three-tier separation |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CONS-01 | Phase 1 | Pending |
| CONS-02 | Phase 1 | Pending |
| CONS-03 | Phase 1 | Pending |
| CONS-04 | Phase 1 | Pending |
| CRED-01 | Phase 2 | Pending |
| CRED-02 | Phase 2 | Pending |
| CRED-03 | Phase 2 | Pending |
| CRED-04 | Phase 2 | Pending |
| CRED-05 | Phase 2 | Pending |
| PRIV-01 | Phase 3 | Pending |
| PRIV-02 | Phase 3 | Pending |
| PRIV-03 | Phase 3 | Pending |
| PRIV-04 | Phase 3 | Pending |
| RISK-01 | Phase 4 | Pending |
| RISK-02 | Phase 4 | Pending |
| RISK-03 | Phase 4 | Pending |
| REPT-01 | Phase 4 | Pending |
| REPT-02 | Phase 4 | Pending |
| REPT-03 | Phase 4 | Pending |
| REPT-04 | Phase 4 | Pending |

**Coverage:**
- v1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0

---
*Requirements defined: 2026-12-14*
*Last updated: 2026-12-14 after roadmap creation*
