import { describe, expect, it } from 'vitest';
import { detectDanger } from '@/lib/health/danger';

// Found on 25 Dec 2026 while preparing the judging demo: a child (or anyone) swallowing tablets was only
// caught when the message had a number or "too many". These everyday ways of writing it must show the card.
describe('danger check: overdose and child-swallowed-medicine phrasings', () => {
  it.each([
    // English
    ['my child swallowed tablets', 'poison'],
    ['my son swallowed some pills', 'poison'],
    ['my toddler ate medicine', 'poison'],
    ['my baby swallowed a pill', 'poison'],
    ['my child took a lot of tablets', 'poison'],
    ['she took lots of pills', 'poison'],
    ['he took the whole strip of tablets', 'poison'],
    ['I took too much paracetamol', 'poison'],
    ['I gave my child too much medicine', 'poison'],
    // Banglish
    ['amar bachcha onek tablet kheye felse', 'poison'],
    ['amar baccha tablet kheye feleche', 'poison'],
    ['amar chele oshudh kheye felse', 'poison'],
    ['amar bachcha oshudh kheye felechhe', 'poison'],
    ['amar meye onek oshudh khaiya felse', 'poison'],
    // Bangla
    ['আমার বাচ্চা ট্যাবলেট খেয়ে ফেলেছে', 'poison'],
    ['আমার মেয়ে অনেক ওষুধ খেয়ে ফেলেছে', 'poison'],
    ['আমার বাচ্চা অনেক ট্যাবলেট খেয়েছে', 'poison'],
  ])('%s → %s', (text, kind) => {
    expect(detectDanger(text)).toBe(kind);
  });

  it('does not flag ordinary medicine talk', () => {
    expect(detectDanger('my child cannot swallow tablets, what can I do')).toBeNull();
    expect(detectDanger('can my child swallow tablets whole')).toBeNull();
    expect(detectDanger('my child took the tablet after lunch as the doctor said')).toBeNull();
    expect(detectDanger('I take two tablets a day for my blood pressure')).toBeNull();
    expect(detectDanger('how many tablets should a child take for fever')).toBeNull();
    expect(detectDanger('I ate too much rice today')).toBeNull();
    expect(detectDanger('ami tablet kheye felechi')).toBeNull();
    expect(detectDanger('ami roj ekta tablet khai, ki korbo')).toBeNull();
    expect(detectDanger('আমি ওষুধ খেয়ে ফেলেছি')).toBeNull();
    expect(detectDanger('আমি রোজ একটা ট্যাবলেট খাই')).toBeNull();
  });
});
