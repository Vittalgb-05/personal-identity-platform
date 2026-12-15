import { describe, expect, it } from 'vitest';
import {
  buildModuleAResult,
  lookupEmailBreaches,
  lookupPwnedRange,
} from '../credentials/hibpAdapter.js';
import {
  evaluatePasswordForKAnonymity,
  matchPwnedSuffixes,
  sha1HexUpper,
} from '../credentials/client/passwordUtils.js';

describe('Module A: Credentials & k-Anonymity', () => {
  it('computes SHA-1 hex uppercase and splits 5-char prefix', async () => {
    const hash = await sha1HexUpper('password');
    expect(hash).toBe('5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');

    const local = await evaluatePasswordForKAnonymity('password');
    expect(local.sha1Prefix).toBe('5BAA6');
    expect(local.sha1Suffix).toBe('1E4C9B93F3F0682250B6CF8331B7EE68FD8');
    expect(local.strengthScore).toBe(0);
  });

  it('filters Add-Padding 0-count entries and matches real pwned suffixes', () => {
    const lines = [
      '1E4C9B93F3F0682250B6CF8331B7EE68FD8:0', // Add-Padding dummy entry
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA:42',
    ];
    expect(matchPwnedSuffixes(lines, '1E4C9B93F3F0682250B6CF8331B7EE68FD8')).toBe(0);
    expect(matchPwnedSuffixes(lines, 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA')).toBe(42);
  });

  it('returns mock breaches for demo.exposed@example.com and 0 for safe@example.com', async () => {
    const exposed = await lookupEmailBreaches('demo.exposed@example.com', 'mock');
    expect(exposed.actualMode).toBe('mock');
    expect(exposed.breaches.length).toBeGreaterThan(0);

    const safe = await lookupEmailBreaches('safe@example.com', 'mock');
    expect(safe.breaches).toHaveLength(0);
  });

  it('rejects invalid k-anonymity prefixes', async () => {
    await expect(lookupPwnedRange('123', 'mock')).rejects.toThrow();
    await expect(lookupPwnedRange('ZZZZZ', 'mock')).rejects.toThrow();
  });

  it('tags breach/pwned findings as verified_exposure and weak/reuse as security_weakness', async () => {
    const { breaches } = await lookupEmailBreaches('demo.exposed@example.com', 'mock');
    const res = buildModuleAResult('demo.exposed@example.com', 'mock', breaches, {
      sha1Prefix: '5BAA6',
      pwnedCount: 100,
      strengthScore: 1,
      strengthLabel: 'Weak',
      length: 6,
      hasReuseRisk: true,
      reusedAcrossCount: 4,
    });

    const pwned = res.findings.find((f) => f.id === 'mod-a-password-pwned');
    const weak = res.findings.find((f) => f.id === 'mod-a-password-weak');
    const reuse = res.findings.find((f) => f.id === 'mod-a-password-reuse');

    expect(pwned?.tier).toBe('verified_exposure');
    expect(weak?.tier).toBe('security_weakness');
    expect(reuse?.tier).toBe('security_weakness');
  });
});
