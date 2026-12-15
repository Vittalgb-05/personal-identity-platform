import { useEffect, useState } from 'react';
import { CheckCircle2, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';
import type { ConsentSession } from '../../../shared/types';

interface StepConsentProps {
  session: ConsentSession | null;
  onSessionVerified: (session: ConsentSession) => void;
}

export function StepConsent({ session, onSessionVerified }: StepConsentProps) {
  const [email, setEmail] = useState(session?.email ?? '');
  const [consentAccepted, setConsentAccepted] = useState(session?.consentAccepted ?? false);
  const [pendingSession, setPendingSession] = useState<ConsentSession | null>(session);
  const [otpInput, setOtpInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (!pendingSession?.resendAvailableAt) return;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(pendingSession.resendAvailableAt).getTime() - Date.now()) / 1000)
      );
      setCooldownSec(remaining);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [pendingSession?.resendAvailableAt]);

  async function handleStartConsent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/consent/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, consentAccepted }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start consent flow');
      setPendingSession(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (!pendingSession) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/consent/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: pendingSession.sessionId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to resend OTP');
      setPendingSession(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(codeToVerify?: string) {
    if (!pendingSession) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/consent/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: pendingSession.sessionId,
          otp: (codeToVerify ?? otpInput).trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (typeof data.attemptsRemaining === 'number') {
          setPendingSession((prev) =>
            prev ? { ...prev, attemptsRemaining: data.attemptsRemaining } : prev
          );
        }
        throw new Error(data.error || 'OTP verification failed');
      }
      setPendingSession(data);
      onSessionVerified(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="row" style={{ marginBottom: 4 }}>
            <ShieldCheck size={20} color="#38bdf8" />
            <h2 style={{ margin: 0 }}>Consent &amp; Email Ownership Verification</h2>
          </div>
          <p className="subtitle">
            Protected assessment modules require explicit consent and OTP verification to prevent
            unauthorized third-party lookups.
          </p>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <div className="stat-card">
          <strong style={{ fontSize: '0.85rem' }}>1. Purpose &amp; Scope</strong>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '6px 0 0' }}>
            Evaluate your personal email breach history, client-side password hygiene, and
            self-reported privacy exposure.
          </p>
        </div>
        <div className="stat-card">
          <strong style={{ fontSize: '0.85rem' }}>2. Data Categories Processed</strong>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '6px 0 0' }}>
            Verified email, 5-character SHA-1 hash prefix (never raw passwords), privacy audit
            answers, and browser-only EXIF metadata.
          </p>
        </div>
        <div className="stat-card">
          <strong style={{ fontSize: '0.85rem' }}>3. Ephemeral Retention</strong>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '6px 0 0' }}>
            Session state is held strictly in server RAM (30-minute TTL, zero database storage).
          </p>
        </div>
        <div className="stat-card">
          <strong style={{ fontSize: '0.85rem' }}>4. Withdrawal Mechanism</strong>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '6px 0 0' }}>
            Click <em>Clear Session &amp; Erase My Data</em> in the header at any time to purge all
            in-memory session data immediately.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleStartConsent}>
        <div className="field-group">
          <label className="field-label" htmlFor="consent-email">
            Personal Email Address
          </label>
          <input
            id="consent-email"
            type="email"
            className="input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={Boolean(pendingSession?.otpVerified)}
            required
          />
          <div className="row" style={{ marginTop: 8 }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Demo presets (`@example.com` uses default OTP 123456):
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEmail('demo.exposed@example.com')}
              disabled={Boolean(pendingSession?.otpVerified)}
            >
              Demo Exposed Email
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setEmail('safe@example.com')}
              disabled={Boolean(pendingSession?.otpVerified)}
            >
              Demo Clean Email
            </button>
          </div>
        </div>

        <label
          className="row"
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-elevated)',
            cursor: 'pointer',
            alignItems: 'flex-start',
          }}
        >
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => setConsentAccepted(e.target.checked)}
            disabled={Boolean(pendingSession?.otpVerified)}
            style={{ marginTop: 3 }}
          />
          <span style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>
            I confirm this is my own email address and I explicitly consent to ephemeral
            self-assessment processing as itemized above.
          </span>
        </label>

        {!pendingSession && (
          <div style={{ marginTop: 16 }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !consentAccepted || !email}
            >
              <MailCheck size={16} />
              {loading ? 'Sending Verification OTP...' : 'Accept & Send Verification OTP'}
            </button>
          </div>
        )}
      </form>

      {pendingSession && !pendingSession.otpVerified && (
        <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
          {pendingSession.otpMode === 'dev_simulated' && pendingSession.devOtpHint ? (
            <div className="alert alert-warn">
              <strong>Dev Simulated OTP Mode:</strong> Code is{' '}
              <code style={{ fontSize: '0.96rem' }}>{pendingSession.devOtpHint}</code> (expires in
              5 min • {pendingSession.attemptsRemaining} attempts remaining).
            </div>
          ) : (
            <div className="alert alert-info">
              <strong>Real SMTP Email Sent:</strong> Enter the 6-digit OTP delivered to{' '}
              <strong>{pendingSession.email}</strong> ({pendingSession.attemptsRemaining} attempts
              remaining).
            </div>
          )}

          <div className="row">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              className="input"
              style={{ maxWidth: 200 }}
              placeholder="6-digit OTP"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={loading || otpInput.trim().length !== 6}
              onClick={() => handleVerifyOtp()}
            >
              Verify OTP
            </button>
            {pendingSession.devOtpHint && (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={loading}
                onClick={() => {
                  const hint = pendingSession.devOtpHint ?? '';
                  setOtpInput(hint);
                  handleVerifyOtp(hint);
                }}
              >
                1-Click Fill &amp; Verify
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading || cooldownSec > 0}
              onClick={handleResendOtp}
            >
              <RefreshCw size={14} />
              {cooldownSec > 0 ? `Resend (${cooldownSec}s)` : 'Resend OTP'}
            </button>
          </div>
        </div>
      )}

      {pendingSession?.otpVerified && (
        <div className="alert alert-success" style={{ marginTop: 18, marginBottom: 0 }}>
          <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Consent recorded &amp; email verified ({pendingSession.email}). All assessment modules
          are unlocked.
        </div>
      )}
    </div>
  );
}
