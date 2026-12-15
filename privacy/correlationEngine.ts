import type { BreachRecord, PrivacyQuestionnaireInput } from '../shared/types.js';
import type { PrivacyEvidenceRecord } from './privacyTypes.js';

export interface CorrelationOutput {
  records: PrivacyEvidenceRecord[];
  highRiskCombinations: string[];
}

export function runBreachCorrelationEngine(
  input: PrivacyQuestionnaireInput,
  moduleABreaches: BreachRecord[] = []
): CorrelationOutput {
  const records: PrivacyEvidenceRecord[] = [];
  const highRiskCombinations: string[] = [];
  const now = new Date().toISOString();
  const isPublic = (v: string) => v === 'public';

  const breachCategories = new Set<string>();
  const breachSources = new Set<string>();
  for (const b of moduleABreaches) {
    breachSources.add(b.name);
    for (const dc of b.dataClasses) {
      breachCategories.add(dc);
    }
  }
  const hasBreachCategory = (keyword: string) =>
    Array.from(breachCategories).some((c) => c.toLowerCase().includes(keyword));

  const breachSourceLabel =
    breachSources.size > 0 ? Array.from(breachSources).join(', ') : 'Module A';

  // Rule 1: Reported name exposure + confirmed public contact information
  if (hasBreachCategory('name') && (isPublic(input.publicPhoneNumber) || isPublic(input.publicEmail))) {
    const combo = 'Breached Name Category + Public Contact Info';
    highRiskCombinations.push(combo);
    records.push({
      id: 'mod-b-corr-breached-name-public-contact',
      title: 'Breached name category paired with publicly visible contact info',
      sourceType: 'breach_correlation',
      sourceIdentifier: breachSourceLabel,
      detectionMethod: 'deterministic_correlation',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'contact_correlation',
      certainty: 'category_level',
      severity: 'High',
      whatIsExposed:
        'A Module A breach dataset reported "Names" as an exposed category, and you confirmed your phone number or email is publicly visible.',
      whyItMatters:
        'Attackers can cross-reference breach records with public contact details to craft convincing spear-phishing messages. Note: a category-level "Names" label does not confirm your specific legal name was leaked.',
      whatToDoFirst:
        'Restrict public phone/email visibility on social profiles and enable phishing-resistant 2FA on your email.',
      confirmedFacts: [
        `User confirmed public contact visibility (${isPublic(input.publicPhoneNumber) ? 'phone' : 'email'})`,
        `Breach dataset(s) (${breachSourceLabel}) reported category: Names`,
      ],
      inferredContext: [
        'Category-level breach reporting does not prove your individual name record was exposed, but increases targeted phishing correlation risk.',
      ],
      limitations: [
        'Cannot establish from category-level breach data alone whether your exact full name appeared in the dump.',
      ],
      metadata: { combination: combo },
    });
  }

  // Rule 2: Reported exposed contact info + public date of birth
  if (
    (hasBreachCategory('email') || hasBreachCategory('phone')) &&
    isPublic(input.publicDateOfBirth)
  ) {
    const combo = 'Reported Exposed Contact Info + Public Date of Birth';
    highRiskCombinations.push(combo);
    records.push({
      id: 'mod-b-corr-exposed-contact-public-dob',
      title: 'Reported exposed contact info combined with public date of birth',
      sourceType: 'breach_correlation',
      sourceIdentifier: breachSourceLabel,
      detectionMethod: 'deterministic_correlation',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'dob_correlation',
      certainty: 'category_level',
      severity: 'High',
      whatIsExposed:
        'Module A reported exposed contact categories (email/phone) alongside a publicly visible date of birth.',
      whyItMatters:
        'Date of birth is a permanent identifier frequently used in support and KYC verification; combining it with leaked contact info raises social-engineering risk.',
      whatToDoFirst:
        'Hide your birth date (especially birth year) on all public social media and directory profiles.',
      confirmedFacts: [
        'User confirmed Date of Birth is publicly visible',
        `Module A (${breachSourceLabel}) reported contact-related breach categories`,
      ],
      inferredContext: [
        'Potential correlation only — does not indicate confirmed identity theft.',
      ],
      limitations: [
        'Public DOB visibility is self-reported and not independently crawled.',
      ],
      metadata: { combination: combo },
    });
  }

  // Rule 3: Public full name + DOB + phone number
  if (
    isPublic(input.publicFullName) &&
    isPublic(input.publicDateOfBirth) &&
    isPublic(input.publicPhoneNumber)
  ) {
    const combo = 'Public Full Name + Date of Birth + Phone Number';
    highRiskCombinations.push(combo);
    records.push({
      id: 'mod-b-corr-name-dob-phone',
      title: 'High-risk public PII combination: Full Name + Date of Birth + Phone Number',
      sourceType: 'breach_correlation',
      sourceIdentifier: 'Privacy Audit',
      detectionMethod: 'deterministic_correlation',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'kyc_spoofing_risk',
      certainty: 'self_reported',
      severity: 'Critical',
      whatIsExposed:
        'You confirmed your full name, date of birth, and phone number are all publicly visible online.',
      whyItMatters:
        'Together, these three attributes are commonly abused for SIM-swap fraud, account-recovery social engineering, and unauthorized KYC impersonation.',
      whatToDoFirst:
        'Set phone number and date of birth visibility to Private immediately, and enable a carrier SIM-lock / port-out PIN.',
      confirmedFacts: [
        'User self-reported Public Full Name, Public Date of Birth, and Public Phone Number',
      ],
      inferredContext: [
        'High-risk combination for SIM-swap and knowledge-based verification abuse (not confirmed compromise).',
      ],
      limitations: [
        'Based on user-confirmed visibility settings.',
      ],
      metadata: { combination: combo },
    });
  }

  // Rule 4: Username reuse + reported breached account info
  const declaredReusedCount = (input.usernameFootprints ?? []).filter(
    (u) => u.isReusedAcrossPlatforms
  ).length;
  if (
    (input.reusedUsername || declaredReusedCount > 0) &&
    (moduleABreaches.length > 0 || input.publicSocialProfilesCount >= 3)
  ) {
    const combo = 'Username Reuse + Breached/Multiple Public Accounts';
    highRiskCombinations.push(combo);
    records.push({
      id: 'mod-b-corr-username-reuse-breach',
      title: 'Cross-platform correlation risk: Reused username with exposed account history',
      sourceType: 'breach_correlation',
      sourceIdentifier: moduleABreaches.length > 0 ? breachSourceLabel : 'Username Analyzer',
      detectionMethod: 'deterministic_correlation',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'username_correlation',
      certainty: 'self_reported',
      severity: moduleABreaches.length > 0 ? 'High' : 'Medium',
      whatIsExposed:
        'You reported reusing the same username across services while having public profiles and/or breached account records.',
      whyItMatters:
        'Reused handles let data brokers and attackers link breached accounts to your active public profiles, comments, and workplace details.',
      whatToDoFirst:
        'Use distinct usernames for sensitive/financial accounts versus public forums, and retire handles linked to older breaches.',
      confirmedFacts: [
        `User reported username reuse (${input.publicSocialProfilesCount} public profile(s))`,
        ...(moduleABreaches.length > 0
          ? [`Module A identified ${moduleABreaches.length} breach record(s)`]
          : []),
      ],
      inferredContext: ['Cross-platform handle correlation increases profiling risk.'],
      limitations: ['Does not verify account ownership on external platforms.'],
      metadata: {
        combination: combo,
        publicSocialProfilesCount: input.publicSocialProfilesCount,
      },
    });
  }

  // Rule 5: Photo GPS metadata + identifiable public profile info
  if (
    input.exifMetadata?.hasGpsCoordinates &&
    (isPublic(input.publicFullName) ||
      isPublic(input.publicHomeCityOrAddress) ||
      isPublic(input.publicPhotographs))
  ) {
    const combo = 'Photo GPS Metadata + Identifiable Public Profile Info';
    highRiskCombinations.push(combo);
    records.push({
      id: 'mod-b-corr-photo-gps-profile',
      title: 'Physical location correlation: Photo GPS metadata paired with public profile',
      sourceType: 'breach_correlation',
      sourceIdentifier: input.exifMetadata.fileName,
      detectionMethod: 'deterministic_correlation',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'location_correlation',
      certainty: 'metadata_detected',
      severity: 'Critical',
      whatIsExposed: `Local inspection detected embedded GPS coordinates in "${input.exifMetadata.fileName}" alongside identifiable public profile information.`,
      whyItMatters:
        'If uploaded to a platform that preserves EXIF metadata, embedded GPS coordinates can link your real-world identity to your home, school, or workplace.',
      whatToDoFirst:
        'Use the Photo Privacy Center to download an EXIF-stripped clean copy before uploading, and disable camera location tagging.',
      confirmedFacts: [
        `Local exifr inspection confirmed GPS metadata in ${input.exifMetadata.fileName}`,
        'User confirmed identifiable public profile or public photographs',
      ],
      inferredContext: [
        'Exact GPS coordinates remain strictly in browser memory and were not transmitted.',
      ],
      limitations: ['Depends on whether the target platform strips EXIF on upload.'],
      metadata: {
        combination: combo,
        fileName: input.exifMetadata.fileName,
      },
    });
  }

  return { records, highRiskCombinations };
}
