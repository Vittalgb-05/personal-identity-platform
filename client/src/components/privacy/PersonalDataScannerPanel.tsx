import { useRef, useState } from 'react';
import { Check, FileSearch, Trash2, Upload, X } from 'lucide-react';
import type { ConfirmedDocumentPiiSummary } from '../../../../shared/types';
import { extractDocumentTextLocally } from '../../../../privacy/client/fileTextExtractor';
import {
  detectPiiInText,
  type DetectedPiiMatch,
} from '../../../../privacy/client/piiDetector';

interface PersonalDataScannerPanelProps {
  confirmedFindings: ConfirmedDocumentPiiSummary[];
  scannedFilesCount: number;
  onUpdateConfirmed: (
    findings: ConfirmedDocumentPiiSummary[],
    filesScannedDelta: number
  ) => void;
}

const CATEGORY_LABELS: Record<DetectedPiiMatch['category'], string> = {
  email: 'Email Addresses',
  phone: 'Phone Numbers',
  dob: 'Dates of Birth',
  pin_code: 'Indian PIN Codes',
  address: 'Postal Addresses',
  name_like: 'Name-Like Text',
};

export function PersonalDataScannerPanel({
  confirmedFindings,
  scannedFilesCount,
  onUpdateConfirmed,
}: PersonalDataScannerPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<DetectedPiiMatch[]>([]);

  async function handleFile(file: File) {
    setError(null);
    setScanning(true);
    setProgress(5);
    setMatches([]);
    setFileName(file.name);
    setFileSize(file.size);

    try {
      const { text } = await extractDocumentTextLocally(file, setProgress);
      const detected = detectPiiInText(text, file.name);
      setMatches(detected);
      onUpdateConfirmed(confirmedFindings, 1);
    } catch (err) {
      setError((err as Error).message);
      setFileName(null);
    } finally {
      setScanning(false);
    }
  }

  function syncConfirmed(nextMatches: DetectedPiiMatch[]) {
    if (!fileName) return;
    const otherFiles = confirmedFindings.filter((f) => f.fileName !== fileName);
    const confirmedFromCurrent: ConfirmedDocumentPiiSummary[] = nextMatches
      .filter((m) => m.status === 'confirmed')
      .map((m) => ({
        id: m.id,
        fileName,
        category: m.category,
        maskedPreview: m.maskedPreview,
        locationHint: m.locationHint,
        confidence: m.confidence,
        publiclyExposedConfirmed: m.publiclyExposedConfirmed,
      }));
    onUpdateConfirmed([...otherFiles, ...confirmedFromCurrent], 0);
  }

  function updateMatchStatus(
    id: string,
    status: 'confirmed' | 'dismissed',
    publiclyExposedConfirmed?: boolean
  ) {
    const next = matches.map((m) =>
      m.id === id
        ? {
            ...m,
            status,
            publiclyExposedConfirmed:
              publiclyExposedConfirmed ?? m.publiclyExposedConfirmed,
          }
        : m
    );
    setMatches(next);
    syncConfirmed(next);
  }

  function handleClearScanned() {
    setFileName(null);
    setFileSize(0);
    setProgress(0);
    setMatches([]);
    setError(null);
    onUpdateConfirmed([], 0);
  }

  const grouped = matches.reduce<Record<string, DetectedPiiMatch[]>>((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {});

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <FileSearch size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Personal Data Scanner (Local Only)</h2>
            </div>
            <p className="subtitle">
              Scan TXT, CSV, PDF, or DOCX files locally in browser memory for emails, phones,
              DOBs, PIN codes, and addresses. Values are masked and never uploaded.
            </p>
          </div>
          <div className="row">
            <span className="badge badge-success">
              {scannedFilesCount} File(s) Scanned • {confirmedFindings.length} Confirmed
            </span>
            {(fileName || confirmedFindings.length > 0) && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleClearScanned}
              >
                <Trash2 size={14} /> Clear Scanned Data
              </button>
            )}
          </div>
        </div>

        <div className="alert alert-info">
          <strong>Interpretation Notice:</strong> Detecting a phone number or email inside a private
          document does <em>not</em> prove it is publicly exposed. Only confirm items you want
          tracked in your privacy report.
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
        >
          <Upload size={26} color="#38bdf8" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600 }}>
            Drop a TXT, CSV, PDF, or DOCX file here, or click to browse
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Max 10 MB • Magic-byte validated • Extracted text is never saved or transmitted
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.csv,.pdf,.docx"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>

        {scanning && (
          <div style={{ marginTop: 14 }}>
            <div className="row-between" style={{ fontSize: '0.82rem', marginBottom: 6 }}>
              <span>Scanning {fileName} locally...</span>
              <span>{progress}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {fileName && !scanning && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>
                Detected Patterns in <code>{fileName}</code> (
                {(fileSize / 1024).toFixed(1)} KB)
              </h3>
              <p className="subtitle">
                {matches.length} potential item(s) detected. Review and confirm or dismiss each.
              </p>
            </div>
          </div>

          {matches.length === 0 ? (
            <div className="alert alert-success" style={{ marginBottom: 0 }}>
              No common PII patterns matched in this file.
            </div>
          ) : (
            Object.entries(grouped).map(([cat, items]) => (
              <div key={cat} style={{ marginBottom: 18 }}>
                <h4 style={{ margin: '0 0 8px', fontSize: '0.92rem', color: '#93c5fd' }}>
                  {CATEGORY_LABELS[cat as DetectedPiiMatch['category']]} ({items.length})
                </h4>
                {items.map((m) => (
                  <div
                    key={m.id}
                    className="finding-card"
                    style={{ opacity: m.status === 'dismissed' ? 0.5 : 1 }}
                  >
                    <div className="row-between">
                      <div className="row">
                        <code style={{ fontSize: '0.9rem' }}>{m.maskedPreview}</code>
                        <span className="badge sev-Low">Confidence: {m.confidence}</span>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {m.locationHint}
                        </span>
                      </div>
                      <div className="row">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            m.status === 'confirmed' ? 'btn-primary' : 'btn-secondary'
                          }`}
                          onClick={() => updateMatchStatus(m.id, 'confirmed')}
                        >
                          <Check size={13} />{' '}
                          {m.status === 'confirmed' ? 'Confirmed' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => updateMatchStatus(m.id, 'dismissed')}
                        >
                          <X size={13} /> Dismiss
                        </button>
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        marginTop: 6,
                      }}
                    >
                      Masked context: {m.contextSnippet}
                    </div>
                    {m.status === 'confirmed' && (
                      <label
                        className="row"
                        style={{ marginTop: 8, fontSize: '0.8rem', cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={m.publiclyExposedConfirmed}
                          onChange={(e) =>
                            updateMatchStatus(m.id, 'confirmed', e.target.checked)
                          }
                        />
                        <span>This document/value is publicly shared online</span>
                      </label>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
