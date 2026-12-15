import { describe, expect, it } from 'vitest';
import { aggregateAndScoreFindings } from '../risk-engine/riskEngine.js';
import { generateIdentityProtectionReport } from '../report/reportGenerator.js';
import type { StandardizedFinding } from '../shared/types.js';

describe('Module C: Risk Engine & Report Generator', () => {
  it('rejects untagged or malformed findings via canonical Zod schema', () => {
    const badFinding = {
      id: 'bad-1',
      title: 'Missing tier',
      severity: 'High',
      source: 'module_a_credentials',
      whatIsExposed: 'x',
      whyItMatters: 'y',
      whatToDoFirst: 'z',
    } as unknown as StandardizedFinding;

    expect(() => aggregateAndScoreFindings([badFinding], [])).toThrow();
  });

  it('deduplicates identical findings and sorts deterministically without overallScore', () => {
    const f1: StandardizedFinding = {
      id: 'f-low',
      title: 'Low finding',
      tier: 'potential_privacy_risk',
      severity: 'Low',
      source: 'module_b_privacy',
      whatIsExposed: 'a',
      whyItMatters: 'b',
      whatToDoFirst: 'c',
    };
    const f2: StandardizedFinding = {
      id: 'f-crit',
      title: 'Critical finding',
      tier: 'verified_exposure',
      severity: 'Critical',
      source: 'module_a_credentials',
      whatIsExposed: 'a',
      whyItMatters: 'b',
      whatToDoFirst: 'c',
    };

    const agg = aggregateAndScoreFindings([f2, f2], [f1]);
    expect(agg.deduplicatedCount).toBe(1);
    expect(agg.prioritizedFindings).toHaveLength(2);
    expect(agg.prioritizedFindings[0].id).toBe('f-crit');
    expect(agg.highestSeverity).toBe('Critical');
  });

  it('generates secret-free report with no overallScore field', () => {
    const report = generateIdentityProtectionReport('user@example.com');
    expect('overallScore' in report).toBe(false);
    const json = JSON.stringify(report);
    expect(json).not.toContain('devOtpHint');
    expect(json).not.toContain('latitude');
    expect(report.complianceAndLimitations.limitations.length).toBeGreaterThanOrEqual(4);
  });
});
