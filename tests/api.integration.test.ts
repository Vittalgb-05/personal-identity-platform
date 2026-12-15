import request from 'supertest';
import { describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
const { app } = await import('../server/src/index.js');

describe('API Integration: Consent, OTP Lockout, Protected Modules & Session Erasure', () => {
  it('blocks protected endpoints without verified session', async () => {
    const res = await request(app).post('/api/credentials/assess').send({ mode: 'mock' });
    expect(res.status).toBe(401);
  });

  it('enforces explicit consent and locks OTP after 5 failed attempts', async () => {
    const noConsent = await request(app)
      .post('/api/consent/start')
      .send({ email: 'demo.exposed@example.com', consentAccepted: false });
    expect(noConsent.status).toBe(400);

    const start = await request(app)
      .post('/api/consent/start')
      .send({ email: 'demo.exposed@example.com', consentAccepted: true });
    expect(start.status).toBe(200);
    const { sessionId } = start.body as { sessionId: string };

    for (let i = 0; i < 5; i++) {
      const badOtp = await request(app)
        .post('/api/consent/verify-otp')
        .send({ sessionId, otp: '999999' });
      expect(badOtp.status).toBe(400);
    }

    const locked = await request(app)
      .post('/api/consent/verify-otp')
      .send({ sessionId, otp: '123456' });
    expect(locked.status).toBe(429);
  });

  it('completes full flow (Consent -> OTP -> Module A -> Module B -> Report -> Erase)', async () => {
    const start = await request(app)
      .post('/api/consent/start')
      .send({ email: 'demo.exposed@example.com', consentAccepted: true });
    expect(start.status).toBe(200);
    const { sessionId, devOtpHint } = start.body as {
      sessionId: string;
      devOtpHint: string;
    };
    expect(devOtpHint).toBe('123456');

    const verify = await request(app)
      .post('/api/consent/verify-otp')
      .send({ sessionId, otp: devOtpHint });
    expect(verify.status).toBe(200);
    expect(verify.body.otpVerified).toBe(true);

    const modA = await request(app)
      .post('/api/credentials/assess')
      .set('x-session-id', sessionId)
      .send({ mode: 'mock' });
    expect(modA.status).toBe(200);
    expect(modA.body.result.findings.length).toBeGreaterThan(0);

    const modB = await request(app)
      .post('/api/privacy/assess')
      .set('x-session-id', sessionId)
      .send({
        input: {
          publicFullName: 'public',
          publicPhoneNumber: 'public',
          publicDateOfBirth: 'public',
          publicEmail: 'private',
          publicHomeCityOrAddress: 'private',
          reusedUsername: true,
          predictableUsername: false,
          publicSocialProfilesCount: 3,
          publicProfileDetailsPublic: 'private',
          publicPhotographs: 'private',
          unnecessaryPersonalInfo: 'private',
          exifMetadata: null,
        },
      });
    expect(modB.status).toBe(200);
    expect(modB.body.findings.length).toBeGreaterThan(0);

    const report = await request(app).get(`/api/report/${sessionId}`);
    expect(report.status).toBe(200);
    expect(report.body.summary.totalFindings).toBeGreaterThan(0);
    expect(report.body.overallScore).toBeUndefined();

    const reset = await request(app).post('/api/session/reset').send({ sessionId });
    expect(reset.status).toBe(200);

    const afterReset = await request(app).get(`/api/report/${sessionId}`);
    expect(afterReset.status).toBe(404);
  });
});
