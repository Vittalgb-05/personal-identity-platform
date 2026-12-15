import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Eye,
  FileText,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  Menu,
  RotateCcw,
  Settings,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ConsentSession,
  ExifMetadataSummary,
  IdentityProtectionReport,
  ModuleAResult,
  ModuleBResult,
} from '../../shared/types';
import { OverviewDashboard, type NavSection } from './components/OverviewDashboard';
import { StepConsent } from './components/StepConsent';
import { StepModuleA } from './components/StepModuleA';
import { StepModuleB } from './components/StepModuleB';
import { PhotoPrivacyCenter } from './components/PhotoPrivacyCenter';
import { RiskAnalysisView } from './components/RiskAnalysisView';
import { StepModuleC } from './components/StepModuleC';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'credentials', label: 'Credential Security', icon: KeyRound },
  { id: 'privacy', label: 'Privacy Assessment', icon: Eye },
  { id: 'photo', label: 'Photo Privacy Center', icon: Camera },
  { id: 'risk', label: 'Risk Analysis', icon: Layers },
  { id: 'report', label: 'Protection Report', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adapterMode, setAdapterMode] = useState<'mock' | 'live'>('live');
  const [session, setSession] = useState<ConsentSession | null>(null);
  const [moduleAResult, setModuleAResult] = useState<ModuleAResult | null>(null);
  const [moduleBResult, setModuleBResult] = useState<ModuleBResult | null>(null);
  const [exifSummary, setExifSummary] = useState<ExifMetadataSummary | null>(null);
  const [report, setReport] = useState<IdentityProtectionReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [showEraseModal, setShowEraseModal] = useState(false);

  const verified = Boolean(session?.otpVerified);
  const completedStages = [verified, Boolean(moduleAResult), Boolean(moduleBResult)].filter(
    Boolean
  ).length;

  const fetchReport = useCallback(async () => {
    if (!session?.otpVerified) return;
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch(`/api/report/${session.sessionId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate report');
      setReport(data);
    } catch (err) {
      setReportError((err as Error).message);
    } finally {
      setReportLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if ((section === 'risk' || section === 'report') && verified) {
      fetchReport();
    }
  }, [section, verified, fetchReport]);

  async function handleClearSession() {
    if (session?.sessionId) {
      await fetch('/api/session/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.sessionId }),
      }).catch(() => {});
    }
    setSession(null);
    setModuleAResult(null);
    setModuleBResult(null);
    setExifSummary(null);
    setReport(null);
    setReportError(null);
    setShowEraseModal(false);
    setSection('overview');
  }

  function navigateTo(target: NavSection) {
    setSection(target);
    setMobileMenuOpen(false);
  }

  const requiresVerification =
    section === 'credentials' ||
    section === 'privacy' ||
    section === 'risk' ||
    section === 'report';

  return (
    <div className="saas-layout">
      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Shield size={20} />
          </div>
          <div>
            <div className="brand-title">Personal Identity</div>
            <div className="brand-sub">Protection Platform</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${section === item.id ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                <span className="nav-item-left">
                  <Icon size={16} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="row" style={{ marginBottom: 4 }}>
            <Lock size={13} color="#34d399" />
            <span>Zero Raw Password Storage</span>
          </div>
          <div>Ephemeral In-Memory Session</div>
        </div>
      </aside>

      <div className="main-column">
        <header className="top-header no-print">
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              aria-label="Toggle navigation"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
            <span className={`badge ${verified ? 'badge-success' : 'sev-Low'}`}>
              {verified ? 'Session Verified' : 'Verification Required'}
            </span>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Progress: {completedStages}/3 stages
            </span>
            {session?.email && (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                • {session.email}
              </span>
            )}
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigateTo(verified ? 'credentials' : 'credentials')}
            >
              <RotateCcw size={14} /> Start New Assessment
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={!session && !moduleAResult && !moduleBResult && !exifSummary}
              onClick={() => setShowEraseModal(true)}
            >
              <Trash2 size={14} /> Clear Session &amp; Erase My Data
            </button>
          </div>
        </header>

        <main className="main-content">
          {section === 'overview' && (
            <OverviewDashboard
              session={session}
              moduleAResult={moduleAResult}
              moduleBResult={moduleBResult}
              report={report}
              onNavigate={navigateTo}
            />
          )}

          {requiresVerification && !verified && (
            <StepConsent
              session={session}
              onSessionVerified={(verifiedSession) => {
                setSession(verifiedSession);
              }}
            />
          )}

          {section === 'credentials' && verified && session && (
            <StepModuleA
              session={session}
              mode={adapterMode}
              onModeChange={setAdapterMode}
              existingResult={moduleAResult}
              onComplete={(res) => {
                setModuleAResult(res);
              }}
              onProceed={() => navigateTo('privacy')}
            />
          )}

          {section === 'privacy' && verified && session && (
            <StepModuleB
              session={session}
              moduleAResult={moduleAResult}
              exifSummary={exifSummary}
              onExifUpdated={(summary) => setExifSummary(summary)}
              existingResult={moduleBResult}
              onComplete={(res) => {
                setModuleBResult(res);
              }}
              onProceedToRisk={() => navigateTo('risk')}
            />
          )}

          {section === 'photo' && (
            <PhotoPrivacyCenter
              exifSummary={exifSummary}
              onExifUpdated={(summary) => setExifSummary(summary)}
            />
          )}

          {section === 'risk' && verified && (
            <RiskAnalysisView
              report={report}
              loading={reportLoading}
              onRefreshReport={fetchReport}
              onOpenReport={() => navigateTo('report')}
            />
          )}

          {section === 'report' && verified && (
            <StepModuleC
              report={report}
              loading={reportLoading}
              error={reportError}
              onRefresh={fetchReport}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              mode={adapterMode}
              onModeChange={setAdapterMode}
              session={session}
              onRequestErase={() => setShowEraseModal(true)}
            />
          )}
        </main>
      </div>

      {showEraseModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 style={{ marginTop: 0 }}>Clear Session &amp; Erase My Data?</h3>
            <p className="subtitle" style={{ marginBottom: 18 }}>
              This will immediately delete your ephemeral in-memory session, consent record,
              Module A/B findings, and local photo inspection state.
            </p>
            <div className="row-between">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowEraseModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleClearSession}
              >
                <Trash2 size={15} /> Yes, Erase Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
