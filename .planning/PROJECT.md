# Personal Identity Platform

## What This Is

A consent-based digital identity self-assessment prototype that helps individuals evaluate their personal exposure across online services and receive a prioritized, plain-language Identity Protection Report. Unlike generic breach checkers or privacy guides, it strictly separates verified breach exposures, credential security weaknesses, and self-reported privacy risks, answering what is exposed or at risk, why it matters, and what to do first.

## Core Value

Every finding is strictly classified into one of three evidence tiers (`verified_exposure`, `security_weakness`, or `potential_privacy_risk`) so users get an honest, consent-based, actionable protection plan with zero raw password storage and zero false alarms.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Explicit user consent flow and email ownership verification via OTP before running breach checks
- [ ] Module A (`credentials/` — Member 1): Email breach checking via HIBP test/mock adapters (with optional live API toggle), password exposure check via SHA-1 k-anonymity (5-character hash prefix only), local client-side password strength evaluation, and password reuse risk flagging
- [ ] Module B (`privacy/` — Member 2): Structured self-assessment questionnaire for public visibility of names, phone numbers, dates of birth, and reused/predictable usernames; high-risk attribute combination detection; local profile photo EXIF/location metadata inspection (no facial recognition)
- [ ] Module C (`risk-engine/` and `report/` — Member 3): Standardized JSON schema aggregating Module A and Module B findings, deterministic severity rules (`Critical`, `High`, `Medium`, `Low`), and a prioritized, plain-language Identity Protection Report answering what is exposed, why it matters, and what to do first
- [ ] Guided 4-step wizard UI (Consent → Module A → Module B → Module C Report) with JSON and printable/PDF export
- [ ] Privacy-by-design enforcement: zero raw password storage, ephemeral/in-memory state, minimal data retention aligned with DPDP Act fiduciary obligations (effective 13 May 2027)

### Out of Scope

- Enterprise identity management (IAM) — strictly focused on individual self-assessment
- Dark web scraping or social media crawling — violates consent-first scope and safety boundaries
- Unauthorized third-party lookups — email OTP verification prevents looking up other people
- Automated account modifications — prototype advises the user on remediation without modifying external accounts
- Facial recognition on uploaded profile photos — only local EXIF/location metadata is inspected

## Context

- **Team Structure (3-Member Internship Prototype):**
  - Member 1 (`credentials/`): Email & Password Security (Module A)
  - Member 2 (`privacy/`): Personal Information & Privacy Assessment (Module B)
  - Member 3 (`risk-engine/` and `report/`): Risk Assessment & Report Integration (Module C)
- **Compliance & Limitations:** Aligned with Digital Personal Data Protection (DPDP) Act fiduciary obligations (scheduled to take effect 13 May 2027). The report must transparently acknowledge that absence from a breach dataset does not guarantee safety, privacy risk scores depend on accurate user self-reporting, and severity ratings are practical guidance rather than statistical compromise probabilities.
- **Dev Environment:** Simulated OTP in dev (logged/shown in UI) and mock HIBP adapters with an optional live API toggle so all 3 members can develop and demo offline without paid API keys or SMTP setup.

## Constraints

- **Tech Stack**: Vite + React (TypeScript) frontend + Node/Express (TypeScript) backend with in-memory/ephemeral state — lightweight for an internship prototype.
- **Strict Classification Rule**: Every finding produced anywhere in the platform must be tagged strictly as `verified_exposure`, `security_weakness`, or `potential_privacy_risk`.
- **Zero Raw Password Storage**: Passwords must never be persisted or transmitted in plaintext; k-anonymity checks transmit only the first 5 characters of the SHA-1 hash, and strength evaluation runs locally on the client.
- **Directory Split**: Separate top-level/source directories for Member 1 (`credentials`), Member 2 (`privacy`), and Member 3 (`risk-engine` and `report`).

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Vite + React (TS) + Node/Express | Lightweight, familiar stack with clean TypeScript sharing for the standardized findings JSON schema | — Pending |
| Simulated dev OTP + mock HIBP adapters with optional live toggle | Enables frictionless local development and demoing without external API keys or SMTP | — Pending |
| Guided 4-step wizard (Consent → Module A → Module B → Module C Report) with JSON/print export | Walks users naturally through consent, assessment, and plain-language remediation | — Pending |
| Strict three-tier finding taxonomy (`verified_exposure`, `security_weakness`, `potential_privacy_risk`) | Prevents false alarms and clearly separates confirmed breaches from credential hygiene and self-reported exposure | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-14 after initialization*
