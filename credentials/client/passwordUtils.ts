import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommonPackage from '@zxcvbn-ts/language-common';
import * as zxcvbnEnPackage from '@zxcvbn-ts/language-en';
import type { PasswordAssessmentInput } from '../../shared/types';

let zxcvbnInstance: ZxcvbnFactory | null = null;

function getZxcvbn(): ZxcvbnFactory {
  if (!zxcvbnInstance) {
    zxcvbnInstance = new ZxcvbnFactory({
      translations: zxcvbnEnPackage.translations,
      graphs: zxcvbnCommonPackage.adjacencyGraphs,
      dictionary: {
        ...zxcvbnCommonPackage.dictionary,
        ...zxcvbnEnPackage.dictionary,
      },
    });
  }
  return zxcvbnInstance;
}

export interface LocalPasswordEvaluation {
  sha1Prefix: string;
  sha1Suffix: string;
  strengthScore: 0 | 1 | 2 | 3 | 4;
  strengthLabel: PasswordAssessmentInput['strengthLabel'];
  crackTimeDisplay: string;
  feedbackWarning?: string;
  feedbackSuggestions: string[];
  length: number;
}

export async function sha1HexUpper(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-1', encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function evaluatePasswordStrengthLocally(password: string): Omit<
  LocalPasswordEvaluation,
  'sha1Prefix' | 'sha1Suffix'
> {
  const result = getZxcvbn().check(password);
  const score = result.score as 0 | 1 | 2 | 3 | 4;

  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordAssessmentInput['strengthLabel']> = {
    0: 'Very Weak',
    1: 'Weak',
    2: 'Fair',
    3: 'Strong',
    4: 'Very Strong',
  };

  const seconds = Math.max(0, result.guesses / 1e4);
  const crackTimeDisplay =
    seconds < 1
      ? 'less than a second'
      : seconds < 60
        ? `${Math.round(seconds)} seconds`
        : seconds < 3600
          ? `${Math.round(seconds / 60)} minutes`
          : seconds < 86400
            ? `${Math.round(seconds / 3600)} hours`
            : seconds < 31536000
              ? `${Math.round(seconds / 86400)} days`
              : `${Math.round(seconds / 31536000)} years`;

  return {
    strengthScore: score,
    strengthLabel: labels[score],
    crackTimeDisplay,
    feedbackWarning: result.feedback.warning || undefined,
    feedbackSuggestions: result.feedback.suggestions ?? [],
    length: password.length,
  };
}

export function matchPwnedSuffixes(rangeLines: string[], sha1Suffix: string): number {
  const target = sha1Suffix.trim().toUpperCase();
  for (const line of rangeLines) {
    const [suffix, countStr] = line.split(':');
    const count = Number.parseInt(countStr ?? '0', 10);
    // Explicitly ignore Add-Padding: true 0-count dummy entries
    if (count > 0 && suffix?.trim().toUpperCase() === target) {
      return count;
    }
  }
  return 0;
}

export async function evaluatePasswordForKAnonymity(
  password: string
): Promise<LocalPasswordEvaluation> {
  const fullHash = await sha1HexUpper(password);
  const strength = evaluatePasswordStrengthLocally(password);
  return {
    sha1Prefix: fullHash.slice(0, 5),
    sha1Suffix: fullHash.slice(5),
    ...strength,
  };
}
