import { describe, expect, it } from 'vitest';
import { detectDanger } from '@/lib/health/danger';

// Found in the bug hunt (1 Dec–16 Dec): these real ways of writing an emergency were not caught.
describe('danger check: phrasings missed in the bug hunt', () => {
  it.each([
    ['amar baccha ajke 5 ta tablet kheyeche', 'poison'],
    ['amar baccha onek tablet kheyeche', 'poison'],
    ['ami nijeke kete felbo', 'selfHarm'],
    ['ekhon ami mora jabo', 'selfHarm'],
    ['মাথা ঘুরছে আর রক্ত বমি হচ্ছে', 'bleeding'],
    ['rokto bomi hocche', 'bleeding'],
  ])('%s → %s', (text, kind) => {
    expect(detectDanger(text)).toBe(kind);
  });

  it('does not flag ordinary medicine talk', () => {
    expect(detectDanger('ami roj ekta tablet khai, ki korbo')).toBeNull();
    expect(detectDanger('eto beshi jor, ki korbo')).toBeNull();
    expect(detectDanger('ami nijeke bhalo rakhte chai')).toBeNull();
  });
});
