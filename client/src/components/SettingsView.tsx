import { Settings, Trash2 } from 'lucide-react';
import type { ConsentSession } from '../../../shared/types';

interface SettingsViewProps {
  mode: 'mock' | 'live';
  onModeChange: (mode: 'mock' | 'live') => void;
  session: ConsentSession | null;
  onRequestErase: () => void;
}

export function SettingsView({
  mode,
  onModeChange,
  session,
  onRequestErase,
}: SettingsViewProps) {
  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <Settings size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Settings &amp; Session Controls</h2>
            </div>
            <p className="subtitle">
              Configure breach dataset mode and manage your ephemeral in-memory session.
            </p>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label">Default Breach Adapter Mode</label>
          <div className="grid-2">
            <label
              className="stat-card"
              style={{ cursor: 'pointer', borderColor: mode === 'live' ? 'var(--primary)' : undefined }}
            >
              <div className="row">
                <input
                  type="radio"
                  name="settings-mode"
                  checked={mode === 'live'}
                  onChange={() => onModeChange('live')}
                />
                <strong>Live Breach &amp; Password APIs</strong>
              </div>
              <div className="stat-label" style={{ marginTop: 4 }}>
                Uses XposedOrNot / HIBP v3 + live HIBP Pwned Passwords Range API.
              </div>
            </label>

            <label
              className="stat-card"
              style={{ cursor: 'pointer', borderColor: mode === 'mock' ? 'var(--medium)' : undefined }}
            >
              <div className="row">
                <input
                  type="radio"
                  name="settings-mode"
                  checked={mode === 'mock'}
                  onChange={() => onModeChange('mock')}
                />
                <strong>Offline Mock Adapter (DEMO DATA)</strong>
              </div>
              <div className="stat-label" style={{ marginTop: 4 }}>
                Uses synthetic demo breach catalog for offline presentations.
              </div>
            </label>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Ephemeral Session Information</h3>
        {!session ? (
          <div className="alert alert-info" style={{ marginBottom: 0 }}>
            No active session in memory.
          </div>
        ) : (
          <div>
            <table className="table" style={{ marginBottom: 16 }}>
              <tbody>
                <tr>
                  <th>Verified Email</th>
                  <td>{session.email}</td>
                </tr>
                <tr>
                  <th>Consent Accepted</th>
                  <td>{new Date(session.consentTimestamp).toLocaleString()}</td>
                </tr>
                <tr>
                  <th>OTP Mode</th>
                  <td>{session.otpMode === 'smtp' ? 'Real SMTP Email' : 'Dev Simulated'}</td>
                </tr>
                <tr>
                  <th>Session Expires</th>
                  <td>{new Date(session.sessionExpiresAt).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <button type="button" className="btn btn-danger" onClick={onRequestErase}>
              <Trash2 size={15} /> Clear Session &amp; Erase My Data
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
