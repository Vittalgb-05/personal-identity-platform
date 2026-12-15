import { useState } from 'react';
import { ArrowRight, Layers, ShieldCheck } from 'lucide-react';
import type {
  EvidenceTier,
  IdentityProtectionReport,
  SeverityLevel,
} from '../../../shared/types';

interface RiskAnalysisViewProps {
  report: IdentityProtectionReport | null;
  loading: boolean;
  onRefreshReport: () => void;
  onOpenReport: () => void;
}

export function RiskAnalysisView({
  report,
  loading,
  onRefreshReport,
  onOpenReport,
}: RiskAnalysisViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | EvidenceTier>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | SeverityLevel>('all');

  if (loading) {
    return (
      <div className="card">
        <h2>Validating &amp; Aggregating Findings...</h2>
        <p className="subtitle">
          Running canonical Zod schema validation, deduplication, and deterministic severity rules.
        </p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="card">
        <h2>Module C: Risk Analysis Engine</h2>
        <p className="subtitle">
          Run Credential Security (Module A) and/or Privacy Assessment (Module B) first, then
          refresh risk analysis.
        </p>
        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary" onClick={onRefreshReport}>
            Run Risk Aggregation
          </button>
        </div>
      </div>
    );
  }

  const filtered = report.prioritizedFindings.filter((f) => {
    if (tierFilter !== 'all' && f.tier !== tierFilter) return false;
    if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
    return true;
  });

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <Layers size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Module C: Intelligent Risk Analysis</h2>
            </div>
            <p className="subtitle">
              Strict three-tier separation with canonical Zod validation and deterministic
              deduplication—zero opaque scores.
            </p>
          </div>
          <div className="row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onRefreshReport}>
              Re-run Aggregation
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenReport}>
              Open Protection Report <ArrowRight size={14} />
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
              {report.deduplicatedCount} duplicate(s) removed
            </div>
          </div>
        </div>

        <div className="alert alert-success" style={{ marginBottom: 0 }}>
          <ShieldCheck size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          All {report.summary.totalFindings} findings passed canonical Zod schema validation.
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0 }}>Filtered Findings ({filtered.length})</h3>
          <div className="row">
            <select
              aria-label="Filter by evidence tier"
              className="select"
              style={{ width: 'auto' }}
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as 'all' | EvidenceTier)}
            >
              <option value="all">All Evidence Tiers</option>
              <option value="verified_exposure">verified_exposure</option>
              <option value="security_weakness">security_weakness</option>
              <option value="potential_privacy_risk">potential_privacy_risk</option>
            </select>
            <select
              aria-label="Filter by severity"
              className="select"
              style={{ width: 'auto' }}
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | SeverityLevel)}
            >
              <option value="all">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            No findings match the selected filter.
          </div>
        ) : (
          filtered.map((f) => (
            <div key={f.id} className="finding-card">
              <div className="row">
                <span className={`badge sev-${f.severity}`}>{f.severity}</span>
                <span className={`badge tier-${f.tier}`}>{f.tier}</span>
                <span className="badge sev-Low">{f.source}</span>
              </div>
              <h4>{f.title}</h4>
              <p className="finding-detail">
                <strong>What is exposed:</strong> {f.whatIsExposed}
              </p>
              <p className="finding-detail">
                <strong>What to do first:</strong> {f.whatToDoFirst}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
