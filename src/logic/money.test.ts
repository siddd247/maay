import { describe, it, expect } from 'vitest';
import { formatPaise, parseToPaise, formatPaiseCompact } from './money';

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

describe('formatPaiseCompact', () => {
  it('formats small amounts with standard Indian grouping', () => {
    expect(formatPaiseCompact(123400)).toBe('₹1,234');
    expect(formatPaiseCompact(9999900)).toBe('₹99,999');
    expect(formatPaiseCompact(0)).toBe('₹0');
  });

  it('formats lakhs compact', () => {
    expect(formatPaiseCompact(10000000)).toBe('₹1L');
    expect(formatPaiseCompact(24500000)).toBe('₹2.45L');
    expect(formatPaiseCompact(12500000)).toBe('₹1.25L');
  });

  it('formats crores compact', () => {
    expect(formatPaiseCompact(1000000000)).toBe('₹1Cr');
    expect(formatPaiseCompact(1500000000)).toBe('₹1.5Cr');
    expect(formatPaiseCompact(1234000000)).toBe('₹1.23Cr');
  });

  it('handles negative values', () => {
    expect(formatPaiseCompact(-24500000)).toBe('-₹2.45L');
    expect(formatPaiseCompact(-1500000000)).toBe('-₹1.5Cr');
    expect(formatPaiseCompact(-50000)).toBe('-₹500');
  });
});


