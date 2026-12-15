import type {
  BreachRecord,
  ModuleBResult,
  PrivacyQuestionnaireInput,
} from '../shared/types.js';
import type { PrivacyEvidenceRecord } from './privacyTypes.js';
import { runBreachCorrelationEngine } from './correlationEngine.js';
import { normalizePrivacyEvidenceToFindings } from './evidenceNormalizer.js';
import { buildUsernameEvidenceRecords } from './usernameAnalyzer.js';

export function assessModuleBPrivacy(
  input: PrivacyQuestionnaireInput,
  moduleABreaches: BreachRecord[] = [],
  completedActionIds: string[] = []
): ModuleBResult {
  const now = new Date().toISOString();
  const records: PrivacyEvidenceRecord[] = [];
  const isPublic = (v: string) => v === 'public';

  // 1. Breach-to-PII Correlation Engine
  const correlation = runBreachCorrelationEngine(input, moduleABreaches);
  records.push(...correlation.records);

  // 2. Confirmed Personal Data Scanner Findings (from user-provided local files)
  for (const pii of input.documentPiiFindings ?? []) {
    records.push({
      id: `mod-b-doc-pii-${pii.category}-${pii.id}`.slice(0, 80),
      title: `Sensitive ${pii.category.replace('_', ' ')} detected in "${pii.fileName}" (${pii.maskedPreview})`,
      sourceType: 'personal_data_scanner',
      sourceIdentifier: pii.fileName,
      detectionMethod: 'local_pattern_match',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: pii.category,
      certainty: pii.publiclyExposedConfirmed ? 'self_reported' : 'metadata_detected',
      severity: pii.publiclyExposedConfirmed
        ? 'High'
        : pii.category === 'email' || pii.category === 'phone' || pii.category === 'dob'
          ? 'Medium'
          : 'Low',
      whatIsExposed: `Local scanner detected ${pii.category} (${pii.maskedPreview}) at ${pii.locationHint}. ${
        pii.publiclyExposedConfirmed
          ? 'User confirmed this document/value is publicly shared.'
          : 'Detected in a private user-provided file (not proof of public exposure).'
      }`,
      whyItMatters:
        'Sharing exported resumes, forms, or CSVs without redacting personal contact or ID numbers can unintentionally expose sensitive information.',
      whatToDoFirst: `Redact or remove "${pii.maskedPreview}" from "${pii.fileName}" before sharing or uploading it publicly.`,
      confirmedFacts: [
        `User reviewed and confirmed local detection in ${pii.fileName} (${pii.locationHint})`,
      ],
      inferredContext: [
        pii.publiclyExposedConfirmed
          ? 'User indicated public sharing risk.'
          : 'Detection in a local file does not imply public exposure.',
      ],
      limitations: ['Pattern matching confidence: ' + pii.confidence],
      metadata: {
        fileName: pii.fileName,
        piiCategory: pii.category,
      },
    });
  }

  // 3. Document Metadata Scanner Findings (PDF / DOCX)
  for (const docMeta of input.documentMetadataSummaries ?? []) {
    if (!docMeta.hasSensitiveMetadata || docMeta.strippedVerified) continue;
    const exposedProps = [
      docMeta.author ? `Author: ${docMeta.author}` : null,
      docMeta.application ? `App: ${docMeta.application}` : null,
      docMeta.producer ? `Producer: ${docMeta.producer}` : null,
    ]
      .filter(Boolean)
      .join(', ');

    records.push({
      id: `mod-b-doc-meta-${docMeta.fileName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: `Document metadata exposed in "${docMeta.fileName}"`,
      sourceType: 'document_metadata',
      sourceIdentifier: docMeta.fileName,
      detectionMethod: 'local_metadata_parser',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'document_metadata',
      certainty: 'metadata_detected',
      severity: docMeta.author ? 'Medium' : 'Low',
      whatIsExposed: `Local ${docMeta.fileType.toUpperCase()} metadata inspection found: ${exposedProps || 'document properties'}.`,
      whyItMatters:
        'Author names, software versions, and organization fields embedded in shared PDFs or DOCX files can reveal your identity or internal environment.',
      whatToDoFirst: `Use the Document Metadata Scanner to export a metadata-stripped copy of "${docMeta.fileName}" before sharing.`,
      confirmedFacts: [`Local parser detected metadata in ${docMeta.fileName}`],
      inferredContext: ['Only matters if the document is shared externally.'],
      limitations: ['Unavailable metadata fields do not prove no hidden properties exist.'],
      metadata: {
        fileName: docMeta.fileName,
        fileType: docMeta.fileType,
      },
    });
  }

  // 4. Username Footprint Analyzer Findings
  if (input.usernameFootprints && input.usernameFootprints.length > 0) {
    records.push(...buildUsernameEvidenceRecords(input.usernameFootprints));
  }

  // 5. Individual Privacy Audit Findings
  if (
    isPublic(input.publicPhoneNumber) &&
    !correlation.highRiskCombinations.some((c) => c.includes('Phone Number'))
  ) {
    records.push({
      id: 'mod-b-public-phone',
      title: 'Phone number is publicly visible',
      sourceType: 'privacy_audit',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'user_questionnaire',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'public_phone',
      certainty: 'self_reported',
      severity: 'High',
      whatIsExposed: 'Your personal phone number is publicly visible on profiles or directories.',
      whyItMatters:
        'Public phone numbers attract SMS phishing (smishing), robocalls, and reverse-lookup profiling.',
      whatToDoFirst:
        'Change phone visibility to Private ("Only Me") on social networks and messaging apps.',
      confirmedFacts: ['User self-reported Public Phone Number'],
      inferredContext: ['Self-reported visibility (not independently verified).'],
      limitations: ['Depends on accurate user reporting.'],
    });
  }

  if (
    isPublic(input.publicDateOfBirth) &&
    !correlation.highRiskCombinations.some((c) => c.includes('Date of Birth'))
  ) {
    records.push({
      id: 'mod-b-public-dob',
      title: 'Date of birth is publicly visible',
      sourceType: 'privacy_audit',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'user_questionnaire',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'public_dob',
      certainty: 'self_reported',
      severity: 'Medium',
      whatIsExposed: 'Your birth date is publicly visible on one or more online profiles.',
      whyItMatters:
        'Date of birth is an immutable identifier frequently used in account recovery and identity verification.',
      whatToDoFirst: 'Hide your birth year or full birthday on public profiles.',
      confirmedFacts: ['User self-reported Public Date of Birth'],
      inferredContext: ['Self-reported visibility.'],
      limitations: ['Depends on accurate user reporting.'],
    });
  }

  if (isPublic(input.publicHomeCityOrAddress)) {
    records.push({
      id: 'mod-b-public-address',
      title: 'Home city or physical address is publicly visible',
      sourceType: 'privacy_audit',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'user_questionnaire',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'public_address',
      certainty: 'self_reported',
      severity: 'Medium',
      whatIsExposed: 'Your city or physical address details are publicly visible.',
      whyItMatters:
        'Location details narrow down physical targeting and make social-engineering pretexts more believable.',
      whatToDoFirst:
        'Remove street/neighborhood details from public bios, portfolios, and classified listings.',
      confirmedFacts: ['User self-reported Public Home City/Address'],
      inferredContext: ['Self-reported visibility.'],
      limitations: ['Depends on accurate user reporting.'],
    });
  }

  if (input.predictableUsername) {
    records.push({
      id: 'mod-b-predictable-username',
      title: 'Predictable username pattern (e.g., legal name + birth year)',
      sourceType: 'privacy_audit',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'user_questionnaire',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'predictable_username',
      certainty: 'self_reported',
      severity: 'Low',
      whatIsExposed:
        'Your username embeds personal attributes such as your real name or birth year.',
      whyItMatters:
        'Predictable handles leak personal details even on accounts where your profile fields are set to private.',
      whatToDoFirst:
        'Use neutral pseudonyms for public forums that do not encode your birth year or legal name.',
      confirmedFacts: ['User self-reported predictable username pattern'],
      inferredContext: ['Self-reported attribute.'],
      limitations: ['Depends on accurate user reporting.'],
    });
  }

  if (isPublic(input.unnecessaryPersonalInfo)) {
    records.push({
      id: 'mod-b-unnecessary-pii',
      title: 'Unnecessary personal information published on public profiles',
      sourceType: 'privacy_audit',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'user_questionnaire',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'unnecessary_pii',
      certainty: 'self_reported',
      severity: 'Low',
      whatIsExposed:
        'Public bios or posts include extra personal details (e.g., workplace ID, family details, travel routines).',
      whyItMatters:
        'Over-sharing gives attackers ready-made pretext material and security-question answers.',
      whatToDoFirst: 'Audit your public bios and remove details that are not strictly needed.',
      confirmedFacts: ['User self-reported unnecessary public personal info'],
      inferredContext: ['Self-reported attribute.'],
      limitations: ['Depends on accurate user reporting.'],
    });
  }

  // 6. Local Photo EXIF Metadata Findings
  if (input.exifMetadata) {
    const exif = input.exifMetadata;
    if (
      exif.hasGpsCoordinates &&
      !correlation.highRiskCombinations.some((c) => c.includes('GPS'))
    ) {
      records.push({
        id: 'mod-b-exif-gps',
        title: `Photograph contains embedded GPS location metadata (${exif.fileName})`,
        sourceType: 'photo_exif',
        sourceIdentifier: exif.fileName,
        detectionMethod: 'local_metadata_parser',
        userConfirmed: true,
        evidenceTimestamp: now,
        category: 'photo_gps',
        certainty: 'metadata_detected',
        severity: 'High',
        whatIsExposed: `Local metadata inspection detected embedded GPS coordinates inside "${exif.fileName}"${exif.gpsApproximateRegion ? ` (${exif.gpsApproximateRegion})` : ''}.`,
        whyItMatters:
          'Platforms that do not strip EXIF automatically can expose where the photo was captured.',
        whatToDoFirst:
          'Use the Photo Privacy Center to download an EXIF-stripped copy before posting.',
        confirmedFacts: [`Local exifr inspection detected GPS tags in ${exif.fileName}`],
        inferredContext: ['Exact GPS coordinates remain strictly in browser memory.'],
        limitations: ['Many social networks strip EXIF on upload, though not all do.'],
        metadata: { fileName: exif.fileName },
      });
    } else if (exif.hasExif && !exif.strippedVerified) {
      records.push({
        id: 'mod-b-exif-device',
        title: `Photograph contains device/timestamp EXIF metadata (${exif.fileName})`,
        sourceType: 'photo_exif',
        sourceIdentifier: exif.fileName,
        detectionMethod: 'local_metadata_parser',
        userConfirmed: true,
        evidenceTimestamp: now,
        category: 'photo_exif',
        certainty: 'metadata_detected',
        severity: 'Low',
        whatIsExposed: `Local inspection found non-GPS EXIF tags (${[
          exif.cameraMake,
          exif.cameraModel,
          exif.dateTimeOriginal,
        ]
          .filter(Boolean)
          .join(', ') || 'device/software tags'}) in "${exif.fileName}".`,
        whyItMatters:
          'Device model and capture timestamps can reveal hardware and activity patterns, though non-GPS EXIF alone is not always dangerous.',
        whatToDoFirst:
          'Strip EXIF tags in the Photo Privacy Center if you want to minimize device fingerprinting.',
        confirmedFacts: [`Local exifr inspection detected non-GPS EXIF in ${exif.fileName}`],
        inferredContext: ['Non-GPS EXIF alone is low risk.'],
        limitations: ['Device tags do not identify you by themselves.'],
        metadata: { fileName: exif.fileName },
      });
    }
  }

  const findings = normalizePrivacyEvidenceToFindings(records);

  return {
    input,
    highRiskCombinations: correlation.highRiskCombinations,
    completedActionIds,
    findings,
  };
}
