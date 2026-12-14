<!-- GSD:project-start source:PROJECT.md -->

## Project

**Personal Identity Platform**

A consent-based digital identity self-assessment prototype that helps individuals evaluate their personal exposure across online services and receive a prioritized, plain-language Identity Protection Report. Unlike generic breach checkers or privacy guides, it strictly separates verified breach exposures, credential security weaknesses, and self-reported privacy risks, answering what is exposed or at risk, why it matters, and what to do first.

**Core Value:** Every finding is strictly classified into one of three evidence tiers (`verified_exposure`, `security_weakness`, or `potential_privacy_risk`) so users get an honest, consent-based, actionable protection plan with zero raw password storage and zero false alarms.

### Constraints

- **Tech Stack**: Vite + React (TypeScript) frontend + Node/Express (TypeScript) backend with in-memory/ephemeral state — lightweight for an internship prototype.
- **Strict Classification Rule**: Every finding produced anywhere in the platform must be tagged strictly as `verified_exposure`, `security_weakness`, or `potential_privacy_risk`.
- **Zero Raw Password Storage**: Passwords must never be persisted or transmitted in plaintext; k-anonymity checks transmit only the first 5 characters of the SHA-1 hash, and strength evaluation runs locally on the client.
- **Directory Split**: Separate top-level/source directories for Member 1 (`credentials`), Member 2 (`privacy`), and Member 3 (`risk-engine` and `report`).

<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| **Node.js** | `24.13.1` (LTS) | Backend runtime | Provides native `fetch` (for live HIBP adapter requests), `node:crypto` (`randomInt`, `randomUUID`, `timingSafeEqual`) for zero-dependency OTP/session generation, and native ES module support. |
| **TypeScript** | `7.0.2` | Language (frontend + backend) | Enforces strict compile-time contracts across the 3-member team (`credentials/`, `privacy/`, `risk-engine/` + `report/`), especially the standardized three-tier finding taxonomy (`verified_exposure`, `security_weakness`, `potential_privacy_risk`). |
| **Vite** | `8.4.2` | Frontend build tool & dev server | Instant HMR, native ESM bundling, first-class TypeScript support, and built-in `/api` proxy configuration (`server.proxy`) so the frontend talks to Express on localhost without CORS friction during development. |
| **React** | `19.3.1` | Frontend UI library | Ideal for a stateful 4-step guided wizard (Consent → Module A → Module B → Module C Report). Zero routing framework overhead needed—React state/context cleanly manages the ephemeral assessment flow. |
| **Express** | `5.3.0` | Backend HTTP API server | Express 5 natively forwards rejected promises from `async` route handlers to centralized error middleware (no `express-async-errors` or boilerplate `try/catch` needed) and uses stricter `path-to-regexp` routing defaults. |
| **Zod** | `4.6.7` | Runtime schema validation & type inference | TypeScript types erase at runtime; Zod validates API payloads, OTP inputs, and the Module C standardized findings JSON schema at runtime while inferring TS types (`z.infer`). Zod v4 delivers top-level tree-shakeable validators (`z.email()`, `z.uuid()`) and drastically faster TS type instantiation. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| **@zxcvbn-ts/core** + **@zxcvbn-ts/language-common** + **@zxcvbn-ts/language-en** | `4.3.0` / `4.2.0` / `4.1.2` | Client-side password strength estimation | **Always (Module A).** Modern TypeScript rewrite of Dropbox's `zxcvbn`. Keeps raw passwords strictly in browser memory, supports passing user-specific context (email, name, username) to penalize personal-info passwords, and uses ~70–90 KB gzipped (vs. ~350–400 KB for legacy `zxcvbn`). |
| **Web Crypto API** (`crypto.subtle`) | Browser Built-in | Client-side SHA-1 hashing for k-anonymity | **Always (Module A).** Zero-bundle-size browser native API (`crypto.subtle.digest('SHA-1', ...)`). Computes the 40-char hex hash locally and transmits only the 5-char uppercase prefix for HIBP Pwned Passwords range checks. |
| **exifr** | `7.1.3` | Client-side EXIF/GPS metadata parsing | **Always (Module B).** Ships with built-in TypeScript types and uses partial binary reading (~1 ms/file) to inspect `exifr.gps(file)` and selected camera/timestamp tags locally in the browser—uploaded profile photos never touch the server. |
| **Tailwind CSS** + **@tailwindcss/vite** | `4.3.5` | Utility-first styling & print-to-PDF layout | **Always (UI & Module C Report).** Tailwind v4 uses a zero-config CSS-first `@import "tailwindcss"` setup with `@tailwindcss/vite` and native `print:` variants (`print:hidden`, `print:break-inside-avoid`) to turn `window.print()` into a clean PDF export without heavy PDF generation libraries. |
| **lucide-react** | `1.91.0` | UI & severity/tier icons | **Always (UI).** Tree-shakeable, consistent SVG icons for the 4-step wizard, evidence tier badges, and remediation checklists. |
| **helmet** | `9.0.0` | HTTP security headers | **Always (Backend).** Sets sensible security headers (`X-Content-Type-Options`, `X-Frame-Options`, CSP defaults) with one middleware call. |
| **cors** | `2.8.6` | Cross-origin resource sharing | **Always (Backend).** Explicitly restricts allowed origins to the Vite dev/preview origin (`http://localhost:5173`). |
| **node:crypto** + in-memory `Map` | Node Built-in | Ephemeral OTP & session state | **Always (Consent/OTP & Session).** Generates 6-digit OTPs (`crypto.randomInt(100000, 999999)`), session IDs (`crypto.randomUUID()`), and constant-time OTP checks (`crypto.timingSafeEqual`) stored in an ephemeral TTL `Map`—zero database or Redis required, aligning with DPDP Act data minimization. |

### Development Tools

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| **tsx** | `4.23.16` | TypeScript execution & watch mode for Express | Run `tsx watch src/server.ts` for instant backend restarts without a separate `tsc` build step during development. |
| **vitest** | `5.1.2` | Unit & integration testing | Shares Vite's TS/ESM pipeline; ideal for testing Module C deterministic severity rules, HIBP mock/live adapters, and OTP expiration logic. |
| **@vitejs/plugin-react** | `6.3.1` | Vite React fast refresh & JSX transform | Required companion plugin for React 19 in `vite.config.ts`. |
| **concurrently** | `10.1.0` | Parallel dev server runner | Optional root script (`npm run dev`) to launch both Vite frontend and Express backend in one terminal for all 3 team members. |

## Installation

# Frontend (Vite + React 19 + Tailwind v4 + Module A & B client libs)

# Frontend dev dependencies

# Backend (Express 5 + Security + Validation)

# Backend dev dependencies

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| **Express 5** | Fastify 5 or Hono | Choose Fastify/Hono if building a high-throughput microservice or edge-deployed API; Express 5 is better here because all 3 internship team members can onboard immediately and Express 5 fixes the legacy async error trap. |
| **@zxcvbn-ts/core** | Original `zxcvbn` (`4.4.2`) | Never for new TS projects. Only use legacy `zxcvbn` if maintaining an un-migrated JS codebase where bundle size does not matter. |
| **Web Crypto API (`crypto.subtle`)** | `crypto-js` or `js-sha1` | Use `js-sha1` only if the app must run on a non-HTTPS remote IP where `window.crypto.subtle` is unavailable (`localhost` and `https://` are always secure contexts). |
| **Browser `window.print()` + Tailwind `print:`** | `jspdf` / `html2canvas` / `puppeteer` | Use `jspdf` or server-side Puppeteer only if pixel-identical programmatic PDF byte generation is required for automated email attachments; for an interactive prototype, native print-to-PDF is zero-dependency and crisp. |
| **In-memory `Map` + `node:crypto`** | SQLite / PostgreSQL / Redis | Use SQLite/Postgres only if assessment history must persist across server restarts—which conflicts with this prototype's ephemeral, minimal-retention DPDP design. |
| **Vitest** | Jest + `ts-jest` | Use Jest only in legacy CommonJS repos; Vitest works out-of-the-box with ESM, TypeScript, and Vite. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| **Legacy `zxcvbn` (`4.4.2`)** | Unmaintained CoffeeScript compilation; ships a monolithic ~350–400 KB gzipped bundle (~7.7 MB unpacked) that cannot be tree-shaken or lazy-loaded and lacks native TypeScript types. | `@zxcvbn-ts/core` + `@zxcvbn-ts/language-common` + `@zxcvbn-ts/language-en` |
| **`express-async-errors`** | Redundant in Express 5 (which natively catches rejected async route promises) and can cause subtle middleware ordering conflicts. | Express `5.3.0` native async error handling |
| **`crypto-js`** | Unmaintained, large bundle, and unnecessary when `window.crypto.subtle` is built into every modern browser. | Browser Web Crypto API (`crypto.subtle.digest('SHA-1', ...)`) |
| **`exif-js` / `piexifjs`** | `exif-js` is abandoned and reads entire multi-megabyte files into memory; neither matches `exifr`'s partial header reading or built-in TS types. | `exifr` (`7.1.3`) |
| **`nodemailer` + paid SMTP / Redis** | Adds external credential setup and blocks offline demos for the 3-member team. | Dev-simulated OTP logged/returned in dev mode (`NODE_ENV !== 'production'`) with in-memory TTL `Map` |
| **Client-side facial recognition (`face-api.js`)** | Explicitly out of scope; adds tens of megabytes of ML weights and violates privacy-by-design boundaries. | `exifr.gps()` + `exifr.parse(file, { pick: [...] })` for metadata-only inspection |
| **Sending full SHA-1 or plaintext passwords to backend** | Violates zero-raw-password-storage and k-anonymity guarantees. | Compute SHA-1 in browser, send only 5-char uppercase prefix to backend/HIBP range endpoint |

## Stack Patterns by Variant

### HIBP Adapter Pattern (Mock vs. Live Toggle)

- **Mock Adapter (default in dev):** Deterministic fixture responses for known test emails (e.g., `exposed@example.com`, `safe@example.com`) and mock 35-char SHA-1 suffix lists for password k-anonymity testing—zero API keys or internet required.
- **Live Adapter (optional toggle):**

### Zod v4 Syntax Pattern (Avoid v3 Muscle Memory)

- Use top-level string format validators: `z.email()`, `z.uuid()` instead of `z.string().email()`.
- Read validation failures from `error.issues` (not `error.errors`, which was removed in v4).
- Use `z.record(z.string(), z.unknown())` (2 arguments required in v4).

### Ephemeral Session & OTP Pattern

- Store `{ email, otpHash, expiresAt, verified, consentAcceptedAt }` in a `Map<string, SessionState>` keyed by `crypto.randomUUID()`.
- Enforce a short OTP TTL (e.g., 5 minutes), max verification attempts (e.g., 5), and a periodic cleanup interval (`setInterval` with `.unref()`) so expired sessions are purged from memory.
- In dev/demo mode, return or display the simulated OTP in a clear "Dev Mode OTP" banner so all 3 team members can test end-to-end without SMTP.

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `vite@8.4.2` | `@vitejs/plugin-react@6.3.1` + `react@19.3.1` | Confirmed current Vite 8 React plugin pairing. |
| `tailwindcss@4.3.5` | `@tailwindcss/vite@4.3.5` + `vite@8.4.2` | Uses CSS-first `@import "tailwindcss";`—do **not** create `tailwind.config.js` or install `autoprefixer`/`postcss`. |
| `express@5.3.0` | `Node@24.13.1` + `@types/express@5.0.6` | Express 5 requires Node 18+; wildcard routes must be named (e.g., `/*splat`, not `*`). |
| `zod@4.6.7` | `typescript@7.0.2` | Ensure `strict: true` in `tsconfig.json` for accurate `z.infer` type inference. |
| `@zxcvbn-ts/core@4.3.0` | `@zxcvbn-ts/language-common@4.2.0` + `@zxcvbn-ts/language-en@4.1.2` | Keep all `@zxcvbn-ts/*` packages on v4.x; core alone has no dictionaries and will over-estimate weak passwords without the language packs. |

## Confidence Assessment

| Recommendation | Confidence | Basis |
|----------------|------------|-------|
| **Vite 8 + React 19 + TS 7 + Tailwind v4** | HIGH | Live npm registry versions verified; standard lightweight SPA + Vite proxy setup. |
| **Express 5 + Helmet 9 + CORS + Zod 4** | HIGH | Live npm registry versions verified; Express 5 native async handling & Zod v4 breaking changes verified. |
| **@zxcvbn-ts/core + Web Crypto SHA-1** | HIGH | Verified bundle/maintenance advantages over legacy `zxcvbn`; Web Crypto `SHA-1` + HIBP `Add-Padding: true` spec verified. |
| **exifr (client-side EXIF/GPS)** | HIGH | Live npm version (`7.1.3`) verified; partial binary reading and built-in TS types confirmed. |
| **In-memory Map + `node:crypto` OTP** | HIGH | Built-in Node 24 APIs; directly satisfies zero-DB ephemeral prototype constraints. |

## Sources

- Live npm registry (`npm view <pkg> version`) — verified exact versions for all listed packages on 2026-12-14 (`HIGH` confidence).
- `@zxcvbn-ts/core` vs `zxcvbn` bundle & maintenance comparison — confirmed ~70–90 KB gzipped modular size vs ~350–400 KB monolithic legacy bundle (`HIGH` confidence).
- HIBP Pwned Passwords v3 API specification — verified `/range/{prefix}` 5-char k-anonymity, `User-Agent` requirement, and `Add-Padding: true` (`:0` count padding) (`HIGH` confidence).
- `exifr` documentation — verified built-in TS types, partial binary reading, and `exifr.gps(file)` / `{ pick: [...] }` (`HIGH` confidence).
- Express 5 & Zod v4 release notes — verified native async error propagation, named wildcard syntax, and Zod v4 top-level `z.email()` / `error.issues` (`HIGH` confidence).
- Web Crypto API (`crypto.subtle.digest`) — verified secure-context (`localhost` / `https`) requirement for `SHA-1` (`HIGH` confidence).

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.agents/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
