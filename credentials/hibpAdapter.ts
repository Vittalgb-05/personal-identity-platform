import crypto from 'node:crypto';
import type {
  BreachRecord,
  ModuleAResult,
  PasswordAssessmentInput,
  StandardizedFinding,
} from '../shared/types.js';

const MOCK_BREACH_CATALOG: BreachRecord[] = [
  {
    name: 'CloudCart Marketplace',
    domain: 'cloudcart.example',
    breachDate: '2024-03-18',
    dataClasses: ['Email addresses', 'Passwords', 'Phone numbers', 'Physical addresses'],
    description:
      'DEMO DATA: Simulated e-commerce breach containing customer emails, password hashes, and shipping details.',
    isVerified: true,
    sourceName: 'Mock HIBP Demo Adapter',
  },
  {
    name: 'StreamPulse Media',
    domain: 'streampulse.example',
    breachDate: '2023-09-05',
    dataClasses: ['Email addresses', 'Usernames', 'Dates of birth'],
    description:
      'DEMO DATA: Simulated media subscription exposure containing subscriber emails and profile attributes.',
    isVerified: true,
    sourceName: 'Mock HIBP Demo Adapter',
  },
  {
    name: 'DevForum Hub',
    domain: 'devforum.example',
    breachDate: '2022-11-12',
    dataClasses: ['Email addresses', 'Passwords', 'IP addresses'],
    description:
      'DEMO DATA: Simulated developer forum credential dump.',
    isVerified: true,
    sourceName: 'Mock HIBP Demo Adapter',
  },
];

const DEMO_COMMON_PASSWORDS = [
  { plain: 'password', count: 9545824 },
  { plain: '123456', count: 29124831 },
  { plain: '12345678', count: 5120394 },
  { plain: 'qwerty', count: 4031288 },
  { plain: 'letmein', count: 1482910 },
  { plain: 'admin123', count: 782190 },
  { plain: 'welcome', count: 1120432 },
  { plain: 'Password123!', count: 14209 },
  { plain: 'p@ssword', count: 31820 },
];

const MOCK_PWNED_HASHES = DEMO_COMMON_PASSWORDS.map((entry) => {
  const sha1 = crypto.createHash('sha1').update(entry.plain).digest('hex').toUpperCase();
  return {
    prefix: sha1.slice(0, 5),
    suffix: sha1.slice(5),
    count: entry.count,
  };
});

export async function lookupEmailBreaches(
  email: string,
  mode: 'mock' | 'live'
): Promise<{ breaches: BreachRecord[]; actualMode: 'mock' | 'live'; note: string }> {
  const normalized = email.trim().toLowerCase();

  if (mode === 'live') {
    const apiKey = process.env.HIBP_API_KEY;
    if (apiKey) {
      try {
        const res = await fetch(
          `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(normalized)}?truncateResponse=false`,
          {
            headers: {
              'hibp-api-key': apiKey,
              'user-agent': 'Personal-Identity-Platform',
            },
          }
        );
        if (res.status === 404) {
          return {
            breaches: [],
            actualMode: 'live',
            note: 'Live check via Have I Been Pwned (HIBP v3): 0 breaches found.',
          };
        }
        if (res.ok) {
          const data = (await res.json()) as Array<{
            Name: string;
            Domain: string;
            BreachDate: string;
            DataClasses: string[];
            Description: string;
            IsVerified: boolean;
          }>;
          return {
            actualMode: 'live',
            note: `Live check via Have I Been Pwned (HIBP v3): ${data.length} breach(es) found.`,
            breaches: data.map((b) => ({
              name: b.Name,
              domain: b.Domain,
              breachDate: b.BreachDate,
              dataClasses: b.DataClasses,
              description: b.Description.replace(/<[^>]+>/g, ''),
              isVerified: b.IsVerified,
              sourceName: 'HIBP v3',
            })),
          };
        }
      } catch {
        // Fall through to XposedOrNot
      }
    }

    try {
      const xonRes = await fetch(
        `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(normalized)}`,
        {
          headers: { 'user-agent': 'Personal-Identity-Platform' },
        }
      );
      if (xonRes.status === 404) {
        return {
          breaches: [],
          actualMode: 'live',
          note: 'Live email breach check via XposedOrNot API: 0 breaches found.',
        };
      }
      if (xonRes.ok) {
        const xonData = (await xonRes.json()) as {
          ExposedBreaches?: {
            breaches_details?: Array<{
              breach: string;
              domain: string;
              xposed_date: string;
              xposed_data: string;
              details: string;
              verified: string;
            }>;
          } | null;
        };

        const details = xonData.ExposedBreaches?.breaches_details ?? [];
        const breaches: BreachRecord[] = details.map((b) => ({
          name: b.breach,
          domain: b.domain || 'unknown',
          breachDate: b.xposed_date || 'Unknown',
          dataClasses: (b.xposed_data || 'Email addresses')
            .split(';')
            .map((s) => s.trim())
            .filter(Boolean),
          description: b.details || '',
          isVerified: String(b.verified).toLowerCase() === 'yes',
          sourceName: 'XposedOrNot',
        }));

        return {
          breaches,
          actualMode: 'live',
          note: `Live email breach check via XposedOrNot API: ${breaches.length} breach${breaches.length === 1 ? '' : 'es'} found.`,
        };
      }
    } catch {
      // Never inject synthetic breaches in live mode
    }

    return {
      breaches: [],
      actualMode: 'live',
      note: 'Live breach API was unreachable or rate-limited; no synthetic breaches were added.',
    };
  }

  const mock = getMockBreachesForEmail(normalized);
  return {
    breaches: mock,
    actualMode: 'mock',
    note: `DEMO DATA (Offline Mock Adapter): ${mock.length} simulated breach(es) returned.`,
  };
}

function getMockBreachesForEmail(normalizedEmail: string): BreachRecord[] {
  if (
    normalizedEmail.includes('safe') ||
    normalizedEmail.includes('clean') ||
    normalizedEmail.includes('nodata')
  ) {
    return [];
  }
  if (normalizedEmail.includes('single') || normalizedEmail.includes('light')) {
    return [MOCK_BREACH_CATALOG[1]];
  }
  return MOCK_BREACH_CATALOG;
}

export async function lookupPwnedRange(
  prefix: string,
  mode: 'mock' | 'live'
): Promise<{ lines: string[]; actualMode: 'mock' | 'live' }> {
  const cleanPrefix = prefix.trim().toUpperCase();
  if (!/^[0-9A-F]{5}$/.test(cleanPrefix)) {
    throw new Error('k-anonymity prefix must be exactly 5 hexadecimal characters.');
  }

  if (mode === 'live') {
    try {
      const res = await fetch(`https://api.pwnedpasswords.com/range/${cleanPrefix}`, {
        headers: {
          'user-agent': 'Personal-Identity-Platform',
          'Add-Padding': 'true',
        },
      });
      if (res.ok) {
        const text = await res.text();
        // Filter out Add-Padding: true dummy entries with count === 0
        const lines = text
          .split(/\r?\n/)
          .filter(Boolean)
          .filter((line) => {
            const parts = line.split(':');
            return Number.parseInt(parts[1] ?? '0', 10) > 0;
          });
        return {
          lines,
          actualMode: 'live',
        };
      }
    } catch {
      // Fallback to mock range only if offline
    }
  }

  const matching = MOCK_PWNED_HASHES.filter((h) => h.prefix === cleanPrefix).map(
    (h) => `${h.suffix}:${h.count}`
  );

  const decoys = [
    '0018A45C4D1DEF81644B54AB7F969B88D65:1',
    '00D4F6E8FA6EECAD2A3AA415EEC418D38EC:2',
    '011053FD0102E94D6AE2F8B83D76FAF94F6:4',
    '00000000000000000000000000000000000:0', // simulated Add-Padding 0-count line
  ].filter((line) => Number.parseInt(line.split(':')[1] ?? '0', 10) > 0);

  return {
    lines: [...matching, ...decoys],
    actualMode: 'mock',
  };
}

export function buildModuleAResult(
  email: string,
  mode: 'mock' | 'live',
  breaches: BreachRecord[],
  passwordAssessment?: PasswordAssessmentInput,
  datasetStatus?: string
): ModuleAResult {
  const findings: StandardizedFinding[] = [];

  for (const breach of breaches) {
    const includesPasswords = breach.dataClasses.some((c) =>
      c.toLowerCase().includes('password')
    );
    findings.push({
      id: `mod-a-breach-${breach.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      title: `Email found in ${breach.name} breach (${breach.breachDate})`,
      tier: 'verified_exposure',
      severity: includesPasswords ? 'Critical' : 'High',
      source: 'module_a_credentials',
      evidenceLabel: 'confirmed',
      whatIsExposed: `Your verified email (${email}) appeared in the ${breach.name} dataset (${breach.sourceName}) with reported categories: ${breach.dataClasses.join(', ')}.`,
      whyItMatters: includesPasswords
        ? 'Breached passwords and personal details can be replayed in credential-stuffing attacks across your other accounts.'
        : 'Exposed email and profile metadata increases targeted phishing, spam, and social-engineering risk.',
      whatToDoFirst: includesPasswords
        ? `Change your password on ${breach.domain} and any other service sharing that password, then enable 2FA.`
        : `Watch for phishing impersonating ${breach.name} and ensure 2FA is enabled on your primary email.`,
      confirmedFacts: [
        `Verified email ${email} matched ${breach.name} (${breach.breachDate})`,
        `Source: ${breach.sourceName}`,
      ],
      inferredContext: [
        `Reported breach categories: ${breach.dataClasses.join(', ')}`,
      ],
      metadata: {
        breachName: breach.name,
        breachDate: breach.breachDate,
        sourceName: breach.sourceName,
        datasetMode: mode,
        dataClasses: breach.dataClasses,
      },
    });
  }

  if (passwordAssessment) {
    if (passwordAssessment.pwnedCount > 0) {
      findings.push({
        id: 'mod-a-password-pwned',
        title: `Password appeared ${passwordAssessment.pwnedCount.toLocaleString()} times in known breaches`,
        tier: 'verified_exposure',
        severity: 'Critical',
        source: 'module_a_credentials',
        evidenceLabel: 'confirmed',
        whatIsExposed:
          'Using client-side SHA-1 k-anonymity (5-character prefix only), this password matched a known compromised password hash.',
        whyItMatters:
          'Automated credential-stuffing tools try known breached passwords first. Any account using this password can be compromised rapidly.',
        whatToDoFirst:
          'Stop using this password immediately. Replace it with a unique 14+ character passphrase generated by a password manager.',
        confirmedFacts: [
          `Matched ${passwordAssessment.pwnedCount.toLocaleString()} occurrences via SHA-1 k-anonymity`,
        ],
        metadata: {
          pwnedCount: passwordAssessment.pwnedCount,
          sha1Prefix: passwordAssessment.sha1Prefix ?? 'N/A',
        },
      });
    }

    if (passwordAssessment.strengthScore <= 2) {
      findings.push({
        id: 'mod-a-password-weak',
        title: `Weak password strength (${passwordAssessment.strengthLabel})`,
        tier: 'security_weakness',
        severity: passwordAssessment.strengthScore <= 1 ? 'High' : 'Medium',
        source: 'module_a_credentials',
        evidenceLabel: 'confirmed',
        whatIsExposed: `Client-side zxcvbn-ts analysis rated your tested password "${passwordAssessment.strengthLabel}" (length: ${passwordAssessment.length}${passwordAssessment.crackTimeDisplay ? `, offline crack estimate: ${passwordAssessment.crackTimeDisplay}` : ''}).`,
        whyItMatters:
          'Short, dictionary-based, or predictable passwords can be guessed quickly via offline brute-force or targeted wordlists.',
        whatToDoFirst:
          passwordAssessment.feedbackSuggestions?.[0] ||
          'Use a random passphrase of at least 14 characters mixing unrelated words.',
        metadata: {
          strengthScore: passwordAssessment.strengthScore,
          strengthLabel: passwordAssessment.strengthLabel,
          length: passwordAssessment.length,
        },
      });
    }

    if (passwordAssessment.hasReuseRisk) {
      const count = passwordAssessment.reusedAcrossCount ?? 2;
      findings.push({
        id: 'mod-a-password-reuse',
        title: `Password reuse reported across ${count}+ accounts`,
        tier: 'security_weakness',
        severity: breaches.length > 0 || passwordAssessment.pwnedCount > 0 ? 'Critical' : 'High',
        source: 'module_a_credentials',
        evidenceLabel: 'self_reported',
        whatIsExposed: `You reported reusing this password across approximately ${count}+ online accounts.`,
        whyItMatters:
          'If any single service is breached, attackers replay that email/password pair on banking, email, and shopping accounts.',
        whatToDoFirst:
          'Make every account password unique—starting with primary email, banking, and government portals.',
        metadata: {
          reusedAcrossCount: count,
        },
      });
    }
  }

  return {
    email,
    mode,
    datasetStatus:
      datasetStatus ?? (mode === 'mock' ? 'DEMO DATA (Offline Mock Adapter)' : 'Live API'),
    breaches,
    passwordChecked: Boolean(passwordAssessment),
    passwordAssessment,
    findings,
  };
}
