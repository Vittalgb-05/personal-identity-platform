# Roadmap: Personal Identity Platform

## Overview

Personal Identity Platform delivers a consent-based digital identity self-assessment prototype organized around a 3-member module split (`credentials/`, `privacy/`, `risk-engine/` + `report/`) coordinated by a frozen `shared/` contract and thin `app/` shell. Users progress through a guided 4-step wizard: accepting an itemized DPDP-aligned consent notice and verifying email ownership via OTP, running zero-knowledge credential and breach checks in Module A, completing a local-only personal info and photo EXIF privacy assessment in Module B, and receiving a strictly separated, plain-language Identity Protection Report in Module C with JSON and print/PDF export.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Shared Contract, Workspace & Consent/Session Foundation** - Establish the workspace, frozen `shared/` Zod schemas, 4-step wizard shell, DPDP consent gate, simulated dev OTP verification, and ephemeral session erasure.
- [ ] **Phase 2: Module A — Credentials & Breach Assessment** - Deliver email breach checks (Mock/Live HIBP), client-side SHA-1 k-anonymity, local password strength scoring, and password reuse flagging in `credentials/`.
- [ ] **Phase 3: Module B — Personal Info & Privacy Assessment** - Deliver the public PII visibility questionnaire, deterministic combination rules, and local-only `exifr` photo metadata inspector in `privacy/`.
- [ ] **Phase 4: Module C — Risk Engine & Identity Protection Report** - Deliver strict 3-tier finding aggregation, deterministic severity rules, plain-language report UI with disclosures, and JSON/print export in `risk-engine/` and `report/`.

## Phase Details

### Phase 1: Shared Contract, Workspace & Consent/Session Foundation
**Goal**: Users can review and accept an itemized DPDP-aligned consent notice, verify their email ownership via simulated dev OTP, navigate a 4-step assessment wizard, and erase their ephemeral session at any time, backed by a frozen `shared/` schema contract.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: CONS-01, CONS-02, CONS-03, CONS-04
**Success Criteria** (what must be TRUE):
  1. User cannot proceed to assessment steps until reviewing and explicitly accepting the itemized DPDP-aligned Consent Notice.
  2. User can request and verify a simulated dev OTP (with attempt lockout and rate limiting) to prove email ownership before any breach lookup runs.
  3. User sees a clear 4-step linear wizard shell (Consent → Module A → Module B → Module C Report) tracking current step progress.
  4. User can click "Clear Session & Erase My Data" at any point to purge in-memory session state and reset the wizard to Step 1.
**Plans**: TBD
**UI hint**: yes

### Phase 2: Module A — Credentials & Breach Assessment
**Goal**: Users can evaluate their verified email and password security without raw passwords ever leaving the browser or persisting in storage, producing strictly tagged `verified_exposure` and `security_weakness` findings.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: CRED-01, CRED-02, CRED-03, CRED-04, CRED-05
**Success Criteria** (what must be TRUE):
  1. User can check their OTP-verified email against breach records using the default Mock HIBP adapter or an optional Live HIBP API toggle.
  2. User can check password exposure via client-side Web Crypto SHA-1 k-anonymity where only the 5-character uppercase hash prefix is transmitted and `0`-count padding entries are filtered out.
  3. User receives real-time client-side password strength feedback (`@zxcvbn-ts/core`) with zero raw password transmission or persistence.
  4. User can flag password reuse across accounts without entering or storing plaintext passwords across wizard steps.
  5. Module A emits standardized `Finding` records strictly tagged as `verified_exposure` or `security_weakness`.
**Plans**: TBD
**UI hint**: yes

### Phase 3: Module B — Personal Info & Privacy Assessment
**Goal**: Users can self-assess public PII visibility, detect high-risk attribute combinations, and inspect a local profile photo for sensitive EXIF/GPS metadata without uploading photos or using facial recognition, producing `potential_privacy_risk` findings.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: PRIV-01, PRIV-02, PRIV-03, PRIV-04
**Success Criteria** (what must be TRUE):
  1. User can complete a structured questionnaire on public visibility of their name, phone number, date of birth, and reused/predictable usernames.
  2. System automatically detects and flags high-risk public PII combinations (such as public phone + DOB + reused username) using deterministic rules.
  3. User can select a local profile photo to inspect EXIF/GPS/device metadata in-browser (`exifr`) without any file upload or facial recognition.
  4. Module B emits standardized `Finding` records strictly tagged as `potential_privacy_risk` with XSS-safe metadata rendering.
**Plans**: TBD
**UI hint**: yes

### Phase 4: Module C — Risk Engine & Identity Protection Report
**Goal**: Users receive a validated, strictly three-tier Identity Protection Report with deterministic severities, plain-language remediation ("what, why, do first"), transparent disclosures, and JSON/PDF exports.
**Mode:** mvp
**Depends on**: Phase 2, Phase 3
**Requirements**: RISK-01, RISK-02, RISK-03, REPT-01, REPT-02, REPT-03, REPT-04
**Success Criteria** (what must be TRUE):
  1. Risk engine validates and aggregates Module A and Module B findings against the canonical `shared/` Zod schema, rejecting untagged or malformed findings while keeping `verified_exposure`, `security_weakness`, and `potential_privacy_risk` strictly separated.
  2. Risk engine applies deterministic `Critical`, `High`, `Medium`, and `Low` severity rules and deduplicates/prioritizes findings without blending tiers into an opaque score.
  3. User sees a plain-language Identity Protection Report grouped by evidence tier explaining what is exposed/at risk, why it matters, and what to do first, along with methodology/limitation disclosures and a `Mock` vs `Live` dataset badge.
  4. User can download the standardized findings and prioritized action plan as a secret-free JSON file.
  5. User can print or save the Identity Protection Report as a clean PDF using `@media print` styling.
**Plans**: TBD
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 (Phases 2 and 3 both depend only on Phase 1 and may be developed in parallel).

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Shared Contract, Workspace & Consent/Session Foundation | 0/TBD | Not started | - |
| 2. Module A — Credentials & Breach Assessment | 0/TBD | Not started | - |
| 3. Module B — Personal Info & Privacy Assessment | 0/TBD | Not started | - |
| 4. Module C — Risk Engine & Identity Protection Report | 0/TBD | Not started | - |
