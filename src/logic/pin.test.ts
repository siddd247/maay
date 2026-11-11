import { describe, it, expect } from 'vitest';
import { isValidPin } from './pin';

describe('isValidPin', () => {
  it('accepts 4-digit pin', () => {
    expect(isValidPin('1234')).toBe(true);
  });

  it('accepts 6-digit pin', () => {
    expect(isValidPin('123456')).toBe(true);
  });

  it('accepts 5-digit pin', () => {
    expect(isValidPin('12345')).toBe(true);
  });

  it('rejects 3-digit pin', () => {
    expect(isValidPin('123')).toBe(false);
  });

  it('rejects 7-digit pin', () => {
    expect(isValidPin('1234567')).toBe(false);
  });

  it('rejects non-numeric', () => {
    expect(isValidPin('abcd')).toBe(false);
  });

  it('rejects empty', () => {
    expect(isValidPin('')).toBe(false);
  });
});

