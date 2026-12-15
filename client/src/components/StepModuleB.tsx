import { useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Camera,
  CheckSquare,
  ClipboardList,
  Eye,
  FileCode2,
  FileSearch,
  GitCompare,
  LayoutGrid,
  ListChecks,
  Square,
} from 'lucide-react';
import type {
  ConfirmedDocumentPiiSummary,
  ConsentSession,
  DocumentMetadataSummary,
  ExifMetadataSummary,
  ModuleAResult,
  ModuleBResult,
  PrivacyQuestionnaireInput,
  PrivacyVisibility,
  SeverityLevel,
  UsernameFootprintSummary,
} from '../../../shared/types';
import { PersonalDataScannerPanel } from './privacy/PersonalDataScannerPanel';
import { DocumentMetadataPanel } from './privacy/DocumentMetadataPanel';
import { UsernameFootprintPanel } from './privacy/UsernameFootprintPanel';
import { PhotoPrivacyCenter } from './PhotoPrivacyCenter';

type ModuleBTab =
  | 'overview'
  | 'correlation'
  | 'pii_scanner'
  | 'doc_metadata'
  | 'photo'
  | 'username'
  | 'audit'
  | 'actions';

interface StepModuleBProps {
  session: ConsentSession;
  moduleAResult: ModuleAResult | null;
  exifSummary: ExifMetadataSummary | null;
  onExifUpdated: (summary: ExifMetadataSummary | null) => void;
  existingResult: ModuleBResult | null;
  onComplete: (result: ModuleBResult) => void;
  onProceedToRisk: () => void;
}

const DEFAULT_INPUT: PrivacyQuestionnaireInput = {
  publicFullName: 'public',
  publicPhoneNumber: 'private',
  publicDateOfBirth: 'not_sure',
  publicEmail: 'public',
  publicHomeCityOrAddress: 'private',
  reusedUsername: true,
  predictableUsername: false,
  publicSocialProfilesCount: 2,
  publicProfileDetailsPublic: 'not_sure',
  publicPhotographs: 'public',
  unnecessaryPersonalInfo: 'private',
  evidenceUrls: [],
  exifMetadata: null,
  documentPiiFindings: [],
  documentMetadataSummaries: [],
  usernameFootprints: [],
};

const VISIBILITY_OPTIONS: Array<{ value: PrivacyVisibility; label: string }> = [
  { value: 'public', label: 'Publicly visible' },
  { value: 'private', label: 'Private' },
  { value: 'not_sure', label: 'Not sure' },
  { value: 'not_applicable', label: 'Not applicable' },
];

const AUDIT_FIELDS: Array<{
  key: keyof Pick<
    PrivacyQuestionnaireInput,
    | 'publicFullName'
    | 'publicPhoneNumber'
    | 'publicEmail'
    | 'publicDateOfBirth'
    | 'publicHomeCityOrAddress'
    | 'publicProfileDetailsPublic'
    | 'publicPhotographs'
    | 'unnecessaryPersonalInfo'
  >;
  label: string;
  help: string;
}> = [
  { key: 'publicFullName', label: 'Public Full Name', help: 'Legal name visible on profiles/bios' },
  { key: 'publicPhoneNumber', label: 'Public Phone Number', help: 'Mobile number searchable or visible' },
  { key: 'publicEmail', label: 'Public Email', help: 'Personal email shown on websites/profiles' },
  { key: 'publicDateOfBirth', label: 'Date of Birth Visibility', help: 'Birth day/month/year visible' },
  { key: 'publicHomeCityOrAddress', label: 'Home City / Address', help: 'Location or street info visible' },
  { key: 'publicProfileDetailsPublic', label: 'Public Profile Details', help: 'Workplace, school, or family links' },
  { key: 'publicPhotographs', label: 'Public Photographs', help: 'Unrestricted profile or gallery photos' },
  { key: 'unnecessaryPersonalInfo', label: 'Unnecessary Personal Info', help: 'Extra IDs, routines, or bio details' },
];

const MODULE_B_TABS: Array<{ id: ModuleBTab; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Privacy Overview', icon: LayoutGrid },
  { id: 'correlation', label: 'Breach Correlation', icon: GitCompare },
  { id: 'pii_scanner', label: 'Personal Data Scanner', icon: FileSearch },
  { id: 'doc_metadata', label: 'Document Metadata', icon: FileCode2 },
  { id: 'photo', label: 'Photo Privacy Center', icon: Camera },
  { id: 'username', label: 'Username Footprint', icon: AtSign },
  { id: 'audit', label: 'Privacy Audit', icon: ClipboardList },
  { id: 'actions', label: 'Action Center', icon: ListChecks },
];

export function StepModuleB({
  session,
  moduleAResult,
  exifSummary,
  onExifUpdated,
  existingResult,
  onComplete,
  onProceedToRisk,
}: StepModuleBProps) {
  const [activeTab, setActiveTab] = useState<ModuleBTab>('overview');
  const [input, setInput] = useState<PrivacyQuestionnaireInput>(
    existingResult?.input ?? DEFAULT_INPUT
  );
  const [evidenceText, setEvidenceText] = useState(
    (existingResult?.input.evidenceUrls ?? []).join('\n')
  );
  const [documentPii, setDocumentPii] = useState<ConfirmedDocumentPiiSummary[]>(
    existingResult?.input.documentPiiFindings ?? []
  );
  const [docMetadataSummaries, setDocMetadataSummaries] = useState<DocumentMetadataSummary[]>(
    existingResult?.input.documentMetadataSummaries ?? []
  );
  const [usernameFootprints, setUsernameFootprints] = useState<UsernameFootprintSummary[]>(
    existingResult?.input.usernameFootprints ?? []
  );
  const [scannedFilesCount, setScannedFilesCount] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>(
    existingResult?.completedActionIds ?? []
  );
  const [actionSevFilter, setActionSevFilter] = useState<'all' | SeverityLevel>('all');
  const [actionSourceFilter, setActionSourceFilter] = useState<string>('all');
  const [actionStatusFilter, setActionStatusFilter] = useState<'all' | 'pending' | 'completed'>(
    'all'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ModuleBResult | null>(existingResult);

  const breachedCategories = Array.from(
    new Set((moduleAResult?.breaches ?? []).flatMap((b) => b.dataClasses))
  );

  async function runPrivacySync() {
    setError(null);
    setLoading(true);
    try {
      const evidenceUrls = evidenceText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);

      const payload: PrivacyQuestionnaireInput = {
        ...input,
        evidenceUrls,
        exifMetadata: exifSummary,
        documentPiiFindings: documentPii,
        documentMetadataSummaries: docMetadataSummaries,
        usernameFootprints,
      };

      const res = await fetch('/api/privacy/assess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-id': session.sessionId,
        },
        body: JSON.stringify({
          input: payload,
          completedActionIds: completedIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Privacy analysis failed');
      setResult(data);
      onComplete(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleActionCompleted(findingId: string) {
    const next = completedIds.includes(findingId)
      ? completedIds.filter((id) => id !== findingId)
      : [...completedIds, findingId];
    setCompletedIds(next);

    if (result) {
      const updated = { ...result, completedActionIds: next };
      setResult(updated);
      onComplete(updated);
    }

    await fetch('/api/privacy/actions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-session-id': session.sessionId,
      },
      body: JSON.stringify({ completedActionIds: next }),
    }).catch(() => {});
  }

  const findings = result?.findings ?? [];
  const criticalHighCount = findings.filter(
    (f) => f.severity === 'Critical' || f.severity === 'High'
  ).length;
  const pendingActionsCount = findings.filter((f) => !completedIds.includes(f.id)).length;
  const usernameReuseCount = usernameFootprints.filter((u) => u.isReusedAcrossPlatforms).length;

  const bySource = findings.reduce<Record<string, number>>((acc, f) => {
    const src = String(f.metadata?.privacySourceType ?? 'privacy_audit');
    acc[src] = (acc[src] ?? 0) + 1;
    return acc;
  }, {});

  const correlationFindings = findings.filter(
    (f) => f.metadata?.privacySourceType === 'breach_correlation'
  );

  const filteredActions = findings.filter((f) => {
    if (actionSevFilter !== 'all' && f.severity !== actionSevFilter) return false;
    const src = String(f.metadata?.privacySourceType ?? 'privacy_audit');
    if (actionSourceFilter !== 'all' && src !== actionSourceFilter) return false;
    const isDone = completedIds.includes(f.id);
    if (actionStatusFilter === 'pending' && isDone) return false;
    if (actionStatusFilter === 'completed' && !isDone) return false;
    return true;
  });

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <Eye size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Module B: Advanced Privacy Intelligence Center</h2>
            </div>
            <p className="subtitle">
              Combine local file &amp; metadata scanning, username reuse, breach correlation, and
              privacy audit evidence into standardized <code>potential_privacy_risk</code> findings.
            </p>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={loading}
              onClick={runPrivacySync}
            >
              {loading ? 'Analyzing...' : 'Run / Sync Privacy Intelligence'}
            </button>
            {result && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onProceedToRisk}
              >
                Continue to Risk Analysis <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        <div
          className="row"
          role="tablist"
          aria-label="Privacy Intelligence sections"
          style={{
            borderTop: '1px solid var(--border)',
            paddingTop: 12,
            gap: 6,
          }}
        >
          {MODULE_B_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {activeTab === 'overview' && (
        <div>
          <div className="card">
            <h3>Privacy Intelligence Overview</h3>
            <div className="grid-4" style={{ marginBottom: 14 }}>
              <div className="stat-card">
                <div className="stat-label">Total Privacy Findings</div>
                <div className="stat-value">{findings.length}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Critical &amp; High</div>
                <div className="stat-value" style={{ color: 'var(--critical)' }}>
                  {criticalHighCount}
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Files &amp; Photos Scanned</div>
                <div className="stat-value">
                  {scannedFilesCount + docMetadataSummaries.length + (exifSummary ? 1 : 0)}
                </div>
                <div className="stat-label">
                  {scannedFilesCount} PII • {docMetadataSummaries.length} Doc •{' '}
                  {exifSummary ? 1 : 0} Photo
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Pending Actions</div>
                <div className="stat-value" style={{ color: 'var(--medium)' }}>
                  {pendingActionsCount}
                </div>
                <div className="stat-label">{usernameReuseCount} username reuse(s)</div>
              </div>
            </div>

            {Object.keys(bySource).length > 0 ? (
              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: '0.9rem' }}>
                  Findings by Evidence Source
                </h4>
                <div className="row">
                  {Object.entries(bySource).map(([src, count]) => (
                    <span key={src} className="badge tier-potential_privacy_risk">
                      {src.replace(/_/g, ' ')}: {count}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="alert alert-info" style={{ marginBottom: 0 }}>
                Use the scanners above (Personal Data Scanner, Document Metadata, Photo Privacy
                Center, Username Footprint, or Privacy Audit), then click{' '}
                <strong>Run / Sync Privacy Intelligence</strong> to generate evidence-based
                findings.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'correlation' && (
        <div className="card">
          <h3>Breach Intelligence Correlation Engine</h3>
          <p className="subtitle" style={{ marginBottom: 14 }}>
            Cross-references Module A breach categories with Module B evidence while separating
            confirmed facts from inferred correlations.
          </p>

          {breachedCategories.length > 0 ? (
            <div className="alert alert-info">
              <strong>Module A Categories:</strong> {breachedCategories.join(', ')}
            </div>
          ) : (
            <div className="alert alert-info">
              No Module A breach categories loaded yet (or 0 breaches found). Correlation still
              checks public PII combinations and photo GPS metadata.
            </div>
          )}

          {!result ? (
            <button type="button" className="btn btn-primary" onClick={runPrivacySync}>
              Run Correlation Analysis
            </button>
          ) : correlationFindings.length === 0 ? (
            <div className="alert alert-success" style={{ marginBottom: 0 }}>
              No high-risk correlations triggered for your current inputs.
            </div>
          ) : (
            correlationFindings.map((f) => (
              <div key={f.id} className="finding-card">
                <div className="row">
                  <span className={`badge sev-${f.severity}`}>{f.severity}</span>
                  <span className={`badge tier-${f.tier}`}>{f.tier}</span>
                  {f.evidenceLabel && <span className="badge sev-Low">{f.evidenceLabel}</span>}
                </div>
                <h4>{f.title}</h4>
                <p className="finding-detail">
                  <strong>Detected:</strong> {f.whatIsExposed}
                </p>
                {f.confirmedFacts && (
                  <p className="finding-detail">
                    <strong>Confirmed facts:</strong> {f.confirmedFacts.join(' | ')}
                  </p>
                )}
                {f.inferredContext && (
                  <p className="finding-detail">
                    <strong>Inferred / Limitations:</strong> {f.inferredContext.join(' | ')}
                  </p>
                )}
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
      )}

      {activeTab === 'pii_scanner' && (
        <PersonalDataScannerPanel
          confirmedFindings={documentPii}
          scannedFilesCount={scannedFilesCount}
          onUpdateConfirmed={(nextFindings, delta) => {
            setDocumentPii(nextFindings);
            if (delta > 0) setScannedFilesCount((c) => c + delta);
          }}
        />
      )}

      {activeTab === 'doc_metadata' && (
        <DocumentMetadataPanel
          summaries={docMetadataSummaries}
          onSummariesChange={setDocMetadataSummaries}
        />
      )}

      {activeTab === 'photo' && (
        <PhotoPrivacyCenter exifSummary={exifSummary} onExifUpdated={onExifUpdated} />
      )}

      {activeTab === 'username' && (
        <UsernameFootprintPanel
          footprints={usernameFootprints}
          onFootprintsChange={setUsernameFootprints}
        />
      )}

      {activeTab === 'audit' && (
        <div className="card">
          <h3>Personal Privacy Audit (User-Reported)</h3>
          <p className="subtitle" style={{ marginBottom: 14 }}>
            Self-reported answers complement automated scanners and are always labelled{' '}
            <code>self_reported</code>—never presented as independently verified facts.
          </p>

          <div className="grid-2" style={{ marginBottom: 16 }}>
            {AUDIT_FIELDS.map((field) => (
              <div key={field.key} className="stat-card">
                <label className="field-label" htmlFor={`audit-${field.key}`}>
                  {field.label}
                </label>
                <div className="stat-label" style={{ marginBottom: 8 }}>
                  {field.help}
                </div>
                <select
                  id={`audit-${field.key}`}
                  className="select"
                  value={input[field.key]}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      [field.key]: e.target.value as PrivacyVisibility,
                    }))
                  }
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="grid-3" style={{ marginBottom: 16 }}>
            <label className="stat-card" style={{ cursor: 'pointer' }}>
              <div className="row">
                <input
                  type="checkbox"
                  checked={input.reusedUsername}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, reusedUsername: e.target.checked }))
                  }
                />
                <strong>Username Reused</strong>
              </div>
            </label>
            <label className="stat-card" style={{ cursor: 'pointer' }}>
              <div className="row">
                <input
                  type="checkbox"
                  checked={input.predictableUsername}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, predictableUsername: e.target.checked }))
                  }
                />
                <strong>Predictable Username</strong>
              </div>
            </label>
            <div className="stat-card">
              <label className="field-label" htmlFor="audit-social-count">
                Public Social Profiles Count
              </label>
              <input
                id="audit-social-count"
                type="number"
                min={0}
                max={100}
                className="input"
                value={input.publicSocialProfilesCount}
                onChange={(e) =>
                  setInput((prev) => ({
                    ...prev,
                    publicSocialProfilesCount: Number(e.target.value) || 0,
                  }))
                }
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="audit-urls">
              Optional Supporting Evidence URLs (One per line, no automatic crawling)
            </label>
            <textarea
              id="audit-urls"
              rows={2}
              className="input"
              value={evidenceText}
              onChange={(e) => setEvidenceText(e.target.value)}
              placeholder="https://example.com/my-public-profile"
            />
          </div>

          <button type="button" className="btn btn-primary" disabled={loading} onClick={runPrivacySync}>
            {loading ? 'Saving Audit...' : 'Save Audit & Update Privacy Findings'}
          </button>
        </div>
      )}

      {activeTab === 'actions' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Privacy Action Center</h3>
              <p className="subtitle">
                Track remediation steps in ephemeral session state. Completing an item does not
                modify external accounts automatically.
              </p>
            </div>
            <div className="row">
              <select
                aria-label="Filter actions by severity"
                className="select"
                style={{ width: 'auto' }}
                value={actionSevFilter}
                onChange={(e) => setActionSevFilter(e.target.value as 'all' | SeverityLevel)}
              >
                <option value="all">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <select
                aria-label="Filter actions by source"
                className="select"
                style={{ width: 'auto' }}
                value={actionSourceFilter}
                onChange={(e) => setActionSourceFilter(e.target.value)}
              >
                <option value="all">All Sources</option>
                <option value="breach_correlation">Breach Correlation</option>
                <option value="personal_data_scanner">Personal Data Scanner</option>
                <option value="document_metadata">Document Metadata</option>
                <option value="photo_exif">Photo EXIF</option>
                <option value="username_footprint">Username Footprint</option>
                <option value="privacy_audit">Privacy Audit</option>
              </select>
              <select
                aria-label="Filter actions by status"
                className="select"
                style={{ width: 'auto' }}
                value={actionStatusFilter}
                onChange={(e) =>
                  setActionStatusFilter(e.target.value as 'all' | 'pending' | 'completed')
                }
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          {!result ? (
            <button type="button" className="btn btn-primary" onClick={runPrivacySync}>
              Generate Privacy Actions
            </button>
          ) : filteredActions.length === 0 ? (
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              No privacy remediation actions match the current filter.
            </div>
          ) : (
            filteredActions.map((f) => {
              const done = completedIds.includes(f.id);
              const src = String(f.metadata?.privacySourceType ?? 'privacy_audit');
              return (
                <div key={f.id} className="finding-card" style={{ opacity: done ? 0.72 : 1 }}>
                  <div className="row-between">
                    <div className="row">
                      <span className={`badge sev-${f.severity}`}>{f.severity}</span>
                      <span className={`badge tier-${f.tier}`}>{f.tier}</span>
                      <span className="badge sev-Low">{src.replace(/_/g, ' ')}</span>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${done ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => toggleActionCompleted(f.id)}
                    >
                      {done ? <CheckSquare size={14} /> : <Square size={14} />}
                      {done ? 'Completed (Undo)' : 'Mark Completed'}
                    </button>
                  </div>
                  <h4>{f.title}</h4>
                  <p className="finding-detail">
                    <strong>Evidence:</strong> {f.whatIsExposed}
                  </p>
                  <p className="finding-detail">
                    <strong>Why it matters:</strong> {f.whyItMatters}
                  </p>
                  <p className="finding-detail">
                    <strong>Recommended action:</strong> {f.whatToDoFirst}
                  </p>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
