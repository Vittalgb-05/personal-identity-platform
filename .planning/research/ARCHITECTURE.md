# Architecture Research

**Domain:** Consent-Based Digital Identity Self-Assessment Platform
**Researched:** 2026-12-14
**Confidence:** HIGH

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                   Browser (Vite + React + TypeScript)                   │
│  4-Step Guided Wizard: Consent ─▶ Module A ─▶ Module B ─▶ Module C      │
├──────────────────┬──────────────────┬──────────────────┬────────────────┤
│  Consent Gate    │  credentials/    │  privacy/        │  report/       │
│  (OTP UI)        │  (Member 1 UI)   │  (Member 2 UI)   │  (Member 3 UI) │
│                  │  • Web Crypto    │  • Questionnaire │  • Plain-lang  │
│                  │    SHA-1         │  • exifr local   │    remediation │
│                  │  • @zxcvbn-ts    │    EXIF/GPS scan │  • JSON/Print  │
└────────┬─────────┴────────┬─────────┴────────┬─────────┴────────┬───────┘
         │                  │ 5-char           │ Sanitized        │
         │ Email + OTP      │ prefix +         │ metadata flags   │
         │                  │ email            │ (NO raw image)   │
┌────────▼──────────────────▼──────────────────▼──────────────────▼───────┐
│                 Node.js + Express (TypeScript) API Host                 │
├──────────────────┬──────────────────┬───────────────────────────────────┤
│  Consent &       │  credentials/    │  privacy/          risk-engine/   │
│  Session Guard   │  (Member 1 API)  │  (Member 2 Logic)  (Member 3)     │
│  • Ephemeral Map │  • HIBP Adapter  │  • Attribute       • Schema Guard │
│  • TTL cleanup   │    (Mock / Live) │    Combination     • Severity     │
│                  │  • Range Proxy   │    Detector          Rules        │
└────────┬─────────┴────────┬─────────┴──────────────────┬────────────────┘
         │                  │                            │
         ▼                  ▼                            ▼
  [In-Memory Store]  [HIBP v3 / Pwned]         [Standardized Finding[]]
  (Zero Persistence) (Optional Live Toggle)    (Strict 3-Tier Taxonomy)
```

### Component Responsibilities

| Component | Owner | Responsibility | Typical Implementation |
|-----------|-------|----------------|------------------------|
| `shared/` | All (Locked early) | Standardized `Finding` JSON schema, 3-tier taxonomy enum, severity levels, session & report types | TypeScript interfaces + Zod runtime schemas |
| `credentials/` | Member 1 | Email OTP verification, email breach lookup (mock/live HIBP), SHA-1 k-anonymity password check, local password strength & reuse flagging | React step component + Web Crypto API + `@zxcvbn-ts/core` + Express router/adapters |
| `privacy/` | Member 2 | Self-reported public visibility questionnaire, high-risk attribute combination rules, local-only EXIF/GPS metadata inspection | React step component + `exifr` (browser `File`) + deterministic combination rules |
| `risk-engine/` | Member 3 | Aggregates Module A + B findings, enforces schema & 3-tier classification, computes deterministic `Critical`/`High`/`Medium`/`Low` severity, prioritizes actions | Pure TypeScript rule engine + Express endpoint (or shared isomorphic module) |
| `report/` | Member 3 | Transforms prioritized findings into plain-language Identity Protection Report ("what", "why", "what to do first"), transparency disclaimers, JSON & print/PDF export | React report view + `@media print` stylesheet + JSON download blob |
| `app/` (Shell) | Shared / Lead | 4-step wizard state machine, Consent Gate guard, Express server wiring, CORS/security headers | Vite + React Router/Context + Express app |

## Recommended Project Structure

```
personal-identity-platform/
├── shared/                     # Shared contract (single source of truth)
│   ├── schema/
│   │   ├── finding.ts          # Finding, EvidenceTier, Severity, Remediation types + Zod
│   │   ├── session.ts          # ConsentSession, AssessmentPayload types
│   │   └── report.ts           # ProtectionReport, SummaryMetrics types
│   └── index.ts
│
├── credentials/                # Member 1 — Module A (Email & Password Security)
│   ├── client/
│   │   ├── sha1Prefix.ts       # Web Crypto SHA-1 -> 5-char prefix + local suffix match
│   │   ├── strengthEval.ts     # Lazy-loaded @zxcvbn-ts/core evaluator
│   │   └── CredentialsStep.tsx # Module A wizard UI
│   ├── server/
│   │   ├── hibpAdapter.ts      # Interface + MockHibpAdapter + LiveHibpAdapter
│   │   ├── otpService.ts       # Ephemeral in-memory OTP generation/verification
│   │   └── routes.ts           # /api/credentials/* Express router
│   └── index.ts
│
├── privacy/                    # Member 2 — Module B (Personal Info & Privacy)
│   ├── client/
│   │   ├── exifInspector.ts    # Client-side exifr GPS/device/timestamp extractor
│   │   ├── questionnaire.ts    # Structured visibility questions definition
│   │   └── PrivacyStep.tsx     # Module B wizard UI
│   ├── rules/
│   │   ├── combinationRules.ts # High-risk attribute combination detector
│   │   └── privacyFindings.ts  # Maps questionnaire + EXIF flags -> Finding[]
│   └── index.ts
│
├── risk-engine/                # Member 3 — Module C (Aggregation & Scoring)
│   ├── classifier.ts           # Validates strict 3-tier EvidenceTier invariants
│   ├── severityRules.ts        # Deterministic Critical/High/Medium/Low rules
│   ├── prioritizer.ts          # Deduplication + action ordering
│   ├── engine.ts               # Main assessRisk(findings[]) -> ProtectionReport
│   └── routes.ts               # /api/report/generate Express router
│
├── report/                     # Member 3 — Module C (Plain-Language Report & Export)
│   ├── copyTemplates.ts        # Plain-language "What / Why / Do First" templates
│   ├── disclaimers.ts          # DPDP Act & scope limitation notices
│   ├── exportJson.ts           # Standardized JSON download helper
│   ├── ReportStep.tsx          # Module C wizard UI + print/PDF layout
│   └── print.css               # @media print rules for clean PDF export
│
├── app/                        # Thin integration shell (Wizard + Express host)
│   ├── client/
│   │   ├── WizardShell.tsx     # 4-step state machine: Consent -> A -> B -> C
│   │   ├── ConsentStep.tsx     # Explicit DPDP-aligned consent + OTP UI
│   │   └── main.tsx
│   └── server/
│       ├── sessionStore.ts     # Ephemeral in-memory Map with TTL eviction
│       └── index.ts            # Mounts credentials/, risk-engine/ routers
│
└── package.json                # Workspace/scripts configuration
```

### Structure Rationale

- **Top-level domain directories (`credentials/`, `privacy/`, `risk-engine/`, `report/`):** Directly mirrors the 3-member ownership split. Each member can develop, unit-test, and iterate inside their directory without touching other members' files, minimizing Git merge conflicts.
- **`shared/` as a contract boundary:** Locking the `Finding` JSON schema early allows Member 1 and Member 2 to emit compliant findings independently while Member 3 builds `risk-engine/` and `report/` against mock `Finding[]` fixtures in parallel.
- **`app/` as a thin shell:** Keeps routing, wizard navigation, and Express bootstrap out of domain modules so business logic remains pure, testable, and decoupled from framework boilerplate.

## Architectural Patterns

### Pattern 1: Standardized Findings Contract & Strict 3-Tier Taxonomy

**What:** Every module emits an array of `Finding` objects conforming to a single discriminated schema where `evidenceTier` is strictly constrained to `'verified_exposure' | 'security_weakness' | 'potential_privacy_risk'`.
**When to use:** Across all boundaries between Module A (`credentials/`), Module B (`privacy/`), and Module C (`risk-engine/` + `report/`).
**Trade-offs:** Requires upfront agreement on schema fields, but eliminates integration friction and guarantees the report never conflates a confirmed breach with a self-reported privacy habit.

```typescript
// shared/schema/finding.ts
export type EvidenceTier =
  | 'verified_exposure'       // Confirmed in breach dataset or k-anonymity match
  | 'security_weakness'       // Weak/reused password or unverified hygiene issue
  | 'potential_privacy_risk'; // Self-reported public PII or EXIF metadata exposure

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface Finding {
  id: string;
  sourceModule: 'credentials' | 'privacy';
  evidenceTier: EvidenceTier;
  category: string;           // e.g. 'email_breach', 'pwned_password', 'exif_gps', 'pii_combo'
  title: string;
  whatIsExposed: string;      // Plain-language summary
  whyItMatters: string;       // Impact explanation
  whatToDoFirst: string[];    // Ordered remediation steps
  rawSeverityHint?: Severity; // Optional hint; risk-engine/ computes final Severity
  metadata: Record<string, string | number | boolean>; // Sanitized context only (never raw secrets)
}
```

### Pattern 2: Zero-Knowledge Client-Side Boundary (Passwords & EXIF)

**What:** Raw passwords and raw profile images never cross the network boundary to the Express server.
**When to use:** Password strength evaluation, password k-anonymity hashing, and profile photo EXIF inspection.
**Trade-offs:** Slightly heavier client bundle (mitigated by lazy-loading `@zxcvbn-ts/language-en` and using lightweight `exifr`), in exchange for cryptographic/architectural proof of zero raw password or photo storage.

```typescript
// credentials/client/sha1Prefix.ts (Conceptual flow)
export async function checkPasswordKAnonymity(password: string): Promise<{ exposed: boolean; count: number }> {
  const bytes = new TextEncoder().encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-1', bytes);
  const hex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  const prefix = hex.slice(0, 5);
  const suffix = hex.slice(5);

  // Only 5-char prefix leaves the browser; backend/HIBP returns suffix list
  const res = await fetch(`/api/credentials/pwned-range/${prefix}`);
  const lines: string[] = await res.json();

  for (const line of lines) {
    const [candidateSuffix, countStr] = line.split(':');
    const count = Number(countStr);
    if (candidateSuffix === suffix && count > 0) {
      return { exposed: true, count };
    }
  }
  return { exposed: false, count: 0 };
}
```

### Pattern 3: Adapter Pattern for Offline/Live Breach Checks & Ephemeral Session

**What:** Wrap HIBP email breach and Pwned Passwords range lookups behind a TypeScript interface (`HibpAdapter`) with `MockHibpAdapter` (default for offline dev/demo) and `LiveHibpAdapter` (enabled via env toggle). Pair with an in-memory `Map<sessionId, SessionState>` with short TTL (e.g., 30 minutes) and zero database persistence.
**When to use:** All external lookups and consent state management.
**Trade-offs:** Ephemeral in-memory state resets on server restart (acceptable for a self-assessment prototype and strongly aligned with DPDP Act data-minimization).

## Data Flow

### Request & Wizard Flow

```
[1. Consent Step]
  User grants explicit consent + enters email
      │ POST /api/credentials/otp/request
      ▼
  [Express OTP Service] ──▶ Ephemeral Map (stores OTP + consentTimestamp)
      │ (Dev: returns simulated OTP / logs to console)
      │ POST /api/credentials/otp/verify
      ▼
  Verified Session Token (in-memory)
      │
      ▼
[2. Module A: credentials/]
  ├─ Email ──▶ GET /api/credentials/breaches?email=... ──▶ [Mock/Live HIBP] ──▶ Finding[] (verified_exposure)
  ├─ Password (stays in browser!)
  │    ├─ @zxcvbn-ts/core (local) ──▶ Finding[] (security_weakness)
  │    ├─ Reuse self-check (local) ──▶ Finding[] (security_weakness)
  │    └─ Web Crypto SHA-1 ─▶ 5-char prefix ─▶ /api/credentials/pwned-range/:prefix
  │                                               └─▶ [Mock/Live HIBP + Add-Padding: true]
  │                                               └─▶ Suffixes returned ─▶ Local match ─▶ Finding[] (verified_exposure)
      │
      ▼
[3. Module B: privacy/]
  ├─ Questionnaire answers ──▶ [Combination Rules] ──▶ Finding[] (potential_privacy_risk)
  └─ Profile Photo (stays in browser!)
       └─ exifr.parse(file, { gps: true }) ──▶ Boolean/tag flags only ──▶ Finding[] (potential_privacy_risk)
      │
      ▼
[4. Module C: risk-engine/ + report/]
  Module A Finding[] + Module B Finding[]
      │ POST /api/report/generate (or client-side isomorphic call)
      ▼
  [risk-engine/] Validate schema ─▶ Apply deterministic Severity rules ─▶ Deduplicate & Prioritize
      │
      ▼
  [report/] Render Plain-Language Report + DPDP Disclaimers + JSON / Print PDF Export
```

### State Management

```
[WizardContext (React State in Browser)]
  ├── step: 'consent' | 'credentials' | 'privacy' | 'report'
  ├── session: { token, emailVerified, consentAcceptedAt }
  ├── moduleAFindings: Finding[]
  ├── moduleBFindings: Finding[]
  └── finalReport: ProtectionReport | null
```

All assessment findings are accumulated in client memory (`WizardContext`) as the user progresses through Steps 1–3, then passed to `risk-engine/` in Step 4. Nothing is written to `localStorage`, cookies, or a persistent database—closing the tab or clicking "Clear Session" wipes all personal data immediately.

### Key Data Flows

1. **Consent & Ownership Verification:** The Express `sessionStore` refuses to execute email breach lookups unless the request carries a valid, consent-signed, OTP-verified session token. This enforces the out-of-scope boundary against unauthorized third-party lookups.
2. **Password k-Anonymity & Strength:** Plaintext passwords exist only inside React component local state during evaluation and are cleared on step transition. Only the 5-character SHA-1 prefix is sent to `/api/credentials/pwned-range/:prefix` (which forwards `Add-Padding: true` in live mode to prevent traffic-analysis inference).
3. **Local EXIF Inspection:** `exifr` reads only the binary header segments (`APP1`/TIFF) of the browser `File` object in ~1ms. Only sanitized boolean/category metadata (e.g., `{ hasGps: true, hasDeviceModel: true }`) is converted into a `Finding`; neither the image nor raw GPS coordinates need to be transmitted to the backend.

## Build Order & Phase Implications

Because the 3 members work in parallel on separate directories, the dependency graph dictates a clear build order:

1. **Phase 1 — Foundation, Shared Contract & Consent Gate (`shared/` + `app/`):**
   - Lock `Finding`, `EvidenceTier`, `Severity`, and `ProtectionReport` TypeScript/Zod schemas in `shared/`.
   - Build the 4-step `WizardShell` and `ConsentStep` (with simulated dev OTP) and Express `sessionStore`.
   - *Unblocks:* All 3 members can immediately work in parallel using the locked `Finding` contract.
2. **Phase 2 — Parallel Domain Modules (`credentials/` & `privacy/`):**
   - **Member 1 (`credentials/`):** Implement `MockHibpAdapter` + `LiveHibpAdapter`, `/api/credentials/*` routes, Web Crypto SHA-1 k-anonymity, and `@zxcvbn-ts/core` strength UI.
   - **Member 2 (`privacy/`):** Implement the structured PII visibility questionnaire, `combinationRules.ts`, and `exifr` local photo metadata inspector.
3. **Phase 3 — Risk Engine & Report Integration (`risk-engine/` & `report/`):**
   - **Member 3 (`risk-engine/` & `report/`):** Can start building deterministic severity rules and report UI against mock `Finding[]` fixtures during Phase 2, then wire live Module A + Module B outputs in Phase 3, adding DPDP disclaimers, JSON export, and `@media print` PDF export.
4. **Phase 4 — End-to-End Verification & Privacy Audit:**
   - Verify zero raw password/image transmission in browser DevTools Network tab, validate 3-tier classification invariants across all findings, and test offline demo mode vs. live HIBP toggle.

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0–1k users (Prototype / Demo) | Single Vite + Express process, in-memory `Map` with TTL eviction, mock HIBP + optional live fetch. |
| 1k–100k users | Add Redis for distributed ephemeral OTP/session state, rate-limiting on OTP/HIBP endpoints, and response caching for HIBP `/range/{prefix}` buckets (5-char prefixes are public, non-PII, and highly cacheable). |
| 100k+ users | Separate static Vite CDN hosting from stateless API workers; queue-based rate management for HIBP v3 email API (which enforces strict per-key rate limits). |

### Scaling Priorities

1. **First bottleneck:** HIBP v3 email breach API rate limits in live mode. Fix by caching anonymized/short-lived responses or throttling per session.
2. **Second bottleneck:** In-memory `Map` growth under uncompleted sessions. Fix by running a periodic TTL sweep (e.g., every 5 minutes) to evict expired sessions.

## Anti-Patterns

### Anti-Pattern 1: Sending Passwords to the Backend for Hashing or Strength Checks

**What people do:** `POST /api/check-password` with `{ password: "..." }` in the JSON body so Node.js can run `crypto.createHash('sha1')` or `zxcvbn`.
**Why it's wrong:** Violates the zero-raw-password-storage guarantee, exposes plaintext passwords in server memory/access logs/APM traces, and undermines user trust.
**Do this instead:** Compute SHA-1 via browser `crypto.subtle.digest` and run `@zxcvbn-ts/core` in the browser; only ever send the 5-character SHA-1 prefix.

### Anti-Pattern 2: Uploading Profile Photos to Express for EXIF Parsing

**What people do:** Use `multer` on Express to upload the user's photo, parse EXIF on the server, and delete the temp file.
**Why it's wrong:** Unnecessarily transmits sensitive personal photos (and potentially home GPS coordinates) over the network and risks leaving temp files on disk.
**Do this instead:** Parse the `File` object directly in the browser with `exifr.parse(file)` and emit only sanitized risk flags.

### Anti-Pattern 3: Mixing Evidence Tiers in Module Logic

**What people do:** Tag a weak password or a public phone number as `verified_exposure` because it "feels serious."
**Why it's wrong:** Causes false alarms and breaks the core value proposition of separating confirmed breaches from hygiene weaknesses and self-reported privacy risks.
**Do this instead:** Enforce `EvidenceTier` at compile time (`shared/schema/finding.ts`) and validate in `risk-engine/classifier.ts` (e.g., `privacy/` may only emit `potential_privacy_risk`).

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| HIBP Pwned Passwords (`/range/{prefix}`) | REST GET via `HibpAdapter` (Mock default / Live toggle) | Free, no API key required; include `Add-Padding: true` header to prevent response-size side-channel leakage. |
| HIBP v3 Breached Account (`/api/v3/breachedaccount/{account}`) | REST GET via `HibpAdapter` (Mock default / Live toggle) | Requires `hibp-api-key` and `user-agent` header in live mode; gated behind OTP-verified consent session. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `credentials/` & `privacy/` → `risk-engine/` | Standardized `Finding[]` JSON array | Validated by Zod schema in `shared/`; neither module knows about the other's internals. |
| `risk-engine/` → `report/` | `ProtectionReport` JSON object | Pure data handoff; `report/` handles plain-language rendering, disclaimers, and exports. |
| `app/` (Consent) → `credentials/` | `ConsentSession` token middleware | Blocks breach lookups without explicit consent + OTP verification. |

## Sources

- Have I Been Pwned Pwned Passwords API k-Anonymity & `Add-Padding` specification (Troy Hunt / Cloudflare)
- `exifr` browser `File`/`ArrayBuffer` EXIF & GPS parsing documentation
- `@zxcvbn-ts/core` client-side TypeScript password strength estimation documentation

---
*Architecture research for: Personal Identity Platform*
*Researched: 2026-12-14*
