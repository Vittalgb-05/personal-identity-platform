import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export const MAX_SCAN_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export type SupportedDocumentFormat = 'txt' | 'csv' | 'pdf' | 'docx';

export function detectDocumentFormat(
  fileName: string,
  bytes: Uint8Array
): SupportedDocumentFormat | null {
  const lower = fileName.toLowerCase();

  // Validate magic bytes for binary formats (do not trust extension alone)
  if (lower.endsWith('.pdf')) {
    const header = String.fromCharCode(...bytes.slice(0, 5));
    if (header !== '%PDF-') {
      throw new Error('Invalid PDF file: missing %PDF- header signature.');
    }
    return 'pdf';
  }

  if (lower.endsWith('.docx')) {
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      throw new Error('Invalid DOCX file: missing ZIP container signature.');
    }
    return 'docx';
  }

  if (lower.endsWith('.csv')) return 'csv';
  if (lower.endsWith('.txt')) return 'txt';

  return null;
}

/**
 * Extracts text strictly locally in browser memory from TXT, CSV, PDF, or DOCX.
 * Never uploads file bytes to the backend.
 */
export async function extractDocumentTextLocally(
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ format: SupportedDocumentFormat; text: string }> {
  if (file.size > MAX_SCAN_FILE_BYTES) {
    throw new Error('File exceeds the 10 MB local scanning limit.');
  }
  if (file.size === 0) {
    throw new Error('Selected file is empty.');
  }

  onProgress?.(15);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const format = detectDocumentFormat(file.name, bytes);

  if (!format) {
    throw new Error('Unsupported format. Please select a TXT, CSV, PDF, or DOCX file.');
  }

  onProgress?.(40);

  if (format === 'txt' || format === 'csv') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    onProgress?.(100);
    return { format, text };
  }

  if (format === 'docx') {
    const zip = await JSZip.loadAsync(bytes);
    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) {
      throw new Error('Malformed DOCX: word/document.xml not found.');
    }
    const xml = await docXmlFile.async('string');
    const text = xml
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s+/g, '\n')
      .trim();
    onProgress?.(100);
    return { format, text };
  }

  // PDF via pdfjs-dist
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  const pageTexts: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    pageTexts.push(`[Page ${p}] ${line}`);
    onProgress?.(40 + Math.round((p / pdf.numPages) * 55));
  }

  onProgress?.(100);
  return { format, text: pageTexts.join('\n') };
}
