export type EvidenceTier =
  | 'verified_exposure'
  | 'security_weakness'
  | 'potential_privacy_risk';

export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type FindingSource = 'module_a_credentials' | 'module_b_privacy';

export type EvidenceLabel =
  | 'confirmed'
  | 'category_level'
  | 'self_reported'
  | 'metadata_detected';

export type PrivacyVisibility =
  | 'public'
  | 'private'
  | 'not_sure'
  | 'not_applicable';

export interface StandardizedFinding {
  id: string;
  title: string;
  tier: EvidenceTier;
  severity: SeverityLevel;
  source: FindingSource;
  evidenceLabel?: EvidenceLabel;
  whatIsExposed: string;
  whyItMatters: string;
  whatToDoFirst: string;
  confirmedFacts?: string[];
  inferredContext?: string[];
  metadata?: Record<string, string | number | boolean | string[]>;
}

export interface ConsentSession {
  sessionId: string;
  email: string;
  consentAccepted: boolean;
  consentTimestamp: string;
  otpVerified: boolean;
  otpMode: 'smtp' | 'dev_simulated';
  otpExpiresAt: string;
  resendAvailableAt: string;
  attemptsRemaining: number;
  sessionExpiresAt: string;
  /** Only populated in non-production dev simulated mode */
  devOtpHint?: string;
}

export interface BreachRecord {
  name: string;
  domain: string;
  breachDate: string;
  dataClasses: string[];
  description: string;
  isVerified: boolean;
  sourceName: string;
}

export interface PasswordAssessmentInput {
  /** Only the 5-char uppercase SHA-1 prefix is sent to the server */
  sha1Prefix?: string;
  /** Full SHA-1 suffix check is performed client-side; only count is reported */
  pwnedCount: number;
  strengthScore: 0 | 1 | 2 | 3 | 4;
  strengthLabel: 'Very Weak' | 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  crackTimeDisplay?: string;
  feedbackWarning?: string;
  feedbackSuggestions?: string[];
  length: number;
  hasReuseRisk: boolean;
  reusedAcrossCount?: number;
}

export interface ModuleAResult {
  email: string;
  mode: 'mock' | 'live';
  datasetStatus: string;
  breaches: BreachRecord[];
  passwordChecked: boolean;
  passwordAssessment?: PasswordAssessmentInput;
  findings: StandardizedFinding[];
}

export interface ExifMetadataSummary {
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  width?: number;
  height?: number;
  orientation?: number;
  hasExif: boolean;
  hasTiff?: boolean;
  hasGpsCoordinates: boolean;
  /** Coarse indicator only; raw lat/lon remain strictly in browser memory */
  gpsApproximateRegion?: string;
  cameraMake?: string;
  cameraModel?: string;
  dateTimeOriginal?: string;
  software?: string;
  strippedVerified?: boolean;
}

export interface ConfirmedDocumentPiiSummary {
  id: string;
  fileName: string;
  category: 'email' | 'phone' | 'dob' | 'pin_code' | 'address' | 'name_like';
  maskedPreview: string;
  locationHint: string;
  confidence: 'high' | 'medium' | 'low';
  publiclyExposedConfirmed: boolean;
}

export interface DocumentMetadataSummary {
  fileName: string;
  fileType: 'pdf' | 'docx';
  author?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  application?: string;
  hasSensitiveMetadata: boolean;
  strippedVerified?: boolean;
}

export interface UsernameFootprintSummary {
  username: string;
  normalizedUsername: string;
  declaredPlatforms: string[];
  isReusedAcrossPlatforms: boolean;
}

export interface PrivacyQuestionnaireInput {
  publicFullName: PrivacyVisibility;
  publicPhoneNumber: PrivacyVisibility;
  publicDateOfBirth: PrivacyVisibility;
  publicEmail: PrivacyVisibility;
  publicHomeCityOrAddress: PrivacyVisibility;
  reusedUsername: boolean;
  predictableUsername: boolean;
  publicSocialProfilesCount: number;
  publicProfileDetailsPublic: PrivacyVisibility;
  publicPhotographs: PrivacyVisibility;
  unnecessaryPersonalInfo: PrivacyVisibility;
  evidenceUrls?: string[];
  exifMetadata?: ExifMetadataSummary | null;
  documentPiiFindings?: ConfirmedDocumentPiiSummary[];
  documentMetadataSummaries?: DocumentMetadataSummary[];
  usernameFootprints?: UsernameFootprintSummary[];
}

export interface ModuleBResult {
  input: PrivacyQuestionnaireInput;
  highRiskCombinations: string[];
  completedActionIds: string[];
  findings: StandardizedFinding[];
}

export interface IdentityProtectionReport {
  reportId: string;
  generatedAt: string;
  assessedEmail: string;
  datasetMode: 'mock' | 'live' | 'not_run';
  highestSeverity: SeverityLevel | 'None';
  deduplicatedCount: number;
  summary: {
    totalFindings: number;
    byTier: Record<EvidenceTier, number>;
    bySeverity: Record<SeverityLevel, number>;
  };
  prioritizedFindings: StandardizedFinding[];
  topActions: Array<{
    priority: number;
    findingId: string;
    severity: SeverityLevel;
    tier: EvidenceTier;
    action: string;
    reason: string;
  }>;
  complianceAndLimitations: {
    framework: string;
    effectiveDate: string;
    ephemeralNotice: string;
    limitations: string[];
  };
}
