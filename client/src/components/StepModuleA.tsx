import { useMemo, useState } from 'react';
import { ArrowRight, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import type {
  ConsentSession,
  ModuleAResult,
  PasswordAssessmentInput,
} from '../../../shared/types';
import {
  evaluatePasswordForKAnonymity,
  evaluatePasswordStrengthLocally,
  matchPwnedSuffixes,
} from '../../../credentials/client/passwordUtils';

interface StepModuleAProps {
  session: ConsentSession;
  mode: 'mock' | 'live';
  onModeChange: (mode: 'mock' | 'live') => void;
  existingResult: ModuleAResult | null;
  onComplete: (result: ModuleAResult) => void;
  onProceed: () => void;
}

export function StepModuleA({
  session,
  mode,
  onModeChange,
  existingResult,
  onComplete,
  onProceed,
}: StepModuleAProps) {
  const [testPassword, setTestPassword] = useState('');
  const [hasReuseRisk, setHasReuseRisk] = useState(
    existingResult?.passwordAssessment?.hasReuseRisk ?? false
  );
  const [reusedAcrossCount, setReusedAcrossCount] = useState(
    existingResult?.passwordAssessment?.reusedAcrossCount ?? 3
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [localPrefixPreview, setLocalPrefixPreview] = useState<string | null>(
    existingResult?.passwordAssessment?.sha1Prefix ?? null
  );
  const [result, setResult] = useState<ModuleAResult | null>(existingResult);

  // Real-time client-side zxcvbn-ts feedback as user types (never transmitted)
  const liveStrength = useMemo(() => {
    if (!testPassword) return null;
    return evaluatePasswordStrengthLocally(testPassword);
  }, [testPassword]);

  async function handleRunModuleA(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNote(null);
    setLoading(true);

    try {
      let passwordAssessment: PasswordAssessmentInput | undefined;

      if (testPassword.length > 0) {
        const localEval = await evaluatePasswordForKAnonymity(testPassword);
        setLocalPrefixPreview(localEval.sha1Prefix);

        const rangeRes = await fetch(
          `/api/credentials/pwned-range/${localEval.sha1Prefix}?mode=${mode}`,
          {
            headers: { 'x-session-id': session.sessionId },
          }
        );
        const rangeData = await rangeRes.json();
        if (!rangeRes.ok) throw new Error(rangeData.error || 'k-anonymity lookup failed');

        const pwnedCount = matchPwnedSuffixes(rangeData.lines as string[], localEval.sha1Suffix);

        passwordAssessment = {
          sha1Prefix: localEval.sha1Prefix,
          pwnedCount,
          strengthScore: localEval.strengthScore,
          strengthLabel: localEval.strengthLabel,
          crackTimeDisplay: localEval.crackTimeDisplay,
          feedbackWarning: localEval.feedbackWarning,
          feedbackSuggestions: localEval.feedbackSuggestions,
          length: localEval.length,
          hasReuseRisk,
          reusedAcrossCount: hasReuseRisk ? reusedAcrossCount : undefined,
        };
      } else if (hasReuseRisk) {
        passwordAssessment = {
          pwnedCount: 0,
          strengthScore: 3,
          strengthLabel: 'Strong',
          length: 12,
          hasReuseRisk: true,
          reusedAcrossCount,
        };
      }

      const res = await fetch('/api/credentials/assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-id': session.sessionId,
        },
        body: JSON.stringify({ mode, passwordAssessment }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Module A assessment failed');

      setResult(data.result);
      onComplete(data.result);
      if (data.note) setNote(data.note);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <KeyRound size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Module A: Credential Security Center</h2>
            </div>
            <p className="subtitle">
              Evaluates verified email breaches, client-side SHA-1 k-anonymity password exposure,
              zxcvbn-ts strength, and self-reported password reuse.
            </p>
          </div>
          <span className={`badge ${mode === 'mock' ? 'badge-demo' : 'badge-success'}`}>
            {mode === 'mock' ? 'DEMO DATA (Mock)' : 'Live API Mode'}
          </span>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {note && (
          <div className={`alert ${mode === 'mock' ? 'alert-warn' : 'alert-info'}`}>{note}</div>
        )}

        <form onSubmit={handleRunModuleA}>
          <div className="field-group">
            <label className="field-label">Dataset Mode</label>
            <div className="grid-2">
              <label
                className="stat-card"
                style={{ cursor: 'pointer', borderColor: mode === 'live' ? 'var(--primary)' : undefined }}
              >
                <div className="row">
                  <input
                    type="radio"
                    name="cred-mode"
                    checked={mode === 'live'}
                    onChange={() => onModeChange('live')}
                  />
                  <strong>Live Breach &amp; Password APIs</strong>
                </div>
                <div className="stat-label" style={{ marginTop: 4 }}>
                  XposedOrNot / HIBP v3 + live HIBP Pwned Passwords (`Add-Padding: true`)
                </div>
              </label>
              <label
                className="stat-card"
                style={{ cursor: 'pointer', borderColor: mode === 'mock' ? 'var(--medium)' : undefined }}
              >
                <div className="row">
                  <input
                    type="radio"
                    name="cred-mode"
                    checked={mode === 'mock'}
                    onChange={() => onModeChange('mock')}
                  />
                  <strong>Offline Mock Adapter (DEMO DATA)</strong>
                </div>
                <div className="stat-label" style={{ marginTop: 4 }}>
                  Deterministic demo breach catalog for offline presentations
                </div>
              </label>
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cred-pw-input">
              Optional: Test Password Locally (Never Transmitted or Stored)
            </label>
            <input
              id="cred-pw-input"
              type="password"
              className="input"
              value={testPassword}
              onChange={(e) => setTestPassword(e.target.value)}
              placeholder="Evaluated in-browser via zxcvbn-ts and SHA-1 5-char prefix only"
            />
            <div className="row" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTestPassword('password')}
              >
                Test Weak/Pwned Sample
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTestPassword('Correct-Horse-Battery-99!')}
              >
                Test Strong Passphrase
              </button>
              {localPrefixPreview && (
                <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Last SHA-1 prefix transmitted: <code>{localPrefixPreview}</code>
                </span>
              )}
            </div>

            {liveStrength && (
              <div className="stat-card" style={{ marginTop: 12 }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <strong style={{ fontSize: '0.88rem' }}>
                    Client-Side Strength (zxcvbn-ts): {liveStrength.strengthLabel} (
                    {liveStrength.strengthScore}/4)
                  </strong>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Estimated offline crack resistance: <strong>{liveStrength.crackTimeDisplay}</strong>
                  </span>
                </div>
                {liveStrength.feedbackWarning && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--medium)', marginBottom: 4 }}>
                    Warning: {liveStrength.feedbackWarning}
                  </div>
                )}
                {liveStrength.feedbackSuggestions.length > 0 && (
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {liveStrength.feedbackSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <label
            className="row"
            style={{
              padding: '12px 14px',
              borderRadius: 8,
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-elevated)',
              cursor: 'pointer',
              marginBottom: 12,
            }}
          >
            <input
              type="checkbox"
              checked={hasReuseRisk}
              onChange={(e) => setHasReuseRisk(e.target.checked)}
            />
            <span style={{ fontSize: '0.86rem' }}>
              <strong>Self-Reported Reuse:</strong> I reuse this password across multiple online
              accounts
            </span>
          </label>

          {hasReuseRisk && (
            <div className="field-group" style={{ maxWidth: 260 }}>
              <label className="field-label" htmlFor="cred-reuse-count">
                Approximate accounts sharing password
              </label>
              <input
                id="cred-reuse-count"
                type="number"
                min={2}
                max={200}
                className="input"
                value={reusedAcrossCount}
                onChange={(e) => setReusedAcrossCount(Number(e.target.value) || 2)}
              />
            </div>
          )}

          <div className="row-between" style={{ marginTop: 18 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <ShieldAlert size={16} />
              {loading ? 'Running Credential Check...' : 'Run Credential Security Check'}
            </button>
            {result && (
              <button type="button" className="btn btn-secondary" onClick={onProceed}>
                Continue to Privacy Assessment <ArrowRight size={16} />
              </button>
            )}
          </div>
        </form>
      </div>

      {result && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Module A Results ({result.findings.length} Findings)</h3>
              <p className="subtitle">{result.datasetStatus}</p>
            </div>
          </div>

          {result.breaches.length > 0 && (
            <div style={{ marginBottom: 18, overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Breach</th>
                    <th>Domain</th>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Reported Data Categories</th>
                  </tr>
                </thead>
                <tbody>
                  {result.breaches.map((b) => (
                    <tr key={`${b.name}-${b.breachDate}`}>
                      <td><strong>{b.name}</strong></td>
                      <td>{b.domain}</td>
                      <td>{b.breachDate}</td>
                      <td>{b.sourceName}</td>
                      <td>{b.dataClasses.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {result.findings.length === 0 ? (
            <div className="alert alert-success" style={{ marginBottom: 0 }}>
              <ShieldCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              No verified exposures or credential weaknesses found for {result.email}.
            </div>
          ) : (
            result.findings.map((f) => (
              <div key={f.id} className="finding-card">
                <div className="row">
                  <span className={`badge sev-${f.severity}`}>{f.severity}</span>
                  <span className={`badge tier-${f.tier}`}>{f.tier}</span>
                </div>
                <h4>{f.title}</h4>
                <p className="finding-detail">
                  <strong>What is exposed:</strong> {f.whatIsExposed}
                </p>
                <p className="finding-detail">
                  <strong>Why it matters:</strong> {f.whyItMatters}
                </p>
                <p className="finding-detail">
                  <strong>What to do first:</strong> {f.whatToDoFirst}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
