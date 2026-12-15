import type { ConfirmedDocumentPiiSummary } from '../../shared/types.js';

export type PiiCategory = ConfirmedDocumentPiiSummary['category'];

export interface DetectedPiiMatch {
  id: string;
  category: PiiCategory;
  maskedPreview: string;
  locationHint: string;
  confidence: 'high' | 'medium' | 'low';
  contextSnippet: string;
  status: 'pending' | 'confirmed' | 'dismissed';
  publiclyExposedConfirmed: boolean;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***@***';
  const visible = local.slice(0, 1);
  return `${visible}${'*'.repeat(Math.max(3, Math.min(6, local.length - 1)))}@${domain}`;
}

export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return '******';
  const tail = digits.slice(-4);
  return `${'*'.repeat(Math.max(6, digits.length - 4))}${tail}`;
}

export function maskPinCode(pin: string): string {
  return `${pin.slice(0, 2)}****`;
}

export function maskDate(raw: string): string {
  return raw.replace(/\d{2,4}/g, (part, idx) => (idx === 0 ? '**' : part.length === 4 ? '****' : '**'));
}

export function maskGeneric(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 3) return '***';
  return `${trimmed.slice(0, 2)}${'*'.repeat(Math.min(8, trimmed.length - 2))}`;
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+91[\s-]?)?(?:[6-9]\d{9})\b|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g;
const PIN_RE = /\b[1-8]\d{5}\b/g;
const DOB_CONTEXT_RE =
  /\b(?:dob|date\s+of\s+birth|birth\s*date|born\s+on)\s*[:\-]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})\b/gi;
const NAME_CONTEXT_RE =
  /\b(?:full\s+name|name|applicant|candidate)\s*[:\-]\s*([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})\b/g;
const ADDRESS_CONTEXT_RE =
  /\b(?:address|residence|street|road|nagar|sector|layout|apartment|flat)\s*[:\-]?\s*([^\n\r]{8,70})/gi;

/**
 * Scans extracted plain text locally in browser memory for potential PII patterns.
 * Returns masked previews and confidence labels; never stores raw text.
 */
export function detectPiiInText(
  text: string,
  fileName: string,
  maxMatches = 60
): DetectedPiiMatch[] {
  const lines = text.split(/\r?\n/);
  const matches: DetectedPiiMatch[] = [];
  const seen = new Set<string>();

  const pushMatch = (
    category: PiiCategory,
    masked: string,
    lineNum: number,
    confidence: 'high' | 'medium' | 'low',
    snippet: string
  ) => {
    if (matches.length >= maxMatches) return;
    const dedupeKey = `${category}:${masked}:${lineNum}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);

    matches.push({
      id: `pii-${category}-${matches.length + 1}`,
      category,
      maskedPreview: masked,
      locationHint: `Line ${lineNum} in ${fileName}`,
      confidence,
      contextSnippet: snippet.slice(0, 80),
      status: 'pending',
      publiclyExposedConfirmed: false,
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;
    if (!line.trim()) continue;

    // Emails
    for (const m of line.matchAll(EMAIL_RE)) {
      const val = m[0];
      const masked = maskEmail(val);
      pushMatch('email', masked, lineNum, 'high', line.replace(val, masked));
    }

    // Phone numbers
    for (const m of line.matchAll(PHONE_RE)) {
      const val = m[0];
      const masked = maskPhone(val);
      pushMatch('phone', masked, lineNum, 'high', line.replace(val, masked));
    }

    // Contextual DOB
    for (const m of line.matchAll(DOB_CONTEXT_RE)) {
      const dateVal = m[1];
      if (!dateVal) continue;
      const masked = maskDate(dateVal);
      pushMatch('dob', masked, lineNum, 'high', line.replace(dateVal, masked));
    }

    // Indian PIN codes (only flag when not part of a longer number and line has address/pin cue or standalone 6-digit)
    for (const m of line.matchAll(PIN_RE)) {
      const pin = m[0];
      const hasCue = /\b(pin|pincode|postal|zip|india|road|street|nagar|city|state)\b/i.test(line);
      const masked = maskPinCode(pin);
      pushMatch(
        'pin_code',
        masked,
        lineNum,
        hasCue ? 'high' : 'low',
        line.replace(pin, masked)
      );
    }

    // Contextual Full-Name-like text
    for (const m of line.matchAll(NAME_CONTEXT_RE)) {
      const nameVal = m[1];
      if (!nameVal) continue;
      const masked = maskGeneric(nameVal);
      pushMatch('name_like', masked, lineNum, 'medium', line.replace(nameVal, masked));
    }

    // Contextual Postal Address
    for (const m of line.matchAll(ADDRESS_CONTEXT_RE)) {
      const addrVal = m[1];
      if (!addrVal) continue;
      const masked = maskGeneric(addrVal);
      pushMatch('address', masked, lineNum, 'medium', line.replace(addrVal, masked));
    }
  }

  return matches;
}
