import { z } from 'zod';

export const EvidenceTierSchema = z.enum([
  'verified_exposure',
  'security_weakness',
  'potential_privacy_risk',
]);

export const SeverityLevelSchema = z.enum(['Critical', 'High', 'Medium', 'Low']);

export const FindingSourceSchema = z.enum([
  'module_a_credentials',
  'module_b_privacy',
]);

export const EvidenceLabelSchema = z.enum([
  'confirmed',
  'category_level',
  'self_reported',
  'metadata_detected',
]);

export const MetadataValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
]);

export const StandardizedFindingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  tier: EvidenceTierSchema,
  severity: SeverityLevelSchema,
  source: FindingSourceSchema,
  evidenceLabel: EvidenceLabelSchema.optional(),
  whatIsExposed: z.string().min(1),
  whyItMatters: z.string().min(1),
  whatToDoFirst: z.string().min(1),
  confirmedFacts: z.array(z.string()).optional(),
  inferredContext: z.array(z.string()).optional(),
  metadata: z.record(z.string(), MetadataValueSchema).optional(),
});

export const ConsentStartSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  consentAccepted: z.literal(true, {
    message: 'Explicit user consent is required to proceed.',
  }),
});

export const VerifyOtpSchema = z.object({
  sessionId: z.string().uuid('Invalid session ID.'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code.'),
});

export const ResendOtpSchema = z.object({
  sessionId: z.string().uuid('Invalid session ID.'),
});

export const PasswordAssessmentInputSchema = z.object({
  sha1Prefix: z
    .string()
    .regex(/^[0-9A-Fa-f]{5}$/)
    .optional(),
  pwnedCount: z.number().int().min(0),
  strengthScore: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
  ]),
  strengthLabel: z.enum([
    'Very Weak',
    'Weak',
    'Fair',
    'Strong',
    'Very Strong',
  ]),
  crackTimeDisplay: z.string().optional(),
  feedbackWarning: z.string().optional(),
  feedbackSuggestions: z.array(z.string()).optional(),
  length: z.number().int().min(0),
  hasReuseRisk: z.boolean(),
  reusedAcrossCount: z.number().int().min(2).max(500).optional(),
});

export const ModuleAAssessSchema = z.object({
  mode: z.enum(['mock', 'live']).default('live'),
  passwordAssessment: PasswordAssessmentInputSchema.optional(),
});

export const PrivacyVisibilitySchema = z.enum([
  'public',
  'private',
  'not_sure',
  'not_applicable',
]);

export const ExifMetadataSummarySchema = z.object({
  fileName: z.string().min(1),
  fileSizeBytes: z.number().int().nonnegative(),
  mimeType: z.string(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  orientation: z.number().int().optional(),
  hasExif: z.boolean(),
  hasTiff: z.boolean().optional(),
  hasGpsCoordinates: z.boolean(),
  /** Intentionally omit raw precise coordinates in server/export payloads unless needed locally */
  gpsApproximateRegion: z.string().optional(),
  cameraMake: z.string().optional(),
  cameraModel: z.string().optional(),
  dateTimeOriginal: z.string().optional(),
  software: z.string().optional(),
  strippedVerified: z.boolean().optional(),
});

export const ConfirmedDocumentPiiSummarySchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1).max(200),
  category: z.enum(['email', 'phone', 'dob', 'pin_code', 'address', 'name_like']),
  maskedPreview: z.string().min(1).max(120),
  locationHint: z.string().min(1).max(120),
  confidence: z.enum(['high', 'medium', 'low']),
  publiclyExposedConfirmed: z.boolean(),
});

export const DocumentMetadataSummarySchema = z.object({
  fileName: z.string().min(1).max(200),
  fileType: z.enum(['pdf', 'docx']),
  author: z.string().max(160).optional(),
  creator: z.string().max(160).optional(),
  producer: z.string().max(160).optional(),
  creationDate: z.string().max(80).optional(),
  modificationDate: z.string().max(80).optional(),
  application: z.string().max(160).optional(),
  hasSensitiveMetadata: z.boolean(),
  strippedVerified: z.boolean().optional(),
});

export const UsernameFootprintSummarySchema = z.object({
  username: z.string().min(1).max(80),
  normalizedUsername: z.string().min(1).max(80),
  declaredPlatforms: z.array(z.string().min(1).max(60)).max(30),
  isReusedAcrossPlatforms: z.boolean(),
});

export const PrivacyQuestionnaireInputSchema = z.object({
  publicFullName: PrivacyVisibilitySchema,
  publicPhoneNumber: PrivacyVisibilitySchema,
  publicDateOfBirth: PrivacyVisibilitySchema,
  publicEmail: PrivacyVisibilitySchema,
  publicHomeCityOrAddress: PrivacyVisibilitySchema,
  reusedUsername: z.boolean(),
  predictableUsername: z.boolean(),
  publicSocialProfilesCount: z.number().int().min(0).max(100),
  publicProfileDetailsPublic: PrivacyVisibilitySchema.default('not_sure'),
  publicPhotographs: PrivacyVisibilitySchema.default('not_sure'),
  unnecessaryPersonalInfo: PrivacyVisibilitySchema.default('not_sure'),
  evidenceUrls: z.array(z.string().trim().max(300)).max(10).optional(),
  exifMetadata: ExifMetadataSummarySchema.nullable().optional(),
  documentPiiFindings: z.array(ConfirmedDocumentPiiSummarySchema).max(50).optional(),
  documentMetadataSummaries: z.array(DocumentMetadataSummarySchema).max(20).optional(),
  usernameFootprints: z.array(UsernameFootprintSummarySchema).max(20).optional(),
});

export const ModuleBAssessSchema = z.object({
  input: PrivacyQuestionnaireInputSchema,
  completedActionIds: z.array(z.string()).optional(),
});
