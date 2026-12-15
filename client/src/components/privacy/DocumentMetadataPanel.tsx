import { useRef, useState } from 'react';
import { CheckCircle2, Download, FileCode2, ShieldAlert, Upload } from 'lucide-react';
import type { DocumentMetadataSummary } from '../../../../shared/types';
import {
  inspectDocumentMetadata,
  stripDocumentMetadata,
  type CleanDocumentResult,
} from '../../../../privacy/documentMetadataScanner';

interface DocumentMetadataPanelProps {
  summaries: DocumentMetadataSummary[];
  onSummariesChange: (next: DocumentMetadataSummary[]) => void;
}

export function DocumentMetadataPanel({
  summaries,
  onSummariesChange,
}: DocumentMetadataPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawBytes, setRawBytes] = useState<Uint8Array | null>(null);
  const [currentSummary, setCurrentSummary] = useState<DocumentMetadataSummary | null>(null);
  const [cleanResult, setCleanResult] = useState<CleanDocumentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  async function handleFile(file: File) {
    setError(null);
    setCleanResult(null);
    setSelectedFile(file);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      setRawBytes(bytes);
      const summary = await inspectDocumentMetadata(bytes, file.name);
      setCurrentSummary(summary);

      const withoutDup = summaries.filter((s) => s.fileName !== summary.fileName);
      onSummariesChange([...withoutDup, summary]);
    } catch (err) {
      setError((err as Error).message);
      setCurrentSummary(null);
      setRawBytes(null);
    }
  }

  async function handleCleanDocument() {
    if (!rawBytes || !selectedFile) return;
    setError(null);
    setProcessing(true);
    try {
      const cleaned = await stripDocumentMetadata(rawBytes, selectedFile.name);
      setCleanResult(cleaned);
      const withoutDup = summaries.filter((s) => s.fileName !== cleaned.afterSummary.fileName);
      onSummariesChange([...withoutDup, cleaned.afterSummary]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setProcessing(false);
    }
  }

  function handleDownloadCleaned() {
    if (!cleanResult || !selectedFile) return;
    const copy = new Uint8Array(cleanResult.cleanedBytes);
    const blob = new Blob([copy], {
      type:
        cleanResult.afterSummary.fileType === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cleanName = selectedFile.name.replace(/(\.[^.]+)$/, '-clean$1');
    a.href = url;
    a.download = cleanName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <FileCode2 size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Document Metadata Scanner (PDF &amp; DOCX)</h2>
            </div>
            <p className="subtitle">
              Inspects Author, Creator, Producer, Application, and timestamps locally in your
              browser, with verified metadata cleaning.
            </p>
          </div>
          <span className="badge badge-success">Browser Local • Zero Upload</span>
        </div>

        <div className="alert alert-info">
          <strong>Honesty Rule:</strong> Unavailable metadata fields are shown as{' '}
          <em>Unavailable</em>—not as proof that zero hidden properties exist.
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <div
          className="dropzone"
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
        >
          <Upload size={26} color="#38bdf8" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600 }}>Click to select a PDF or DOCX document</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            Inspects document properties and exports a cleaned copy locally
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>
      </div>

      {currentSummary && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>
                Metadata Properties: <code>{currentSummary.fileName}</code>
              </h3>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={processing}
              onClick={handleCleanDocument}
            >
              <ShieldAlert size={14} />
              {processing ? 'Cleaning & Verifying...' : 'Strip Metadata & Verify'}
            </button>
          </div>

          <table className="table">
            <tbody>
              <tr>
                <th>Author</th>
                <td>{currentSummary.author || <em>Unavailable</em>}</td>
              </tr>
              <tr>
                <th>Creator</th>
                <td>{currentSummary.creator || <em>Unavailable</em>}</td>
              </tr>
              <tr>
                <th>Producer / Organization</th>
                <td>{currentSummary.producer || <em>Unavailable</em>}</td>
              </tr>
              <tr>
                <th>Application</th>
                <td>{currentSummary.application || <em>Unavailable</em>}</td>
              </tr>
              <tr>
                <th>Creation Date</th>
                <td>{currentSummary.creationDate || <em>Unavailable</em>}</td>
              </tr>
              <tr>
                <th>Modification Date</th>
                <td>{currentSummary.modificationDate || <em>Unavailable</em>}</td>
              </tr>
            </tbody>
          </table>

          {cleanResult && (
            <div style={{ marginTop: 16 }}>
              <div
                className={`alert ${cleanResult.verifiedRemoved ? 'alert-success' : 'alert-warn'}`}
              >
                <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {cleanResult.verifiedRemoved
                  ? 'Verified: Re-opened exported document and confirmed Author/Creator/Producer fields were cleared.'
                  : 'Warning: Some metadata properties could not be verified as removed.'}
                {cleanResult.limitationNote && (
                  <div style={{ marginTop: 6, fontSize: '0.8rem' }}>
                    {cleanResult.limitationNote}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDownloadCleaned}
              >
                <Download size={16} /> Download Cleaned {currentSummary.fileType.toUpperCase()}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
