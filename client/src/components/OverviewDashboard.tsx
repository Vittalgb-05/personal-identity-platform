import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Eye,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  ConsentSession,
  IdentityProtectionReport,
  ModuleAResult,
  ModuleBResult,
} from '../../../shared/types';

export type NavSection =
  | 'overview'
  | 'credentials'
  | 'privacy'
  | 'photo'
  | 'risk'
  | 'report'
  | 'settings';

interface OverviewDashboardProps {
  session: ConsentSession | null;
  moduleAResult: ModuleAResult | null;
  moduleBResult: ModuleBResult | null;
  report: IdentityProtectionReport | null;
  onNavigate: (section: NavSection) => void;
}

export function OverviewDashboard({
  session,
  moduleAResult,
  moduleBResult,
  report,
  onNavigate,
}: OverviewDashboardProps) {
  const verified = Boolean(session?.otpVerified);
  const completedModules = [verified, Boolean(moduleAResult), Boolean(moduleBResult)].filter(
    Boolean
  ).length;
  const progressPct = Math.round((completedModules / 3) * 100);

  const byTier = report?.summary.byTier ?? {
    verified_exposure: moduleAResult?.findings.filter((f) => f.tier === 'verified_exposure').length ?? 0,
    security_weakness: moduleAResult?.findings.filter((f) => f.tier === 'security_weakness').length ?? 0,
    potential_privacy_risk: moduleBResult?.findings.length ?? 0,
  };

  const allFindings = [
    ...(moduleAResult?.findings ?? []),
    ...(moduleBResult?.findings ?? []),
  ];

  const bySeverity = report?.summary.bySeverity ?? {
    Critical: allFindings.filter((f) => f.severity === 'Critical').length,
    High: allFindings.filter((f) => f.severity === 'High').length,
    Medium: allFindings.filter((f) => f.severity === 'Medium').length,
    Low: allFindings.filter((f) => f.severity === 'Low').length,
  };

  const totalFindings =
    byTier.verified_exposure + byTier.security_weakness + byTier.potential_privacy_risk;

  const nextActionTarget: NavSection = !verified
    ? 'credentials'
    : !moduleAResult
      ? 'credentials'
      : !moduleBResult
        ? 'privacy'
        : 'report';

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Digital Identity Overview</h2>
            <p className="subtitle">
              Discover what is exposed, understand why it matters, and take action without opaque
              risk scores.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate(nextActionTarget)}
          >
            {!verified
              ? 'Start Security Assessment'
              : completedModules < 3
                ? 'Continue Assessment'
                : 'View Protection Report'}
            <ArrowRight size={16} />
          </button>
        </div>

        <div style={{ marginBottom: 18 }}>
          <div className="row-between" style={{ marginBottom: 6, fontSize: '0.84rem' }}>
            <span style={{ color: '#cbd5e1', fontWeight: 600 }}>
              Assessment Progress: {completedModules} / 3 Core Stages Completed
            </span>
            <span style={{ color: '#94a3b8' }}>{progressPct}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="grid-4">
          <div className="stat-card">
            <div className="stat-label">Total Findings</div>
            <div className="stat-value">{totalFindings}</div>
            <div className="stat-label">Validated across modules</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Verified Exposures</div>
            <div className="stat-value" style={{ color: '#fda4af' }}>
              {byTier.verified_exposure}
            </div>
            <div className="stat-label">Confirmed breach matches</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Security Weaknesses</div>
            <div className="stat-value" style={{ color: '#fdba74' }}>
              {byTier.security_weakness}
            </div>
            <div className="stat-label">Credential hygiene risks</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Potential Privacy Risks</div>
            <div className="stat-value" style={{ color: '#c4b5fd' }}>
              {byTier.potential_privacy_risk}
            </div>
            <div className="stat-label">PII &amp; photo metadata</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Severity Distribution</h3>
          <p className="subtitle" style={{ marginBottom: 14 }}>
            Deterministic remediation priority—not a probability of compromise.
          </p>
          <div className="grid-2">
            {(['Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
              <div key={sev} className="stat-card">
                <div className="row-between">
                  <span className={`badge sev-${sev}`}>{sev}</span>
                  <strong style={{ fontSize: '1.25rem' }}>{bySeverity[sev]}</strong>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3>Assessment Activity</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="row">
                <ShieldCheck size={17} color={verified ? '#34d399' : '#64748b'} />
                <span style={{ fontSize: '0.88rem' }}>Consent &amp; Email OTP</span>
              </div>
              <span className={`badge ${verified ? 'badge-success' : 'sev-Low'}`}>
                {verified ? 'Verified' : 'Pending'}
              </span>
            </div>

            <div className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="row">
                <KeyRound size={17} color={moduleAResult ? '#34d399' : '#64748b'} />
                <span style={{ fontSize: '0.88rem' }}>Module A: Credential Security</span>
              </div>
              <span className={`badge ${moduleAResult ? 'badge-success' : 'sev-Low'}`}>
                {moduleAResult ? `${moduleAResult.findings.length} findings (${moduleAResult.mode})` : 'Not run'}
              </span>
            </div>

            <div className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="row">
                <Eye size={17} color={moduleBResult ? '#34d399' : '#64748b'} />
                <span style={{ fontSize: '0.88rem' }}>Module B: Privacy &amp; Correlation</span>
              </div>
              <span className={`badge ${moduleBResult ? 'badge-success' : 'sev-Low'}`}>
                {moduleBResult ? `${moduleBResult.findings.length} findings` : 'Not run'}
              </span>
            </div>

            <div className="row-between" style={{ padding: '8px 0' }}>
              <div className="row">
                <Activity size={17} color={report ? '#34d399' : '#64748b'} />
                <span style={{ fontSize: '0.88rem' }}>Module C: Protection Report</span>
              </div>
              <span className={`badge ${report ? 'badge-success' : 'sev-Low'}`}>
                {report ? 'Ready' : 'Pending'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Top Recommended Actions</h3>
            <p className="subtitle">
              Prioritized actions derived directly from your verified and self-reported findings.
            </p>
          </div>
          {report && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('report')}
            >
              Open Full Report
            </button>
          )}
        </div>

        {!report || report.topActions.length === 0 ? (
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            <ShieldAlert size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {totalFindings === 0
              ? 'Run Credential Security and Privacy Assessment to populate prioritized recommendations.'
              : 'No urgent actions detected in your current assessment.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {report.topActions.slice(0, 4).map((act) => (
              <div key={act.priority} className="finding-card" style={{ marginBottom: 0 }}>
                <div className="row" style={{ marginBottom: 6 }}>
                  <span className={`badge sev-${act.severity}`}>{act.severity}</span>
                  <span className={`badge tier-${act.tier}`}>{act.tier}</span>
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                  {act.priority}. {act.action}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 3 }}>
                  <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  {act.reason}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
