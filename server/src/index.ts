import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import type {
  ConsentSession,
  ModuleAResult,
  ModuleBResult,
} from '../../shared/types.js';
import {
  ConsentStartSchema,
  ModuleAAssessSchema,
  ModuleBAssessSchema,
  ResendOtpSchema,
  VerifyOtpSchema,
} from '../../shared/schemas.js';
import {
  buildModuleAResult,
  lookupEmailBreaches,
  lookupPwnedRange,
} from '../../credentials/hibpAdapter.js';
import { assessModuleBPrivacy } from '../../privacy/privacyAssessment.js';
import { generateIdentityProtectionReport } from '../../report/reportGenerator.js';

interface EphemeralSessionRecord {
  consent: ConsentSession;
  expectedOtp: string;
  otpExpiresAtMs: number;
  resendAvailableAtMs: number;
  attemptsRemaining: number;
  sessionExpiresAtMs: number;
  moduleA?: ModuleAResult;
  moduleB?: ModuleBResult;
}

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const app = express();
const PORT = Number(process.env.PORT || 4000);
const IS_PROD = process.env.NODE_ENV === 'production';

app.use(cors());
app.use(express.json({ limit: '512kb' }));

// Ephemeral in-memory store (zero database persistence)
const sessions = new Map<string, EphemeralSessionRecord>();

// Simple in-memory IP rate limiter for consent/OTP routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (bucket.count >= maxRequests) {
      const retrySec = Math.ceil((bucket.resetAt - now) / 1000);
      res.status(429).json({
        error: `Too many requests. Please wait ${retrySec}s before trying again.`,
      });
      return;
    }
    bucket.count += 1;
    next();
  };
}

async function deliverOtp(email: string, otp: string): Promise<'smtp' | 'dev_simulated'> {
  const isDemoEmail = email.endsWith('@example.com');
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;

  if (!isDemoEmail && SMTP_HOST && SMTP_USER && SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT || 587),
        secure: Number(SMTP_PORT || 587) === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      });
      await transporter.sendMail({
        from: SMTP_FROM || SMTP_USER,
        to: email,
        subject: 'Your Personal Identity Platform Verification OTP',
        text: `Your one-time verification code is: ${otp}\n\nThis code expires in 5 minutes and is held ephemerally in memory only.`,
      });
      return 'smtp';
    } catch (err) {
      if (!IS_PROD) {
        console.error('[SMTP ERROR] Falling back to dev_simulated OTP:', err);
      }
    }
  }
  return 'dev_simulated';
}

function toPublicConsent(record: EphemeralSessionRecord): ConsentSession {
  const showHint = !IS_PROD && record.consent.otpMode === 'dev_simulated' && !record.consent.otpVerified;
  return {
    ...record.consent,
    otpExpiresAt: new Date(record.otpExpiresAtMs).toISOString(),
    resendAvailableAt: new Date(record.resendAvailableAtMs).toISOString(),
    attemptsRemaining: record.attemptsRemaining,
    sessionExpiresAt: new Date(record.sessionExpiresAtMs).toISOString(),
    devOtpHint: showHint ? record.expectedOtp : undefined,
  };
}

function requireVerifiedSession(req: Request, res: Response, next: NextFunction): void {
  const sessionId =
    (req.headers['x-session-id'] as string | undefined) ||
    (req.params.sessionId as string | undefined) ||
    (req.body?.sessionId as string | undefined);

  if (!sessionId) {
    res.status(401).json({ error: 'Missing sessionId. Complete consent & OTP verification first.' });
    return;
  }

  const record = sessions.get(sessionId);
  if (!record) {
    res.status(404).json({ error: 'Session not found or cleared.' });
    return;
  }

  if (Date.now() > record.sessionExpiresAtMs) {
    sessions.delete(sessionId);
    res.status(401).json({ error: 'Session expired. Please start a new assessment.' });
    return;
  }

  if (!record.consent.consentAccepted || !record.consent.otpVerified) {
    res.status(403).json({
      error: 'Explicit consent and email OTP verification are required before running checks.',
    });
    return;
  }

  // Refresh idle TTL on verified activity
  record.sessionExpiresAtMs = Date.now() + SESSION_TTL_MS;
  (req as unknown as { sessionRecord: EphemeralSessionRecord }).sessionRecord = record;
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    ephemeralSessions: sessions.size,
    smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
  });
});

// Step 1a: Start consent + issue OTP
app.post('/api/consent/start', rateLimit(15, 60_000), async (req, res) => {
  const parsed = ConsentStartSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid consent input.' });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const sessionId = crypto.randomUUID();
  const isDemoEmail = normalizedEmail.endsWith('@example.com');
  const otp = isDemoEmail ? '123456' : String(crypto.randomInt(100000, 999999));

  const otpMode = await deliverOtp(normalizedEmail, otp);
  const now = Date.now();

  const record: EphemeralSessionRecord = {
    consent: {
      sessionId,
      email: normalizedEmail,
      consentAccepted: true,
      consentTimestamp: new Date(now).toISOString(),
      otpVerified: false,
      otpMode,
      otpExpiresAt: new Date(now + OTP_TTL_MS).toISOString(),
      resendAvailableAt: new Date(now + RESEND_COOLDOWN_MS).toISOString(),
      attemptsRemaining: MAX_OTP_ATTEMPTS,
      sessionExpiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    },
    expectedOtp: otp,
    otpExpiresAtMs: now + OTP_TTL_MS,
    resendAvailableAtMs: now + RESEND_COOLDOWN_MS,
    attemptsRemaining: MAX_OTP_ATTEMPTS,
    sessionExpiresAtMs: now + SESSION_TTL_MS,
  };

  sessions.set(sessionId, record);
  if (!IS_PROD) {
    console.log(
      otpMode === 'smtp'
        ? `[SMTP OTP] Sent real OTP email to ${normalizedEmail}`
        : `[DEV OTP] Session ${sessionId} (${normalizedEmail}) -> OTP: ${otp}`
    );
  }

  res.json(toPublicConsent(record));
});

// Step 1b: Resend OTP with cooldown
app.post('/api/consent/resend-otp', rateLimit(10, 60_000), async (req, res) => {
  const parsed = ResendOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sessionId.' });
    return;
  }

  const record = sessions.get(parsed.data.sessionId);
  if (!record) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  const now = Date.now();
  if (now < record.resendAvailableAtMs) {
    const waitSec = Math.ceil((record.resendAvailableAtMs - now) / 1000);
    res.status(429).json({ error: `Please wait ${waitSec}s before requesting a new OTP.` });
    return;
  }

  const isDemoEmail = record.consent.email.endsWith('@example.com');
  const otp = isDemoEmail ? '123456' : String(crypto.randomInt(100000, 999999));
  const otpMode = await deliverOtp(record.consent.email, otp);

  record.expectedOtp = otp;
  record.consent.otpMode = otpMode;
  record.otpExpiresAtMs = now + OTP_TTL_MS;
  record.resendAvailableAtMs = now + RESEND_COOLDOWN_MS;
  record.attemptsRemaining = MAX_OTP_ATTEMPTS;

  res.json(toPublicConsent(record));
});

// Step 1c: Verify OTP with expiration & attempt lockout
app.post('/api/consent/verify-otp', rateLimit(20, 60_000), (req, res) => {
  const parsed = VerifyOtpSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid OTP payload.' });
    return;
  }

  const record = sessions.get(parsed.data.sessionId);
  if (!record) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  if (Date.now() > record.otpExpiresAtMs) {
    res.status(400).json({ error: 'OTP has expired. Please resend a new verification code.' });
    return;
  }

  if (record.attemptsRemaining <= 0) {
    res.status(429).json({
      error: 'Maximum OTP attempts exceeded. Please resend a new verification code.',
    });
    return;
  }

  if (record.expectedOtp !== parsed.data.otp) {
    record.attemptsRemaining -= 1;
    res.status(400).json({
      error: `Invalid OTP code. ${record.attemptsRemaining} attempt(s) remaining.`,
      attemptsRemaining: record.attemptsRemaining,
    });
    return;
  }

  record.consent.otpVerified = true;
  res.json(toPublicConsent(record));
});

// Step 2a: k-Anonymity SHA-1 5-char prefix lookup (raw password never sent)
app.get('/api/credentials/pwned-range/:prefix', requireVerifiedSession, async (req, res) => {
  try {
    const mode = req.query.mode === 'mock' ? 'mock' : 'live';
    const prefixParam = Array.isArray(req.params.prefix)
      ? req.params.prefix[0]
      : req.params.prefix;
    const result = await lookupPwnedRange(prefixParam, mode);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Step 2b: Module A full assessment
app.post('/api/credentials/assess', requireVerifiedSession, async (req, res) => {
  const parsed = ModuleAAssessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Module A input.' });
    return;
  }

  const record = (req as unknown as { sessionRecord: EphemeralSessionRecord }).sessionRecord;
  const { mode, passwordAssessment } = parsed.data;

  const breachLookup = await lookupEmailBreaches(record.consent.email, mode);
  const result = buildModuleAResult(
    record.consent.email,
    breachLookup.actualMode,
    breachLookup.breaches,
    passwordAssessment,
    breachLookup.note
  );

  record.moduleA = result;
  res.json({ result, note: breachLookup.note });
});

// Step 3: Module B privacy self-assessment + breach-to-PII correlation + local EXIF summary
app.post('/api/privacy/assess', requireVerifiedSession, (req, res) => {
  const parsed = ModuleBAssessSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Module B input.' });
    return;
  }

  const record = (req as unknown as { sessionRecord: EphemeralSessionRecord }).sessionRecord;
  const result = assessModuleBPrivacy(
    parsed.data.input,
    record.moduleA?.breaches ?? [],
    parsed.data.completedActionIds ?? record.moduleB?.completedActionIds ?? []
  );

  record.moduleB = result;
  res.json(result);
});

// Step 3b: Toggle completed remediation action in Module B Action Center
app.post('/api/privacy/actions', requireVerifiedSession, (req, res) => {
  const record = (req as unknown as { sessionRecord: EphemeralSessionRecord }).sessionRecord;
  const { completedActionIds } = req.body as { completedActionIds?: string[] };
  if (!Array.isArray(completedActionIds)) {
    res.status(400).json({ error: 'completedActionIds array is required.' });
    return;
  }
  if (record.moduleB) {
    record.moduleB.completedActionIds = completedActionIds.filter((id) => typeof id === 'string');
  }
  res.json({ completedActionIds: record.moduleB?.completedActionIds ?? [] });
});

// Step 4: Module C aggregated Identity Protection Report (Zod-validated, deduplicated, no opaque score)
app.get('/api/report/:sessionId', requireVerifiedSession, (req, res) => {
  const record = (req as unknown as { sessionRecord: EphemeralSessionRecord }).sessionRecord;
  const report = generateIdentityProtectionReport(
    record.consent.email,
    record.moduleA,
    record.moduleB
  );
  res.json(report);
});

// Ephemeral session wipe
app.post('/api/session/reset', (req, res) => {
  const { sessionId } = req.body as { sessionId?: string };
  if (sessionId) {
    sessions.delete(sessionId);
  }
  res.json({ cleared: true });
});

// Centralized error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  if (!IS_PROD) {
    console.error('[SERVER ERROR]', err.message);
  }
  res.status(500).json({ error: 'Internal server error.' });
});

// Export app for integration tests; only listen when run directly
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Personal Identity Platform API listening on http://localhost:${PORT}`);
  });
}

export { app, sessions };
