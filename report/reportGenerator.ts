import crypto from 'node:crypto';
import type {
  IdentityProtectionReport,
  ModuleAResult,
  ModuleBResult,
} from '../shared/types.js';
import { aggregateAndScoreFindings } from '../risk-engine/riskEngine.js';

export function generateIdentityProtectionReport(
  email: string,
  moduleA?: ModuleAResult,
  moduleB?: ModuleBResult
): IdentityProtectionReport {
  const agg = aggregateAndScoreFindings(
    moduleA?.findings ?? [],
    moduleB?.findings ?? []
  );

  const topActions = agg.prioritizedFindings.slice(0, 6).map((f, index) => ({
    priority: index + 1,
    findingId: f.id,
    severity: f.severity,
    tier: f.tier,
    action: f.whatToDoFirst,
    reason: f.title,
  }));

  return {
    reportId: `PIP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    generatedAt: new Date().toISOString(),
    assessedEmail: email,
    datasetMode: moduleA ? moduleA.mode : 'not_run',
    highestSeverity: agg.highestSeverity,
    deduplicatedCount: agg.deduplicatedCount,
    summary: {
      totalFindings: agg.prioritizedFindings.length,
      byTier: agg.byTier,
      bySeverity: agg.bySeverity,
    },
    prioritizedFindings: agg.prioritizedFindings,
    topActions,
    complianceAndLimitations: {
      framework:
        'Aligned with Digital Personal Data Protection (DPDP) Act fiduciary obligations',
      effectiveDate: '13 May 2027',
      ephemeralNotice:
        'Privacy-by-design: Zero raw passwords, OTPs, session secrets, or precise GPS coordinates are stored or exported. All session state is held ephemerally in memory.',
      limitations: [
        'Absence from a breach dataset does not guarantee that your accounts have never been compromised.',
        'Self-reported privacy answers in Module B may be incomplete and reflect user-provided visibility.',
        'Potential correlations are analytical risk indicators, not confirmed compromises or identity theft.',
        'Severity ratings (Critical, High, Medium, Low) represent practical remediation guidance, not statistical compromise probabilities.',
        'Mock dataset results are explicitly labelled DEMO DATA and are not live breach intelligence.',
      ],
    },
  };
}
