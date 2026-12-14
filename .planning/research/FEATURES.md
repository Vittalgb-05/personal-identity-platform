# Feature Research

**Domain:** Consent-Based Digital Identity Self-Assessment & Privacy Checkup
**Researched:** 2026-12-14
**Confidence:** HIGH (grounded in live ecosystem analysis of HIBP, Mozilla Monitor, Google Privacy Checkup, 1Password Watchtower, Bitwarden Vault Health, Apple Safety Check, and India DPDP Act 2023 / 2025 Rules)

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist in any digital identity or credential checkup tool. Missing these makes the product feel incomplete or untrustworthy.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Explicit Consent & Ownership Verification (Email OTP)** | Users expect proof that a breach lookup tool won't let strangers look up their email; regulators (DPDP Act) require affirmative, informed consent. | LOW | Simulated OTP in dev (logged/shown in UI) with clear DPDP-aligned itemized consent notice before any check runs. |
| **Email Breach Lookup (HIBP-style)** | Core expectation of any identity checkup (popularized by HIBP and Mozilla Monitor); users want to know *which* services leaked their email and *what* data types were exposed. | MEDIUM | Module A (`credentials/`): Mock/test HIBP adapter by default for offline dev/demo, with optional live API toggle. |
| **Zero-Knowledge Password Exposure Check (k-Anonymity)** | Users will not type a password into a web app unless they know the raw password never leaves their device. | MEDIUM | Module A (`credentials/`): Client-side SHA-1 hashing, sending only the 5-character hash prefix to HIBP Pwned Passwords (or mock adapter). |
| **Client-Side Password Strength Evaluation** | Standard in modern password managers and checkups (e.g., zxcvbn-style entropy/pattern scoring). | LOW | Module A (`credentials/`): Runs 100% locally in browser; evaluates length, dictionary/keyboard patterns, and crack-time class without network transmission. |
| **Password Reuse Risk Flagging** | Reused passwords turn a single breach into a multi-account takeover; Bitwarden Vault Health and 1Password Watchtower make this a baseline check. | LOW | Module A (`credentials/`): Self-reported or local-comparison reuse check without storing plaintext secrets. |
| **Structured Personal Privacy Self-Assessment** | Users expect a guided checkup covering public visibility of PII (name, phone, DOB, username reuse), similar to Google Privacy Checkup. | LOW | Module B (`privacy/`): Guided questionnaire assessing public visibility and predictability of personal identifiers. |
| **Actionable, Plain-Language Remediation Guidance** | Knowing "you were breached" without "what to do next" creates anxiety without value (Mozilla Monitor's core value-add over raw HIBP). | MEDIUM | Module C (`report/`): Prioritized steps answering *what is exposed*, *why it matters*, and *what to do first*. |
| **Guided Multi-Step Wizard UI** | Users get overwhelmed by security dashboards; a linear wizard (Consent → Credentials → Privacy → Report) reduces drop-off. | MEDIUM | Frontend shell: 4-step guided flow with progress indicator and clear module boundaries. |
| **Report Export (JSON & Printable/PDF)** | Users want to save or print their action plan, and technical evaluators/auditors expect machine-readable output. | LOW | Module C (`report/`): Browser print stylesheet / PDF export + downloadable standardized JSON report. |

### Differentiators (Competitive Advantage)

Features that set Personal Identity Platform apart from generic breach checkers, password managers, and static privacy checklists.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Strict Three-Tier Evidence Separation** | Unlike tools that lump confirmed leaks and vague guesses into a single "risk score," every finding is strictly tagged as `verified_exposure`, `security_weakness`, or `potential_privacy_risk` — eliminating false alarms and building user trust. | MEDIUM | Enforced in Module C (`risk-engine/`) standardized JSON schema and surfaced visually in the report UI. |
| **High-Risk PII Combination Detection** | Individual public attributes (e.g., name alone) are low risk, but combinations (e.g., public phone + DOB + reused username) enable SIM-swap, social engineering, and doxxing. | MEDIUM | Module B (`privacy/`): Deterministic rule engine flagging dangerous attribute combinations across self-reported answers. |
| **Local Profile Photo EXIF/Location Metadata Inspection** | Most consumer privacy checkups ignore image metadata leaks; inspecting local photo EXIF (GPS coordinates, camera model, timestamp) surfaces hidden physical-location risks without uploading photos or using facial recognition. | MEDIUM | Module B (`privacy/`): Client-side EXIF parser; zero server image upload, zero biometric/facial processing. |
| **DPDP Act-Aligned Consent & Ephemeral Privacy-by-Design** | Purpose-built for India's DPDP Act (full enforcement May 13, 2027): standalone itemized notice (Rule 3), explicit purpose limitation, easy consent withdrawal/session reset, zero raw password storage, and ephemeral in-memory state. | LOW | Cross-cutting: Consent step + backend in-memory session lifecycle + explicit data-erasure/reset button. |
| **Transparent Methodology & Limitation Disclosures** | Builds credibility by explicitly stating what the tool *cannot* prove: absence from breach datasets ≠ guaranteed safety, self-reported scores depend on user accuracy, and severity ratings are practical guidance, not statistical probabilities. | LOW | Module C (`report/`): Dedicated methodology & limitations section embedded in both UI and exported reports. |
| **Deterministic, Auditable Severity Engine** | Replaces opaque AI/black-box scoring with transparent, rule-based `Critical` / `High` / `Medium` / `Low` ratings tied directly to evidence tier + impact. | MEDIUM | Module C (`risk-engine/`): Clean TypeScript ruleset aggregating Module A + Module B outputs into a unified schema. |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem appealing on the surface but violate safety, legal, consent, or prototype-scope boundaries.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Unverified Third-Party Email/Phone Lookups** | "Let me check if my friend/boss/partner was breached." | Enables stalking, harassment, and unauthorized profiling; violates consent-first architecture and DPDP Act principles. | Require email ownership verification (OTP) before running any breach lookup. |
| **Raw Password Storage or Server-Side Password Checking** | "Simpler to just send the password to the backend to check strength and HIBP." | Creates catastrophic liability if logs or memory are inspected; violates zero-knowledge security hygiene. | Run strength evaluation 100% client-side and use SHA-1 5-char prefix k-anonymity for HIBP. |
| **Dark Web Scraping / Social Media Crawling** | "Automatically scan Instagram, LinkedIn, and dark web forums for my data." | Fragile, violates platform ToS, blurs legal boundaries, and introduces massive scope creep for a 3-member prototype. | Use structured self-assessment (Module B) + curated HIBP breach adapters (Module A). |
| **Facial Recognition on Uploaded Photos** | "Find where my face appears online." | High biometric privacy risk (Sensitive Personal Data), heavy ML infra, and massive false-positive potential. | Inspect only local EXIF/GPS/device metadata in-browser (no facial recognition, no server upload). |
| **Automated External Account Modifications** | "Automatically change my passwords or delete my accounts on breached sites." | Requires storing user credentials/OAuth tokens for third-party sites, creating an enormous attack surface and brittle integrations. | Provide prioritized, step-by-step plain-language remediation instructions the user executes themselves. |
| **Single Opaque "0–100 Identity Score"** | "Gamify privacy with one simple number." | Conflates confirmed breaches (`verified_exposure`) with hypothetical risks (`potential_privacy_risk`), causing either panic or false reassurance. | Present tiered findings (`Critical`/`High`/`Medium`/`Low`) grouped strictly by the three evidence tiers. |

## Feature Dependencies

```
[Explicit Consent & OTP Verification]
    ├──requires──> [DPDP-Aligned Itemized Notice & Session Reset]
    └──enables───> [Module A: Email Breach Check (HIBP Adapter)]

[Module A: Credentials Assessment]
    ├── [Email Breach Check] ──────────────────────┐
    ├── [k-Anonymity Password Exposure Check] ─────┼──feeds──> [Module C: Standardized Findings Schema]
    ├── [Client-Side Password Strength Check] ─────┤
    └── [Password Reuse Risk Flagging] ────────────┘

[Module B: Privacy Assessment]
    ├── [Public PII Visibility Questionnaire] ─────┐
    ├── [High-Risk Attribute Combination Rules] ───┼──feeds──> [Module C: Standardized Findings Schema]
    └── [Local Photo EXIF/GPS Inspection] ─────────┘

[Module C: Standardized Findings Schema]
    └──requires──> [Deterministic Severity Rules Engine]
                       └──produces──> [Prioritized Identity Protection Report]
                                          ├──enhances──> [JSON & Printable/PDF Export]
                                          └──includes──> [Methodology & Limitation Disclosures]
```

### Dependency Notes

- **Module A (`credentials/`) & Module B (`privacy/`) depend on Consent:** Breach lookups must be gated behind explicit consent and OTP verification; Module B self-assessment should also sit behind the consent boundary for DPDP compliance.
- **Module C (`risk-engine/` & `report/`) depends on the Standardized Findings Schema:** Member 1 and Member 2 must emit findings conforming to the shared TypeScript interface (including the strict 3-tier evidence tag) before Member 3 can aggregate, score, and render the final report.
- **Parallel Development Enabler:** Defining the shared TypeScript findings schema early allows Member 1 (`credentials/`), Member 2 (`privacy/`), and Member 3 (`risk-engine/` & `report/`) to build and test independently using mock fixtures.

## MVP Definition

### Launch With (v1 — Internship Prototype Scope)

Minimum viable product — validates the consent-first, three-tier evidence architecture across all 3 team modules.

- [ ] **DPDP-Aligned Consent & Simulated Dev OTP** — Gates breach checks with itemized notice and zero-friction local testing.
- [ ] **Module A (`credentials/`):** Mock/test HIBP email breach adapter (with optional live toggle), client-side SHA-1 k-anonymity password check, local password strength evaluator, and password reuse flagger.
- [ ] **Module B (`privacy/`):** Structured PII visibility questionnaire, deterministic high-risk attribute combination rules, and local client-side EXIF/GPS metadata inspector.
- [ ] **Module C (`risk-engine/` & `report/`):** Shared TypeScript findings schema with strict 3-tier tagging, deterministic severity engine (`Critical`/`High`/`Medium`/`Low`), plain-language prioritized report, and transparent limitation disclosures.
- [ ] **4-Step Guided Wizard UI + Exports:** Consent → Module A → Module B → Report, with JSON download and print/PDF view.

### Add After Validation (v1.x)

Features to add once the core 3-module pipeline and schema are verified end-to-end.

- [ ] **Real SMTP / Email OTP Delivery Adapter** — Swap dev OTP display for real email delivery when deploying beyond local demo.
- [ ] **Live HIBP API Key Configuration & Rate-Limit Caching** — Productionize the optional live HIBP toggle with proper backoff/caching.
- [ ] **Interactive Remediation Checklist State** — Allow users to check off completed actions in-session and see projected risk reduction.

### Future Consideration (v2+)

Features to defer beyond the prototype.

- [ ] **Multi-Email Batch Assessment** — Check multiple personal/legacy email addresses in one session (requires careful rate-limiting and OTP per address).
- [ ] **DPDP Consent Manager Integration** — Integrate with India's registered Consent Manager ecosystem (framework active Nov 2026, full obligations May 2027) if deployed as a persistent service.
- [ ] **Localized Indian Language Reports** — Translate plain-language remediation steps into regional languages (DPDP Act Rule 3 encourages accessible language options).

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Strict 3-Tier Evidence Tagging & Shared Schema | HIGH | LOW | P1 |
| DPDP-Aligned Consent & Dev OTP Gate | HIGH | LOW | P1 |
| Email Breach Check (Mock + Optional Live HIBP) | HIGH | MEDIUM | P1 |
| Client-Side Password Strength + k-Anonymity Check | HIGH | MEDIUM | P1 |
| Password Reuse Flagging | HIGH | LOW | P1 |
| PII Visibility Questionnaire + Combination Rules | HIGH | MEDIUM | P1 |
| Local Photo EXIF/GPS Metadata Inspector | MEDIUM | MEDIUM | P1 |
| Deterministic Severity Engine & Plain-Language Report | HIGH | MEDIUM | P1 |
| Guided 4-Step Wizard UI + JSON/Print Export | HIGH | MEDIUM | P1 |
| Methodology & Limitation Disclosures | MEDIUM | LOW | P1 |
| Interactive Remediation Checklist (In-Session) | MEDIUM | LOW | P2 |
| Real SMTP OTP & Live HIBP Caching | MEDIUM | MEDIUM | P2 |
| Multi-Email Batch Check & Localization | LOW | HIGH | P3 |

## Competitor Feature Analysis

| Feature | Have I Been Pwned (HIBP) | Mozilla Monitor | Bitwarden / 1Password Watchtower | Google Privacy Checkup | Personal Identity Platform (Our Approach) |
|---------|--------------------------|-----------------|----------------------------------|------------------------|-------------------------------------------|
| **Email Breach Lookup** | Yes (core database) | Yes (powered by HIBP) | Yes (vault URLs/emails) | Dark Web Report (Google-only) | **Yes** — mock/test adapter + optional live HIBP, gated by OTP consent |
| **Zero-Knowledge Password Check** | Yes (5-char SHA-1 k-anonymity) | No (email-centric) | Yes (vault-integrated) | Yes (Chrome Password Checkup) | **Yes** — client-side SHA-1 prefix + local strength check, zero storage |
| **Self-Reported PII & Combination Risk** | No | No (broker scan is paid/US-focused) | No | Partial (Google account settings only) | **Yes** — structured questionnaire + high-risk PII combination detection |
| **Photo EXIF / Location Risk Check** | No | No | No | No | **Yes** — local browser EXIF/GPS inspection, no upload, no facial recognition |
| **Strict 3-Tier Evidence Separation** | No (breaches only) | No (breaches + broker listings) | No (credential health only) | No (settings audit only) | **Yes** — `verified_exposure`, `security_weakness`, `potential_privacy_risk` |
| **DPDP Act-Aligned Ephemeral Consent** | Partial (subscription verify) | Account-based (persistent) | Account-based (persistent vault) | Account-based (Google ecosystem) | **Yes** — standalone Rule 3-style notice, OTP gate, ephemeral in-memory state |

## Sources

- [Have I Been Pwned (HIBP) — Pwned Passwords & k-Anonymity Model](https://haveibeenpwned.com/Passwords)
- [Mozilla Monitor — Breach Monitoring & Remediation Guides](https://monitor.mozilla.org/)
- [1Password Watchtower — Credential & 2FA Health Auditing](https://1password.com/features/watchtower)
- [Bitwarden Vault Health Reports](https://bitwarden.com/help/vault-health-reports/)
- [Google Privacy Checkup & Security Checkup](https://myaccount.google.com/privacycheckup)
- [Apple Safety Check — Granular Access & Sharing Audit](https://support.apple.com/guide/personal-safety/safety-check-ips2aad835e1/web)
- [India Digital Personal Data Protection (DPDP) Act, 2023 & DPDP Rules (Nov 2025; full fiduciary enforcement May 13, 2027)](https://www.meity.gov.in/)

---
*Feature research for: Consent-Based Digital Identity Self-Assessment*
*Researched: 2026-12-14*
