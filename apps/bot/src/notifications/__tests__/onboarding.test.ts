import { describe, it, expect } from 'vitest';
import * as onboarding from '../onboarding';

/**
 * Onboarding module export verification.
 * First-briq and nudge flows are tested in give.test.ts since they're triggered
 * from the give handler.
 */
describe('onboarding module', () => {
  it('exports handleInstall function', () => {
    expect(typeof onboarding.handleInstall).toBe('function');
  });
});
