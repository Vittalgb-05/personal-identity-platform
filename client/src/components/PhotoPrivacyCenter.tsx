import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  MapPin,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import type { ExifMetadataSummary } from '../../../shared/types';
import {
  inspectPhotoExifLocally,
  stripExifLocally,
  type LocalExifInspectionResult,
  type StripExifResult,
} from '../../../privacy/client/exifInspector';

interface PhotoPrivacyCenterProps {
  exifSummary: ExifMetadataSummary | null;
  onExifUpdated: (summary: ExifMetadataSummary | null) => void;
}

export function PhotoPrivacyCenter({
  exifSummary,
  onExifUpdated,
}: PhotoPrivacyCenterProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<LocalExifInspectionResult | null>(null);
  const [stripResult, setStripResult] = useState<StripExifResult | null>(null);
  const [cleanPreviewUrl, setCleanPreviewUrl] = useState<string | null>(null);
  const [showGpsPreview, setShowGpsPreview] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function processFile(file: File) {
    setError(null);
    setStripResult(null);
    setShowGpsPreview(false);
    if (originalPreviewUrl) URL.revokeObjectURL(originalPreviewUrl);
    if (cleanPreviewUrl) URL.revokeObjectURL(cleanPreviewUrl);
    setCleanPreviewUrl(null);

    setSelectedFile(file);
    setOriginalPreviewUrl(URL.createObjectURL(file));

    const result = await inspectPhotoExifLocally(file);
    setInspection(result);
    onExifUpdated(result.summary);
  }

  async function handleStripAndVerify() {
    if (!selectedFile) return;
    setError(null);
    setProcessing(true);
    try {
      const res = await stripExifLocally(selectedFile);
      setStripResult(res);
      if (cleanPreviewUrl) URL.revokeObjectURL(cleanPreviewUrl);
      setCleanPreviewUrl(URL.createObjectURL(res.cleanBlob));
      onExifUpdated(res.afterSummary);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setProcessing(false);
    }
  }

  function handleDownloadClean() {
    if (!stripResult || !selectedFile) return;
    const url = URL.createObjectURL(stripResult.cleanBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = stripResult.afterSummary.fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeSummary = inspection?.summary ?? exifSummary;

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div>
            <div className="row" style={{ marginBottom: 4 }}>
              <Camera size={20} color="#38bdf8" />
              <h2 style={{ margin: 0 }}>Photo Privacy Center</h2>
            </div>
            <p className="subtitle">
              Inspect hidden EXIF, TIFF, device, and GPS metadata locally in your browser and
              strip it with post-export verification.
            </p>
          </div>
          <span className="badge badge-success">100% Browser Local • No Upload</span>
        </div>

        <div className="alert alert-info">
          <strong>Privacy Guarantee:</strong> Your photographs never leave browser memory. No
          facial recognition is performed, and precise GPS coordinates are never transmitted to
          the backend or external map services.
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
            if (f) processFile(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
        >
          <Upload size={28} color="#38bdf8" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600, marginBottom: 4 }}>
            Drag &amp; drop a photograph here, or click to browse
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Supported for metadata stripping: JPEG, PNG, static WebP (GIF/animated formats are
            inspected only)
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) processFile(f);
            }}
          />
        </div>
      </div>

      {activeSummary && (
        <div className="grid-2">
          <div className="card">
            <h3>Original Photograph &amp; Detected Metadata</h3>
            {originalPreviewUrl && (
              <img
                src={originalPreviewUrl}
                alt="Original preview"
                style={{
                  width: '100%',
                  maxHeight: 240,
                  objectFit: 'contain',
                  borderRadius: 8,
                  background: '#070b14',
                  marginBottom: 14,
                }}
              />
            )}

            <table className="table">
              <tbody>
                <tr>
                  <th>File</th>
                  <td>
                    {activeSummary.fileName} ({(activeSummary.fileSizeBytes / 1024).toFixed(1)} KB)
                  </td>
                </tr>
                <tr>
                  <th>EXIF / TIFF</th>
                  <td>
                    {activeSummary.hasExif ? 'EXIF Present' : 'No EXIF Detected'}
                    {activeSummary.hasTiff ? ' • TIFF Tags Present' : ''}
                  </td>
                </tr>
                <tr>
                  <th>Camera</th>
                  <td>
                    {[activeSummary.cameraMake, activeSummary.cameraModel]
                      .filter(Boolean)
                      .join(' ') || 'Not present'}
                  </td>
                </tr>
                <tr>
                  <th>Capture Time</th>
                  <td>{activeSummary.dateTimeOriginal || 'Not present'}</td>
                </tr>
                <tr>
                  <th>Dimensions / Orientation</th>
                  <td>
                    {activeSummary.width && activeSummary.height
                      ? `${activeSummary.width}×${activeSummary.height}`
                      : 'N/A'}
                    {activeSummary.orientation ? ` (Orientation ${activeSummary.orientation})` : ''}
                  </td>
                </tr>
                <tr>
                  <th>GPS Coordinates</th>
                  <td>
                    {activeSummary.hasGpsCoordinates ? (
                      <span style={{ color: 'var(--critical)', fontWeight: 600 }}>
                        Embedded GPS Detected
                      </span>
                    ) : (
                      <span style={{ color: 'var(--success)' }}>None detected</span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {inspection?.localGps && (
              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowGpsPreview((v) => !v)}
                >
                  <MapPin size={14} />
                  {showGpsPreview ? 'Hide Local GPS Coordinates' : 'Reveal Local GPS Coordinates'}
                </button>
                {showGpsPreview && (
                  <div className="alert alert-warn" style={{ marginTop: 10, marginBottom: 0 }}>
                    <strong>Browser-Only GPS:</strong> Latitude{' '}
                    <code>{inspection.localGps.latitude.toFixed(6)}</code>, Longitude{' '}
                    <code>{inspection.localGps.longitude.toFixed(6)}</code> (never transmitted).
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="card">
            <h3>One-Click Verified Metadata Removal</h3>
            <p className="subtitle" style={{ marginBottom: 14 }}>
              Re-encodes your image locally, preserves orientation and transparency, and re-parses
              the output with <code>exifr</code> to confirm EXIF &amp; GPS removal.
            </p>

            {selectedFile && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={processing}
                onClick={handleStripAndVerify}
              >
                <ShieldAlert size={16} />
                {processing
                  ? 'Stripping & Verifying...'
                  : 'Download Clean Photo (EXIF & GPS Stripped)'}
              </button>
            )}

            {stripResult && (
              <div style={{ marginTop: 16 }}>
                <div
                  className={`alert ${stripResult.verifiedRemoved ? 'alert-success' : 'alert-warn'}`}
                >
                  <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {stripResult.verifiedRemoved
                    ? 'Verified: Post-export exifr scan confirmed 0 EXIF and 0 GPS tags remain.'
                    : stripResult.warning}
                </div>

                {cleanPreviewUrl && (
                  <img
                    src={cleanPreviewUrl}
                    alt="Clean stripped preview"
                    style={{
                      width: '100%',
                      maxHeight: 200,
                      objectFit: 'contain',
                      borderRadius: 8,
                      background: '#070b14',
                      marginBottom: 12,
                    }}
                  />
                )}

                <table className="table" style={{ marginBottom: 14 }}>
                  <thead>
                    <tr>
                      <th>Comparison</th>
                      <th>Before</th>
                      <th>After</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Size</td>
                      <td>{((selectedFile?.size ?? 0) / 1024).toFixed(1)} KB</td>
                      <td>{(stripResult.afterSummary.fileSizeBytes / 1024).toFixed(1)} KB</td>
                    </tr>
                    <tr>
                      <td>EXIF / GPS</td>
                      <td>
                        {inspection?.summary.hasExif ? 'Present' : 'None'} /{' '}
                        {inspection?.summary.hasGpsCoordinates ? 'GPS Present' : 'No GPS'}
                      </td>
                      <td style={{ color: 'var(--success)', fontWeight: 600 }}>
                        {stripResult.verifiedRemoved ? '0 EXIF / 0 GPS (Verified)' : 'Check warning'}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDownloadClean}
                >
                  <Download size={16} /> Save Clean Image ({stripResult.afterSummary.fileName})
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
