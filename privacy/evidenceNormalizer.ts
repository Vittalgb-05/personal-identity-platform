import type { StandardizedFinding } from '../shared/types.js';
import type { PrivacyEvidenceRecord } from './privacyTypes.js';

/**
 * Normalizes internal Module B PrivacyEvidenceRecord items into the canonical
 * shared StandardizedFinding format (strictly `potential_privacy_risk`),
 * deduplicating by id and never embedding raw document contents or precise GPS coordinates.
 */
export function normalizePrivacyEvidenceToFindings(
  records: PrivacyEvidenceRecord[]
): StandardizedFinding[] {
  const seen = new Set<string>();
  const findings: StandardizedFinding[] = [];

  for (const rec of records) {
    if (seen.has(rec.id)) continue;
    seen.add(rec.id);

    const inferredWithLimitations = [
      ...rec.inferredContext,
      ...rec.limitations.map((l) => `Limitation: ${l}`),
    ];

    findings.push({
      id: rec.id,
      title: rec.title,
      tier: 'potential_privacy_risk',
      severity: rec.severity,
      source: 'module_b_privacy',
      evidenceLabel: rec.certainty,
      whatIsExposed: rec.whatIsExposed,
      whyItMatters: rec.whyItMatters,
      whatToDoFirst: rec.whatToDoFirst,
      confirmedFacts: rec.confirmedFacts.length > 0 ? rec.confirmedFacts : undefined,
      inferredContext:
        inferredWithLimitations.length > 0 ? inferredWithLimitations : undefined,
      metadata: {
        ...rec.metadata,
        privacySourceType: rec.sourceType,
        detectionMethod: rec.detectionMethod,
        userConfirmed: rec.userConfirmed,
      },
    });
  }

  return findings;
}
