import type {
  EvidenceTier,
  SeverityLevel,
  StandardizedFinding,
} from '../shared/types.js';
import { StandardizedFindingSchema } from '../shared/schemas.js';

const SEVERITY_ORDER: Record<SeverityLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const TIER_ORDER: Record<EvidenceTier, number> = {
  verified_exposure: 3,
  security_weakness: 2,
  potential_privacy_risk: 1,
};

export interface RiskAggregationResult {
  prioritizedFindings: StandardizedFinding[];
  highestSeverity: SeverityLevel | 'None';
  deduplicatedCount: number;
  byTier: Record<EvidenceTier, number>;
  bySeverity: Record<SeverityLevel, number>;
}

/**
 * Validates every Module A and Module B finding against the canonical Zod schema,
 * deduplicates findings, enforces strict 3-tier separation (without any opaque 0-100 score),
 * and sorts deterministically by Severity then EvidenceTier.
 */
export function aggregateAndScoreFindings(
  moduleAFindings: StandardizedFinding[],
  moduleBFindings: StandardizedFinding[]
): RiskAggregationResult {
  const combined = [...moduleAFindings, ...moduleBFindings];
  const validated: StandardizedFinding[] = [];

  for (const rawFinding of combined) {
    const parsed = StandardizedFindingSchema.safeParse(rawFinding);
    if (!parsed.success) {
      throw new Error(
        `Invalid or untagged finding rejected by Risk Engine: ${parsed.error.issues[0]?.message ?? 'schema mismatch'}`
      );
    }
    validated.push(parsed.data);
  }

  // Deduplicate by id or normalized (tier + title)
  const seenKeys = new Set<string>();
  const unique: StandardizedFinding[] = [];
  let deduplicatedCount = 0;

  for (const finding of validated) {
    const dedupeKey = `${finding.id}::${finding.tier}`;
    const titleKey = `${finding.tier}::${finding.title.trim().toLowerCase()}`;
    if (seenKeys.has(dedupeKey) || seenKeys.has(titleKey)) {
      deduplicatedCount += 1;
      continue;
    }
    seenKeys.add(dedupeKey);
    seenKeys.add(titleKey);
    unique.push(finding);
  }

  // Deterministic sort: Severity desc, then EvidenceTier desc, then id asc
  const prioritizedFindings = [...unique].sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[b.severity] - SEVERITY_ORDER[a.severity];
    if (sevDiff !== 0) return sevDiff;
    const tierDiff = TIER_ORDER[b.tier] - TIER_ORDER[a.tier];
    if (tierDiff !== 0) return tierDiff;
    return a.id.localeCompare(b.id);
  });

  const byTier: Record<EvidenceTier, number> = {
    verified_exposure: 0,
    security_weakness: 0,
    potential_privacy_risk: 0,
  };

  const bySeverity: Record<SeverityLevel, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };

  for (const f of prioritizedFindings) {
    byTier[f.tier] += 1;
    bySeverity[f.severity] += 1;
  }

  let highestSeverity: SeverityLevel | 'None' = 'None';
  if (bySeverity.Critical > 0) highestSeverity = 'Critical';
  else if (bySeverity.High > 0) highestSeverity = 'High';
  else if (bySeverity.Medium > 0) highestSeverity = 'Medium';
  else if (bySeverity.Low > 0) highestSeverity = 'Low';

  return {
    prioritizedFindings,
    highestSeverity,
    deduplicatedCount,
    byTier,
    bySeverity,
  };
}
