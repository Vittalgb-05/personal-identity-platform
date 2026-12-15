import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { detectPiiInText, maskEmail } from '../privacy/client/piiDetector.js';
import {
  inspectDocumentMetadata,
  stripDocumentMetadata,
} from '../privacy/documentMetadataScanner.js';
import {
  analyzeUsernames,
  buildUsernameEvidenceRecords,
  normalizeUsername,
  validateUsername,
} from '../privacy/usernameAnalyzer.js';
import { assessModuleBPrivacy } from '../privacy/privacyAssessment.js';
import { generateIdentityProtectionReport } from '../report/reportGenerator.js';
import type { PrivacyQuestionnaireInput } from '../shared/types.js';

describe('Personal Data Scanner (piiDetector)', () => {
  it('detects and masks email, phone, Indian PIN code, and DOB', () => {
    const sample = [
      'Contact: vittal.test@gmail.com',
      'Mobile: +91 9876543210',
      'DOB: 14/08/2001',
      'Address: 12 MG Road, Bengaluru PIN 560001',
    ].join('\n');

    const matches = detectPiiInText(sample, 'resume.txt');
    const categories = new Set(matches.map((m) => m.category));

    expect(categories.has('email')).toBe(true);
    expect(categories.has('phone')).toBe(true);
    expect(categories.has('dob')).toBe(true);
    expect(categories.has('pin_code')).toBe(true);

    const emailMatch = matches.find((m) => m.category === 'email');
    expect(emailMatch?.maskedPreview).toBe(maskEmail('vittal.test@gmail.com'));
    expect(emailMatch?.maskedPreview).not.toContain('vittal.test');
  });

  it('avoids false positives on plain non-PII text', () => {
    const matches = detectPiiInText('The quick brown fox jumps over the lazy dog.', 'notes.txt');
    expect(matches).toHaveLength(0);
  });
});

describe('Document Metadata Scanner (PDF & DOCX)', () => {
  it('extracts and strips PDF metadata with post-export verification', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([400, 400]);
    pdf.setAuthor('Alice Demo');
    pdf.setCreator('Microsoft Word');
    pdf.setProducer('Acrobat Distiller');
    const bytes = await pdf.save();

    const before = await inspectDocumentMetadata(bytes, 'sample.pdf');
    expect(before.author).toBe('Alice Demo');
    expect(before.creator).toBe('Microsoft Word');
    expect(before.hasSensitiveMetadata).toBe(true);

    const cleaned = await stripDocumentMetadata(bytes, 'sample.pdf');
    expect(cleaned.verifiedRemoved).toBe(true);
    expect(cleaned.afterSummary.author).toBeUndefined();
    expect(cleaned.afterSummary.strippedVerified).toBe(true);
  });

  it('extracts and strips DOCX metadata with post-export verification', async () => {
    const zip = new JSZip();
    zip.file(
      'docProps/core.xml',
      '<cp:coreProperties><dc:creator>Bob Example</dc:creator><cp:lastModifiedBy>Bob Example</cp:lastModifiedBy></cp:coreProperties>'
    );
    zip.file(
      'docProps/app.xml',
      '<Properties><Application>LibreOffice</Application><Company>Acme Corp</Company></Properties>'
    );
    const bytes = await zip.generateAsync({ type: 'uint8array' });

    const before = await inspectDocumentMetadata(bytes, 'cv.docx');
    expect(before.author).toBe('Bob Example');
    expect(before.application).toBe('LibreOffice');

    const cleaned = await stripDocumentMetadata(bytes, 'cv.docx');
    expect(cleaned.verifiedRemoved).toBe(true);
    expect(cleaned.afterSummary.author).toBeUndefined();
    expect(cleaned.afterSummary.application).toBeUndefined();
  });

  it('rejects invalid PDF bytes and unsupported formats', async () => {
    const fakePdf = new TextEncoder().encode('NOT_A_PDF');
    await expect(inspectDocumentMetadata(fakePdf, 'bad.pdf')).rejects.toThrow();
    await expect(inspectDocumentMetadata(fakePdf, 'image.png')).rejects.toThrow();
  });
});

describe('Username Footprint Analyzer', () => {
  it('normalizes usernames, deduplicates platforms, and detects reuse', () => {
    expect(normalizeUsername(' @User_2005 ')).toBe('user_2005');
    expect(validateUsername('a')).toBe(false);
    expect(validateUsername('user_2005')).toBe(true);

    const summaries = analyzeUsernames([
      { username: '@User_2005', platforms: ['GitHub', 'github', 'Instagram'] },
      { username: 'user_2005', platforms: ['Reddit'] },
    ]);

    expect(summaries).toHaveLength(1);
    expect(summaries[0].declaredPlatforms).toEqual(['GitHub', 'Instagram', 'Reddit']);
    expect(summaries[0].isReusedAcrossPlatforms).toBe(true);

    const evidence = buildUsernameEvidenceRecords(summaries);
    expect(evidence).toHaveLength(1);
    expect(evidence[0].sourceType).toBe('username_footprint');
  });
});

describe('Module B -> Module C Integration & Privacy Guarantees', () => {
  it('integrates scanner, document metadata, and username findings into Module C report without leaking secrets', () => {
    const input: PrivacyQuestionnaireInput = {
      publicFullName: 'private',
      publicPhoneNumber: 'private',
      publicDateOfBirth: 'private',
      publicEmail: 'private',
      publicHomeCityOrAddress: 'private',
      reusedUsername: false,
      predictableUsername: false,
      publicSocialProfilesCount: 0,
      publicProfileDetailsPublic: 'private',
      publicPhotographs: 'private',
      unnecessaryPersonalInfo: 'private',
      documentPiiFindings: [
        {
          id: 'pii-email-1',
          fileName: 'resume.pdf',
          category: 'email',
          maskedPreview: 'v*****@gmail.com',
          locationHint: 'Line 1 in resume.pdf',
          confidence: 'high',
          publiclyExposedConfirmed: false,
        },
      ],
      documentMetadataSummaries: [
        {
          fileName: 'resume.pdf',
          fileType: 'pdf',
          author: 'Vittal',
          hasSensitiveMetadata: true,
        },
      ],
      usernameFootprints: [
        {
          username: 'user_2005',
          normalizedUsername: 'user_2005',
          declaredPlatforms: ['GitHub', 'Instagram'],
          isReusedAcrossPlatforms: true,
        },
      ],
      exifMetadata: {
        fileName: 'pic.jpg',
        fileSizeBytes: 1024,
        mimeType: 'image/jpeg',
        hasExif: true,
        hasGpsCoordinates: true,
      },
    };

    const modB = assessModuleBPrivacy(input, []);
    expect(modB.findings.length).toBe(4);
    expect(modB.findings.every((f) => f.tier === 'potential_privacy_risk')).toBe(true);

    const report = generateIdentityProtectionReport('user@example.com', undefined, modB);
    expect(report.summary.byTier.potential_privacy_risk).toBe(4);
    expect('overallScore' in report).toBe(false);
    expect(JSON.stringify(report)).not.toContain('latitude');
  });
});
