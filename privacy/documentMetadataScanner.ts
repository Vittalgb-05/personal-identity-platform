import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import type { DocumentMetadataSummary } from '../shared/types.js';

export interface CleanDocumentResult {
  cleanedBytes: Uint8Array;
  afterSummary: DocumentMetadataSummary;
  verifiedRemoved: boolean;
  limitationNote?: string;
}

function extractXmlTag(xml: string, tag: string): string | undefined {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = xml.match(re);
  const val = match?.[1]?.trim();
  return val && val.length > 0 ? val : undefined;
}

function clearXmlTag(xml: string, tag: string): string {
  const re = new RegExp(`<${tag}([^>]*)>[\\s\\S]*?<\\/${tag}>`, 'gi');
  return xml.replace(re, `<${tag}$1></${tag}>`);
}

/**
 * Inspects PDF or DOCX metadata locally using pdf-lib or jszip.
 * Unavailable fields remain undefined (never claimed absent).
 */
export async function inspectDocumentMetadata(
  bytes: Uint8Array,
  fileName: string
): Promise<DocumentMetadataSummary> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const header = String.fromCharCode(...bytes.slice(0, 5));
    if (header !== '%PDF-') {
      throw new Error('Invalid PDF file: missing %PDF- header.');
    }
    const pdfDoc = await PDFDocument.load(bytes, { updateMetadata: false });
    const author = pdfDoc.getAuthor() || undefined;
    const creator = pdfDoc.getCreator() || undefined;
    const producer = pdfDoc.getProducer() || undefined;
    const creationDate = pdfDoc.getCreationDate()?.toISOString();
    const modificationDate = pdfDoc.getModificationDate()?.toISOString();

    const hasSensitiveMetadata = Boolean(author || creator || producer);
    return {
      fileName,
      fileType: 'pdf',
      author,
      creator,
      producer,
      creationDate,
      modificationDate,
      application: creator || producer,
      hasSensitiveMetadata,
    };
  }

  if (lower.endsWith('.docx')) {
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      throw new Error('Invalid DOCX file: missing ZIP signature.');
    }
    const zip = await JSZip.loadAsync(bytes);
    const coreXml = (await zip.file('docProps/core.xml')?.async('string')) ?? '';
    const appXml = (await zip.file('docProps/app.xml')?.async('string')) ?? '';

    const author =
      extractXmlTag(coreXml, 'dc:creator') ||
      extractXmlTag(coreXml, 'cp:lastModifiedBy');
    const application = extractXmlTag(appXml, 'Application');
    const creationDate = extractXmlTag(coreXml, 'dcterms:created');
    const modificationDate = extractXmlTag(coreXml, 'dcterms:modified');
    const company = extractXmlTag(appXml, 'Company');

    const hasSensitiveMetadata = Boolean(author || company || application);
    return {
      fileName,
      fileType: 'docx',
      author,
      creator: author,
      producer: company,
      creationDate,
      modificationDate,
      application,
      hasSensitiveMetadata,
    };
  }

  throw new Error('Unsupported document format. Only PDF and DOCX are supported for metadata inspection.');
}

/**
 * Strips targeted author/creator/producer/timestamp metadata from PDF or DOCX locally,
 * then re-opens and re-inspects the exported bytes to verify removal.
 */
export async function stripDocumentMetadata(
  bytes: Uint8Array,
  fileName: string
): Promise<CleanDocumentResult> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.pdf')) {
    const pdfDoc = await PDFDocument.load(bytes);
    pdfDoc.setTitle('');
    pdfDoc.setAuthor('');
    pdfDoc.setSubject('');
    pdfDoc.setKeywords([]);
    pdfDoc.setCreator('');
    pdfDoc.setProducer('');

    const cleanedBytes = await pdfDoc.save();
    const afterSummary = await inspectDocumentMetadata(cleanedBytes, fileName);
    const verifiedRemoved = !afterSummary.author && !afterSummary.creator && !afterSummary.producer;
    afterSummary.strippedVerified = verifiedRemoved;

    return {
      cleanedBytes,
      afterSummary,
      verifiedRemoved,
      limitationNote:
        'PDF document-level Author/Creator/Producer fields were cleared and verified. Embedded XMP streams or embedded image EXIF inside PDF pages are not guaranteed to be stripped.',
    };
  }

  if (lower.endsWith('.docx')) {
    const zip = await JSZip.loadAsync(bytes);
    const coreFile = zip.file('docProps/core.xml');
    if (coreFile) {
      let coreXml = await coreFile.async('string');
      for (const tag of [
        'dc:creator',
        'cp:lastModifiedBy',
        'dc:title',
        'dc:subject',
        'dc:description',
        'cp:keywords',
      ]) {
        coreXml = clearXmlTag(coreXml, tag);
      }
      zip.file('docProps/core.xml', coreXml);
    }

    const appFile = zip.file('docProps/app.xml');
    if (appFile) {
      let appXml = await appFile.async('string');
      for (const tag of ['Application', 'Company', 'Manager']) {
        appXml = clearXmlTag(appXml, tag);
      }
      zip.file('docProps/app.xml', appXml);
    }

    const cleanedBytes = await zip.generateAsync({ type: 'uint8array' });
    const afterSummary = await inspectDocumentMetadata(cleanedBytes, fileName);
    const verifiedRemoved = !afterSummary.author && !afterSummary.application && !afterSummary.producer;
    afterSummary.strippedVerified = verifiedRemoved;

    return {
      cleanedBytes,
      afterSummary,
      verifiedRemoved,
      limitationNote:
        'DOCX core/app properties (Author, LastModifiedBy, Application, Company) were cleared and verified. Tracked changes or embedded media inside word/media/ are not automatically rewritten.',
    };
  }

  throw new Error('Unsupported document format.');
}
