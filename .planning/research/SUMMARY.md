# Project Research Summary

**Project:** Personal Identity Platform
**Domain:** Consent-Based Digital Identity Self-Assessment Prototype (Privacy-by-Design Web Application)
**Researched:** 2026-12-14
**Confidence:** HIGH

## Executive Summary

Personal Identity Platform is a consent-based, privacy-by-design digital identity self-assessment prototype built for a 3-member team (`credentials/`, `privacy/`, `risk-engine/` + `report/`). Experts build tools in this category as lightweight, ephemeral web applications that keep sensitive inputs (raw passwords, profile photos) strictly inside the browser while gating any external breach lookups behind explicit, itemized consent and email ownership verification. Unlike generic breach checkers or opaque "0–100" security scores, the platform's core value proposition is **strict three-tier evidence separation**—distinguishing `verified_exposure` (confirmed breaches / k-anonymity matches) from `security_weakness` (weak or reused passwords) and `potential_privacy_risk` (self-reported PII visibility and local photo EXIF metadata).

The recommended approach pairs a **Vite 8 + React 19 + TypeScript 7 + Tailwind CSS v4** frontend with a thin **Node.js 24 + Express 5 + Zod v4** backend using an **in-memory `Map` + `node:crypto`** for ephemeral OTP/session state (zero database persistence, aligned with India's DPDP Act data-minimization principles). Client-side **Web Crypto API (`SHA-1`)** and **`@zxcvbn-ts/core`** handle password k-anonymity (5-char uppercase prefix only) and strength evaluation without raw passwords ever leaving the browser, while **`exifr`** inspects local photo GPS/camera metadata in-browser without image uploads or facial recognition. Locking a shared `Finding` TypeScript/Zod contract in `shared/` during Phase 1 allows all three team members to build and test their modules in parallel.

The primary risks are architectural and compliance-oriented rather than algorithmic: (1) **accidental secret leakage** via backend password endpoints, `localStorage`, or unpurged Express logs/sessions; (2) **HIBP k-anonymity implementation bugs** (failing to uppercase SHA-1 hex or failing to filter `0`-count padding lines when `Add-Padding: true` is enabled); (3) **evidence-tier mixing and false-negative reassurance** ("0 breaches = 100% safe"); and (4) **OTP/consent bypasses** in dev mode or unescaped EXIF strings causing DOM XSS. Mitigating these requires freezing the `Finding` schema first, enforcing zero-secret boundaries in TypeScript types, gating simulated dev OTPs behind explicit environment flags, and running a dedicated end-to-end privacy audit before completion.

## Key Findings

### Recommended Stack

A unified TypeScript monorepo/workspace (`shared/`, `credentials/`, `privacy/`, `risk-engine/`, `report/`, `app/`) lets all three team members share compile-time and runtime Zod contracts with zero database or heavy infrastructure overhead. See [STACK.md](file:///C:/Projects/personal-identity-platform/.planning/research/STACK.md) for exact versions and compatibility notes.

**Core technologies:**
- **Node.js (`24.13.1`) + Express (`5.3.0`)**: Backend API host — native `fetch`, `node:crypto`, and Express 5 native async error handling without boilerplate.
- **TypeScript (`7.0.2`) + Zod (`4.6.7`)**: Shared contract enforcement — compile-time types and runtime schema validation (`z.email()`, `error.issues`) across all 3 modules.
- **React (`19.3.1`) + Vite (`8.4.2`) + Tailwind CSS (`4.3.5`)**: 4-step guided wizard UI — zero-config `@tailwindcss/vite` styling plus native `@media print` PDF export.
- **Web Crypto API + `@zxcvbn-ts/core` (`4.3.0`)**: Client-side Module A credential checks — computes SHA-1 5-char prefixes and password strength locally (~70–90 KB gzipped vs ~350–400 KB legacy `zxcvbn`).
- **`exifr` (`7.1.3`)**: Client-side Module B photo metadata — partial binary header parsing (~1 ms/file) supporting JPEG, HEIC, PNG, and WebP with zero server upload.
- **`node:crypto` + in-memory `Map`**: Ephemeral OTP & session store — TTL-evicted state with zero DB/Redis setup, satisfying DPDP Act minimal retention.

### Expected Features

The feature landscape balances baseline user trust expectations (OTP-gated breach checks, zero-knowledge password checks, plain-language remediation) against clear differentiators and strict scope boundaries. See [FEATURES.md](file:///C:/Projects/personal-identity-platform/.planning/research/FEATURES.md) for the full prioritization matrix.

**Must have (table stakes):**
- **Explicit Consent & Email OTP Verification** — gates breach lookups against unauthorized third-party queries and satisfies DPDP notice requirements.
- **Email Breach Lookup (Mock + Optional Live HIBP)** — default offline mock adapter for reliable team demos, with optional live HIBP toggle.
- **Zero-Knowledge Password Check + Local Strength + Reuse Flagging** — 5-char SHA-1 k-anonymity + client-side `@zxcvbn-ts` + reuse risk check.
- **Structured PII Self-Assessment & Guided 4-Step Wizard** — linear flow (Consent → Module A → Module B → Report) with JSON and printable/PDF export.
- **Actionable Plain-Language Remediation** — prioritized steps explaining *what is exposed*, *why it matters*, and *what to do first*.

**Should have (competitive differentiators):**
- **Strict Three-Tier Evidence Separation** — `verified_exposure`, `security_weakness`, and `potential_privacy_risk` never conflated into a single opaque score.
- **High-Risk PII Combination Detection** — deterministic rules flagging dangerous public attribute combinations (e.g., phone + DOB + reused username).
- **Local Profile Photo EXIF/GPS Inspection** — surfaces location/device metadata risks locally without uploading photos or running facial recognition.
- **DPDP Act-Aligned Consent & Ephemeral Erasure** — itemized Section 5-style notice, TTL session expiry, and instant "Clear Session & Erase My Data" action.
- **Transparent Methodology & Limitation Disclosures** — explicit statement of mock-vs-live dataset bounds and self-reporting limits.

**Defer (v2+):**
- **Real SMTP OTP Delivery & Live HIBP Caching** — swap simulated dev OTP for production email delivery after core validation.
- **Interactive Remediation Checklist State, Multi-Email Batch Checks & Regional Language Localization** — post-prototype enhancements.

### Architecture Approach

The system uses a modular monolith organized by team ownership (`credentials/`, `privacy/`, `risk-engine/`, `report/`) coordinated by a frozen `shared/` contract and a thin `app/` shell (4-step `WizardShell` + Express server). Sensitive operations—password hashing, strength scoring, and EXIF parsing—execute strictly in the browser, while Express enforces OTP-verified consent sessions and proxies/mocks HIBP requests. See [ARCHITECTURE.md](file:///C:/Projects/personal-identity-platform/.planning/research/ARCHITECTURE.md) for data-flow diagrams and interface definitions.

**Major components:**
1. **`shared/`**: Canonical `Finding`, `EvidenceTier`, `Severity`, `ConsentSession`, and `ProtectionReport` TypeScript/Zod schemas.
2. **`app/` (Shell & Consent Guard)**: 4-step wizard state machine, DPDP Consent Notice UI, and Express in-memory `sessionStore` with TTL sweep.
3. **`credentials/` (Member 1 — Module A)**: OTP verification service, `HibpAdapter` (Mock/Live), Web Crypto SHA-1 k-anonymity, `@zxcvbn-ts/core`, and reuse flagging.
4. **`privacy/` (Member 2 — Module B)**: Public PII visibility questionnaire, deterministic `combinationRules.ts`, and `exifr` local photo metadata inspector.
5. **`risk-engine/` & `report/` (Member 3 — Module C)**: Strict 3-tier validator, deterministic `Critical`/`High`/`Medium`/`Low` severity engine, plain-language report UI, disclaimers, and JSON/print export.

### Critical Pitfalls

1. **HIBP k-Anonymity Padding & Case Bugs** — `Add-Padding: true` returns `0`-count synthetic suffixes and uppercase hex; always uppercase Web Crypto SHA-1 digests, filter `parseInt(count, 10) > 0`, and never send raw passwords or 40-char hashes to the backend.
2. **Accidental Raw Password Persistence or Logging** — never store wizard state in `localStorage`, never send `password` to Express, forbid secret fields in `Finding` / export schemas, and clear local password state immediately upon Module A completion.
3. **Evidence-Tier Mixing & False-Negative Overconfidence** — never blend tiers into a single 0–100 score or display "0 breaches = 100% safe"; enforce `EvidenceTier` at compile/runtime and badge `Mock` vs `Live` data sources clearly.
4. **EXIF Blind Spots (HEIC/PNG), XSS & Scope Creep** — use `exifr` (not legacy `exif-js`) with a file-size cap and try/catch, report unsupported formats honestly, render all EXIF strings via React text escaping (never `dangerouslySetInnerHTML`), and never upload photos or add facial recognition.
5. **OTP Abuse, Dev-Mode Leakage & Zombie Session State** — gate simulated OTP display strictly behind `DEV_SIMULATE_OTP` / non-production env flags, invalidate OTPs after 3–5 failed attempts, bind breach lookups to verified `(email, sessionId)` tokens, and implement TTL cleanup + `DELETE /api/session`.

See [PITFALLS.md](file:///C:/Projects/personal-identity-platform/.planning/research/PITFALLS.md) for the full "Looks Done But Isn't" verification checklist.

## Implications for Roadmap

Based on module dependencies, 3-member parallelization, and pitfall-to-phase mapping, a **5-phase** roadmap is recommended:

### Phase 1: Shared Contract, Workspace & Consent/Session Foundation
**Rationale:** Locking `shared/` schemas and building the DPDP-aligned Consent Gate + OTP/session guard first unblocks Members 1, 2, and 3 to develop in parallel without schema drift or unauthorized lookup gaps.
**Delivers:** Workspace layout (`shared/`, `app/`), frozen `Finding`/`ProtectionReport`/`ConsentSession` TypeScript + Zod v4 schemas, 4-step `WizardShell`, DPDP Section 5 Consent Notice UI, dev-gated OTP service (with attempt lockout), and Express `sessionStore` with TTL sweep + `DELETE /api/session`.
**Addresses:** Explicit Consent & OTP Verification, DPDP Act-Aligned Consent & Ephemeral Privacy-by-Design, Guided Multi-Step Wizard shell.
**Avoids:** Evidence-tier mixing & 3-member schema drift, OTP abuse & dev-mode leakage, DPDP consent & zombie state gaps, secret fields in shared types.

### Phase 2: Module A — Credentials & Breach Assessment (`credentials/`)
**Rationale:** Depends on Phase 1's `ConsentSession` guard and `shared/` `Finding` contract. Can be executed by Member 1 in parallel with Phase 3.
**Delivers:** `HibpAdapter` (`MockHibpAdapter` default + `LiveHibpAdapter` toggle), `/api/credentials/*` Express routes, client-side Web Crypto SHA-1 k-anonymity check (`Add-Padding: true`, `count > 0` filtering), local `@zxcvbn-ts/core` strength evaluator, and password reuse risk flagging emitting `verified_exposure` / `security_weakness` findings.
**Uses:** Web Crypto API, `@zxcvbn-ts/core` + language packs, Express 5, Zod v4.
**Avoids:** HIBP k-anonymity padding/case bugs, raw password logging/persistence/cross-step retention, unverified email lookups.

### Phase 3: Module B — Personal Info & Privacy Self-Assessment (`privacy/`)
**Rationale:** Depends on Phase 1's `shared/` `Finding` contract and `WizardShell`. Independent of Module A, enabling Member 2 to build in parallel with Phase 2.
**Delivers:** Structured public PII visibility questionnaire, deterministic `combinationRules.ts` engine, and local-only `exifr` photo metadata/GPS inspector (with HEIC/PNG support, file-size cap, XSS-safe rendering, zero upload) emitting `potential_privacy_risk` findings.
**Uses:** `exifr`, TypeScript rule functions, React.
**Avoids:** HEIC/PNG silent failures, stored/DOM XSS via crafted EXIF tags, main-thread UI freeze, facial-recognition/upload scope creep.

### Phase 4: Module C — Deterministic Risk Engine & Plain-Language Report (`risk-engine/` + `report/`)
**Rationale:** Aggregates `Finding[]` from Phases 2 and 3 into `ProtectionReport`. Member 3 can build against mock `Finding[]` fixtures during Phases 2–3 and wire live outputs here.
**Delivers:** `risk-engine/` strict 3-tier classifier, deterministic `Critical`/`High`/`Medium`/`Low` severity rules, deduplication/prioritizer, `report/` plain-language "What / Why / Do First" UI grouped by evidence tier, `Mock` vs `Live` dataset badge, methodology/limitation disclaimers, JSON download, and `@media print` PDF export.
**Uses:** Tailwind CSS v4 `print:` variants, `lucide-react`, Zod v4 schema validation.
**Avoids:** Blended 0–100 score / tier mixing, "0 breaches = 100% safe" overconfidence, jargon-heavy remediation, unstyled print exports.

### Phase 5: End-to-End Integration, Privacy Audit & Verification
**Rationale:** Cross-cutting verification of the full 4-step flow against all non-negotiable privacy-by-design invariants before demo/hand-off.
**Delivers:** End-to-end integration tests, browser DevTools Network & Storage audit (confirming zero raw password/photo transmission and zero `localStorage` secret persistence), negative OTP/session tests, XSS-tagged EXIF & HEIC photo verification, and print/JSON export audit.
**Avoids:** "Looks Done But Isn't" integration and security regressions.

### Phase Ordering Rationale

- **Contract-first unblocking:** Freezing `shared/schema/finding.ts` in Phase 1 enables true parallel execution across Phases 2, 3, and 4 (matching the 3-member team split).
- **Security boundary before data collection:** Implementing the DPDP Consent Notice, OTP verification gate, and ephemeral `sessionStore` in Phase 1 guarantees no breach lookup endpoint ever exists without ownership verification.
- **Verification as a dedicated gate:** Isolating the Network/Storage privacy audit and negative security tests in Phase 5 ensures individual module speed never compromises zero-knowledge guarantees.

### Research Flags

Phases likely needing targeted verification during planning:
- **Phase 2 (`credentials/`):** Verify whether live HIBP Pwned Passwords `/range/{prefix}` is best called directly from the browser or proxied statelessly through Express (since browsers restrict setting custom `User-Agent` headers in `fetch()`), and confirm `429 Retry-After` fallback behavior.
- **Phase 3 (`privacy/`):** Validate `exifr` behavior on sample iOS `.heic` files and confirm whether a Web Worker is needed for 10–15 MB demo photos.

Phases with standard patterns (skip `--research-phase`):
- **Phase 1 (`shared/` + `app/`):** Well-documented Express 5 + Zod v4 + in-memory `Map` + `node:crypto` patterns.
- **Phase 4 (`risk-engine/` + `report/`):** Pure TypeScript deterministic rules and standard Tailwind `@media print` + JSON blob export.
- **Phase 5 (Verification):** Standard Vitest integration tests and DevTools privacy checklist audit.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Exact npm package versions, Express 5 native async behavior, Zod v4 syntax, and `exifr`/`@zxcvbn-ts` capabilities verified. |
| Features | HIGH | Grounded in HIBP, Mozilla Monitor, Bitwarden/1Password Watchtower, Google/Apple checkups, and India DPDP Act 2023 / 2025 Rules. |
| Architecture | HIGH | Clear 3-member module split, frozen `Finding` contract, zero-knowledge client boundary, and adapter pattern for offline/live HIBP. |
| Pitfalls | HIGH | Concrete failure modes, `Add-Padding` / case-sensitivity edge cases, EXIF XSS/HEIC traps, and DPDP compliance gaps identified with tests. |

**Overall confidence:** HIGH

### Gaps to Address

- **Live HIBP `User-Agent` vs. Browser CORS:** During Phase 2 planning, confirm whether `api.pwnedpasswords.com/range/{prefix}` accepts browser `fetch()` without a custom `User-Agent` or should be routed through a stateless Express `/api/credentials/pwned-range/:prefix` proxy that strips logs.
- **Demo Fixture Set & Mock Breach Catalog:** During Phase 1/2 planning, agree on a canonical set of mock test emails (e.g., `exposed@example.com`, `safe@example.com`) and mock SHA-1 suffix fixtures so all 3 team members see consistent end-to-end demo scenarios.

## Sources

### Primary (HIGH confidence)
- [STACK.md](file:///C:/Projects/personal-identity-platform/.planning/research/STACK.md) — Verified npm registry versions, Express 5 & Zod v4 specs, Web Crypto API, `exifr`, `@zxcvbn-ts/core`.
- [FEATURES.md](file:///C:/Projects/personal-identity-platform/.planning/research/FEATURES.md) — Ecosystem analysis (HIBP, Mozilla Monitor, 1Password, Bitwarden, Google/Apple Privacy Checkups) and India DPDP Act 2023 / 2025 Rules.
- [ARCHITECTURE.md](file:///C:/Projects/personal-identity-platform/.planning/research/ARCHITECTURE.md) — Modular monolith layout, standardized `Finding` contract, k-anonymity & local EXIF data flows.
- [PITFALLS.md](file:///C:/Projects/personal-identity-platform/.planning/research/PITFALLS.md) — HIBP `Add-Padding` spec, OWASP EXIF/OTP security advisories, DPDP Section 5 & ephemeral-state checklist.

---
*Research completed: 2026-12-14*
*Ready for roadmap: yes*
