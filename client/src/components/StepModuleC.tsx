import {
  Download,
  FileText,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import type { IdentityProtectionReport } from '../../../shared/types';

interface StepModuleCProps {
  report: IdentityProtectionReport | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

const TIER_LABELS: Record<string, string> = {
  verified_exposure: 'Verified Exposure',
  security_weakness: 'Security Weakness',
  potential_privacy_risk: 'Potential Privacy Risk',
};

export function StepModuleC({
  report,
  loading,
  error,
  onRefresh,
}: StepModuleCProps) {
  function handleDownloadJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `identity-protection-report-${report.reportId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  if (loading) {
    return (
      <div className="card">
        <h2>Generating Identity Protection Report...</h2>
        <p className="subtitle">Aggregating validated findings across Modules A and B.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <div className="alert alert-error">{error}</div>
        <button type="button" className="btn btn-primary" onClick={onRefresh}>
          Retry Report Generation
        </button>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="card">
        <h2>Identity Protection Report</h2>
        <p className="subtitle">Complete at least one assessment module to generate your report.</p>
        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary" onClick={onRefresh}>
            Generate Report
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <FileText size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Identity Protection Report</h2>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Report ID: <code>{report.reportId}</code> • Assessed:{' '}
              <strong>{report.assessedEmail}</strong> • Generated:{' '}
              {new Date(report.generatedAt).toLocaleString()}
            </div>
          </div>

          <div className="row no-print">
            <span
              className={`badge ${report.datasetMode === 'mock'
                ? 'badge-demo'
                : report.datasetMode === 'live'
                  ? 'badge-success'
                  : 'sev-Low'
                }`}
            >
              {report.datasetMode === 'mock'
                ? 'DEMO DATA (Mock)'
                : report.datasetMode === 'live'
                  ? 'Live Dataset'
                  : 'Module A Not Run'}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadJson}>
              <Download size={15} /> Download JSON
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={handlePrint}>
              <Printer size={15} /> Print / Save PDF
            </button>
          </div>
        </div>

        <div className="grid-4" style={{ marginBottom: 14 }}>
          <div className="stat-card">
            <div className="stat-label">Verified Exposures</div>
            <div className="stat-value" style={{ color: '#fda4af' }}>
              {report.summary.byTier.verified_exposure}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Security Weaknesses</div>
            <div className="stat-value" style={{ color: '#fdba74' }}>
              {report.summary.byTier.security_weakness}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Potential Privacy Risks</div>
            <div className="stat-value" style={{ color: '#c4b5fd' }}>
              {report.summary.byTier.potential_privacy_risk}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Highest Severity</div>
            <div style={{ marginTop: 10 }}>
              <span className={`badge sev-${report.highestSeverity}`}>
                {report.highestSeverity}
              </span>
            </div>
            <div className="stat-label" style={{ marginTop: 6 }}>
              Critical: {report.summary.bySeverity.Critical} • High:{' '}
              {report.summary.bySeverity.High} • Med: {report.summary.bySeverity.Medium} • Low:{' '}
              {report.summary.bySeverity.Low}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>What To Do First (Prioritized Remediation Plan)</h3>
        {report.topActions.length === 0 ? (
          <div className="alert alert-success" style={{ marginBottom: 0 }}>
            <ShieldCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            No urgent actions required based on this assessment. Continue using unique passwords
            and phishing-resistant 2FA.
          </div>
        ) : (
          <ol style={{ paddingLeft: 20, margin: 0 }}>
            {report.topActions.map((item) => (
              <li key={item.priority} style={{ marginBottom: 14 }}>
                <div className="row" style={{ marginBottom: 4 }}>
                  <span className={`badge sev-${item.severity}`}>{item.severity}</span>
                  <span className={`badge tier-${item.tier}`}>{TIER_LABELS[item.tier]}</span>
                </div>
                <div style={{ fontWeight: 600 }}>{item.action}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Finding: {item.reason}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="card">
        <h3>Detailed Findings ({report.prioritizedFindings.length})</h3>
        {report.prioritizedFindings.length === 0 ? (
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            No findings recorded in this session.
          </div>
        ) : (
          report.prioritizedFindings.map((f) => (
            <div key={f.id} className="finding-card">
              <div className="row">
                <span className={`badge sev-${f.severity}`}>{f.severity}</span>
                <span className={`badge tier-${f.tier}`}>{f.tier}</span>
                <span className="badge sev-Low">{f.source}</span>
              </div>
              <h4>{f.title}</h4>
              <p className="finding-detail">
                <strong>What was exposed / identified:</strong> {f.whatIsExposed}
              </p>
              <p className="finding-detail">
                <strong>Why it matters:</strong> {f.whyItMatters}
              </p>
              <p className="finding-detail">
                <strong>Recommended action:</strong> {f.whatToDoFirst}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h3>Methodology, Compliance &amp; Limitations</h3>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 0 }}>
          <strong style={{ color: 'var(--text)' }}>
            {report.complianceAndLimitations.framework}
          </strong>{' '}
          (Effective: {report.complianceAndLimitations.effectiveDate}).
        </p>
        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
          {report.complianceAndLimitations.ephemeralNotice}
        </p>
        <ul style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 0 }}>
          {report.complianceAndLimitations.limitations.map((lim, idx) => (
            <li key={idx} style={{ marginBottom: 4 }}>
              {lim}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
