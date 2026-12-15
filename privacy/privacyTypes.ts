import type { EvidenceLabel, SeverityLevel } from '../shared/types.js';

export type PrivacyEvidenceSourceType =
  | 'breach_correlation'
  | 'personal_data_scanner'
  | 'document_metadata'
  | 'photo_exif'
  | 'username_footprint'
  | 'privacy_audit';

export type DetectionMethod =
  | 'deterministic_correlation'
  | 'local_pattern_match'
  | 'local_metadata_parser'
  | 'user_declared'
  | 'user_questionnaire';

export interface PrivacyEvidenceRecord {
  id: string;
  title: string;
  sourceType: PrivacyEvidenceSourceType;
  sourceIdentifier: string;
  detectionMethod: DetectionMethod;
  userConfirmed: boolean;
  evidenceTimestamp: string;
  category: string;
  certainty: EvidenceLabel;
  severity: SeverityLevel;
  whatIsExposed: string;
  whyItMatters: string;
  whatToDoFirst: string;
  confirmedFacts: string[];
  inferredContext: string[];
  limitations: string[];
  metadata?: Record<string, string | number | boolean | string[]>;
}
