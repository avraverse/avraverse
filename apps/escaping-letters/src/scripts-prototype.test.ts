import { describe, expect, it } from 'vitest';
import { JA_WORDS, KO_WORDS, scriptAudioPlan, validateScriptWords } from './scripts-prototype';

describe('ko/ja script prototype', () => {
  it('units join to words, one block/kana per tile', () => {
    expect(validateScriptWords([...KO_WORDS, ...JA_WORDS])).toEqual([]);
  });
  it('audio plan counts unit+word clips x2 voices', () => {
    expect(scriptAudioPlan(KO_WORDS).clips).toBeGreaterThan(0);
    expect(scriptAudioPlan(JA_WORDS).words).toBe(6);
  });
});
