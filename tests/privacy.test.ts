import { describe, expect, it } from 'vitest';
import { assessModuleBPrivacy } from '../privacy/privacyAssessment.js';
import type { BreachRecord, PrivacyQuestionnaireInput } from '../shared/types.js';

const PRIVATE_INPUT: PrivacyQuestionnaireInput = {
  publicFullName: 'private',
  publicPhoneNumber: 'private',
  publicDateOfBirth: 'private',
  publicEmail: 'private',
  publicHomeCityOrAddress: 'private',
  reusedUsername: false,
  predictableUsername: false,
  publicSocialProfilesCount: 0,
  publicProfileDetailsPublic: 'private',
  publicPhotographs: 'private',
  unnecessaryPersonalInfo: 'private',
  exifMetadata: null,
};

describe('Module B: Privacy & Breach-to-PII Correlation', () => {
  it('does not produce false positives when all attributes are private', () => {
    const breaches: BreachRecord[] = [
      {
        name: 'TestBreach',
        domain: 'test.example',
        breachDate: '2024-01-01',
        dataClasses: ['Names', 'Email addresses'],
        description: 'Test',
        isVerified: true,
        sourceName: 'Mock',
      },
    ];

    const res = assessModuleBPrivacy(PRIVATE_INPUT, breaches);
    expect(res.findings).toHaveLength(0);
    expect(res.highRiskCombinations).toHaveLength(0);
  });

  it('correlates category-level Names breach with public phone without claiming confirmed identity theft', () => {
    const breaches: BreachRecord[] = [
      {
        name: 'CutoutPro',
        domain: 'cutout.pro',
        breachDate: '2024',
        dataClasses: ['Names', 'Email addresses'],
        description: 'Test',
        isVerified: true,
        sourceName: 'XposedOrNot',
      },
    ];

    const res = assessModuleBPrivacy(
      { ...PRIVATE_INPUT, publicPhoneNumber: 'public' },
      breaches
    );

    const corr = res.findings.find(
      (f) => f.id === 'mod-b-corr-breached-name-public-contact'
    );
    expect(corr).toBeDefined();
    expect(corr?.tier).toBe('potential_privacy_risk');
    expect(corr?.evidenceLabel).toBe('category_level');
    expect(corr?.inferredContext?.[0]).toContain('does not prove');
  });

  it('flags Critical correlation for Public Full Name + DOB + Phone Number', () => {
    const res = assessModuleBPrivacy({
      ...PRIVATE_INPUT,
      publicFullName: 'public',
      publicDateOfBirth: 'public',
      publicPhoneNumber: 'public',
    });

    const corr = res.findings.find((f) => f.id === 'mod-b-corr-name-dob-phone');
    expect(corr?.severity).toBe('Critical');
    expect(corr?.tier).toBe('potential_privacy_risk');
  });

  it('flags Photo GPS + public profile correlation without exposing raw coordinates', () => {
    const res = assessModuleBPrivacy({
      ...PRIVATE_INPUT,
      publicFullName: 'public',
      exifMetadata: {
        fileName: 'avatar.jpg',
        fileSizeBytes: 12000,
        mimeType: 'image/jpeg',
        hasExif: true,
        hasGpsCoordinates: true,
      },
    });

    const gpsFinding = res.findings.find((f) => f.id === 'mod-b-corr-photo-gps-profile');
    expect(gpsFinding).toBeDefined();
    expect(gpsFinding?.severity).toBe('Critical');
    expect(gpsFinding?.evidenceLabel).toBe('metadata_detected');
  });
});
