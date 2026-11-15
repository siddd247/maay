import { describe, it, expect } from 'vitest';
import { formatPaise, parseToPaise } from './money';

describe('formatPaise', () => {
  it('formats zero', () => {
    expect(formatPaise(0).formatted).toBe('₹0.00');
  });

  it('formats small amounts', () => {
    expect(formatPaise(1234).formatted).toBe('₹12.34');
  });

  it('applies Indian grouping', () => {
    expect(formatPaise(12345678).formatted).toBe('₹1,23,456.78');
  });

  it('handles lakhs', () => {
    expect(formatPaise(10000000).formatted).toBe('₹1,00,000.00');
  });

  it('handles crores', () => {
    expect(formatPaise(1000000000).formatted).toBe('₹1,00,00,000.00');
  });

  it('handles negative', () => {
    expect(formatPaise(-5000).formatted).toBe('-₹50.00');
  });

  it('returns whole and decimal parts', () => {
    const r = formatPaise(12345678);
    expect(r.whole).toBe('₹1,23,456');
    expect(r.decimal).toBe('.78');
  });

  it('pads single-digit paise', () => {
    expect(formatPaise(105).formatted).toBe('₹1.05');
  });
});

describe('parseToPaise', () => {
  it('parses whole rupees', () => {
    expect(parseToPaise('123')).toBe(12300);
  });

  it('parses with decimals', () => {
    expect(parseToPaise('123.45')).toBe(12345);
  });

  it('parses with single decimal', () => {
    expect(parseToPaise('123.4')).toBe(12340);
  });

  it('strips commas', () => {
    expect(parseToPaise('1,23,456.78')).toBe(12345678);
  });

  it('strips rupee sign', () => {
    expect(parseToPaise('₹500')).toBe(50000);
  });

  it('handles negative inputs', () => {
    expect(parseToPaise('-50.00')).toBe(-5000);
    expect(parseToPaise('-₹1,234.50')).toBe(-123450);
  });

  it('rejects invalid inputs', () => {
    expect(parseToPaise('')).toBeNull();
    expect(parseToPaise('abc')).toBeNull();
    expect(parseToPaise('12.345')).toBeNull();
  });

  it('returns null for invalid input', () => {
    expect(parseToPaise('abc')).toBeNull();
    expect(parseToPaise('')).toBeNull();
    expect(parseToPaise('12.345')).toBeNull();
  });
});

