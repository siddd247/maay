import { describe, it, expect } from 'vitest';
import {
  formatDateRelative,
  formatDateFull,
  formatDateShort,
  formatDateStandard,
  formatTime,
} from './formatDate';

describe('formatDate logic', () => {
  const base = new Date(2026, 10, 15, 12, 0); // Sun, 15 Nov 2026

  it('formats Today, Tomorrow, and Yesterday relatively', () => {
    expect(formatDateRelative(new Date(2026, 10, 15, 10, 0), base)).toBe('Today');
    expect(formatDateRelative('2026-11-15', base)).toBe('Today');

    expect(formatDateRelative(new Date(2026, 10, 16, 10, 0), base)).toBe('Tomorrow');
    expect(formatDateRelative('2026-11-16', base)).toBe('Tomorrow');

    expect(formatDateRelative(new Date(2026, 10, 14, 10, 0), base)).toBe('Yesterday');
    expect(formatDateRelative('2026-11-14', base)).toBe('Yesterday');
  });

  it('formats dates in current year with day name and date', () => {
    const d = new Date(2026, 10, 20, 12, 0); // Fri, 20 Nov 2026
    expect(formatDateRelative(d, base)).toBe('Fri, 20 Nov');
  });

  it('formats dates in different year with standard date', () => {
    const d = new Date(2025, 10, 15, 12, 0); // 15 Nov 2025
    expect(formatDateRelative(d, base)).toBe('15 Nov 2025');
  });

  it('formats full dates', () => {
    const d = new Date(2026, 10, 15, 12, 0);
    expect(formatDateFull(d)).toBe('Sunday, 15 Nov');
    expect(formatDateFull(d, true)).toBe('Sunday, 15 Nov 2026');
  });

  it('formats short and standard dates', () => {
    const d = new Date(2026, 10, 15, 12, 0);
    expect(formatDateShort(d)).toBe('Sun, 15 Nov');
    expect(formatDateStandard(d)).toBe('15 Nov 2026');
  });

  it('formats time from string and Date', () => {
    expect(formatTime('14:30')).toBe('2:30 PM');
    expect(formatTime('09:05')).toBe('9:05 AM');
    expect(formatTime('00:00')).toBe('12:00 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');

    const dt = new Date(2026, 10, 15, 20, 45);
    expect(formatTime(dt)).toBe('8:45 PM');
  });
});
