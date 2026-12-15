import type { UsernameFootprintSummary } from '../shared/types.js';
import type { PrivacyEvidenceRecord } from './privacyTypes.js';

export interface UsernameDeclarationInput {
  username: string;
  platforms: string[];
}

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '').toLowerCase();
}

export function validateUsername(raw: string): boolean {
  const clean = normalizeUsername(raw);
  return /^[a-z0-9._-]{2,64}$/.test(clean);
}

/**
 * Analyzes user-declared usernames and platforms for cross-platform reuse.
 * Deduplicates platforms case-insensitively and never scrapes external sites.
 */
export function analyzeUsernames(
  entries: UsernameDeclarationInput[]
): UsernameFootprintSummary[] {
  const byNormalized = new Map<
    string,
    { rawDisplay: string; platforms: Map<string, string> }
  >();

  for (const entry of entries) {
    if (!validateUsername(entry.username)) continue;
    const norm = normalizeUsername(entry.username);
    const existing = byNormalized.get(norm) ?? {
      rawDisplay: entry.username.trim().replace(/^@+/, ''),
      platforms: new Map<string, string>(),
    };

    for (const p of entry.platforms) {
      const trimmed = p.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!existing.platforms.has(key)) {
        existing.platforms.set(key, trimmed);
      }
    }
    byNormalized.set(norm, existing);
  }

  const summaries: UsernameFootprintSummary[] = [];
  for (const [norm, data] of byNormalized.entries()) {
    const declaredPlatforms = Array.from(data.platforms.values());
    summaries.push({
      username: data.rawDisplay,
      normalizedUsername: norm,
      declaredPlatforms,
      isReusedAcrossPlatforms: declaredPlatforms.length >= 2,
    });
  }
  return summaries;
}

export function buildUsernameEvidenceRecords(
  summaries: UsernameFootprintSummary[]
): PrivacyEvidenceRecord[] {
  const now = new Date().toISOString();
  const records: PrivacyEvidenceRecord[] = [];

  for (const s of summaries) {
    if (!s.isReusedAcrossPlatforms) continue;
    records.push({
      id: `mod-b-username-reuse-${s.normalizedUsername.replace(/[^a-z0-9]+/g, '-')}`,
      title: `Username "${s.username}" reused across ${s.declaredPlatforms.length} declared platforms`,
      sourceType: 'username_footprint',
      sourceIdentifier: s.username,
      detectionMethod: 'user_declared',
      userConfirmed: true,
      evidenceTimestamp: now,
      category: 'username_reuse',
      certainty: 'self_reported',
      severity: s.declaredPlatforms.length >= 4 ? 'High' : 'Medium',
      whatIsExposed: `You declared using "${s.username}" across: ${s.declaredPlatforms.join(', ')}.`,
      whyItMatters:
        'Reusing the same handle across platforms makes separate online identities trivial to correlate and profile.',
      whatToDoFirst:
        'Use distinct usernames for sensitive/financial or personal accounts versus public forums.',
      confirmedFacts: [
        `User-declared reuse across ${s.declaredPlatforms.length} platforms (${s.declaredPlatforms.join(', ')})`,
      ],
      inferredContext: [
        'User-declared reuse only; no unauthorized scraping or external account enumeration was performed.',
      ],
      limitations: [
        'Confirmed account ownership on external platforms requires separate verification.',
      ],
      metadata: {
        username: s.normalizedUsername,
        platforms: s.declaredPlatforms,
      },
    });
  }

  return records;
}
