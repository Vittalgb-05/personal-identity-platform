import { useState } from 'react';
import { AtSign, Plus, Trash2 } from 'lucide-react';
import type { UsernameFootprintSummary } from '../../../../shared/types';
import {
  analyzeUsernames,
  validateUsername,
} from '../../../../privacy/usernameAnalyzer';

interface UsernameFootprintPanelProps {
  footprints: UsernameFootprintSummary[];
  onFootprintsChange: (next: UsernameFootprintSummary[]) => void;
}

const COMMON_PLATFORMS = ['GitHub', 'Instagram', 'Reddit', 'X / Twitter', 'LinkedIn', 'Discord'];

export function UsernameFootprintPanel({
  footprints,
  onFootprintsChange,
}: UsernameFootprintPanelProps) {
  const [usernameInput, setUsernameInput] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['GitHub', 'Instagram']);
  const [customPlatform, setCustomPlatform] = useState('');
  const [error, setError] = useState<string | null>(null);

  function togglePlatform(p: string) {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validateUsername(usernameInput)) {
      setError('Enter a valid username (2–64 characters: letters, numbers, ., _, -).');
      return;
    }

    const platforms = [...selectedPlatforms];
    if (customPlatform.trim()) {
      platforms.push(customPlatform.trim());
    }
    if (platforms.length === 0) {
      setError('Select at least one platform where you use this username.');
      return;
    }

    const combined = [
      ...footprints.map((f) => ({
        username: f.username,
        platforms: f.declaredPlatforms,
      })),
      { username: usernameInput, platforms },
    ];
    onFootprintsChange(analyzeUsernames(combined));
    setUsernameInput('');
    setCustomPlatform('');
  }

  function handleRemove(normalized: string) {
    onFootprintsChange(footprints.filter((f) => f.normalizedUsername !== normalized));
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <AtSign size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Username Footprint Analyzer</h2>
            </div>
            <p className="subtitle">
              Analyze cross-platform username reuse based on your declared accounts—without
              scraping restricted sites or attempting unauthorized enumeration.
            </p>
          </div>
          {footprints.length > 0 && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onFootprintsChange([])}
            >
              <Trash2 size={14} /> Clear All Usernames
            </button>
          )}
        </div>

        <div className="alert alert-info">
          <strong>Evidence Distinction:</strong> Results here represent{' '}
          <em>user-declared reuse</em> across platforms. Confirmed account ownership on external
          services requires separate verification.
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleAdd}>
          <div className="field-group">
            <label className="field-label" htmlFor="uf-username">
              Username / Handle
            </label>
            <input
              id="uf-username"
              type="text"
              className="input"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="e.g. user_2005"
            />
          </div>

          <div className="field-group">
            <label className="field-label">Declared Platforms Using This Handle</label>
            <div className="row" style={{ marginBottom: 8 }}>
              {COMMON_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn-sm ${
                    selectedPlatforms.includes(p) ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => togglePlatform(p)}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="input"
              style={{ maxWidth: 280 }}
              value={customPlatform}
              onChange={(e) => setCustomPlatform(e.target.value)}
              placeholder="Other platform (optional)"
            />
          </div>

          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Add &amp; Analyze Reuse
          </button>
        </form>
      </div>

      {footprints.length > 0 && (
        <div className="card">
          <h3>Declared Username Reuse Summary</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Declared Platforms</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {footprints.map((fp) => (
                <tr key={fp.normalizedUsername}>
                  <td><code>{fp.username}</code></td>
                  <td>{fp.declaredPlatforms.join(', ')}</td>
                  <td>
                    <span
                      className={`badge ${
                        fp.isReusedAcrossPlatforms ? 'sev-Medium' : 'sev-Low'
                      }`}
                    >
                      {fp.isReusedAcrossPlatforms
                        ? `User-Declared Reuse (${fp.declaredPlatforms.length})`
                        : 'Single Platform'}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleRemove(fp.normalizedUsername)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
