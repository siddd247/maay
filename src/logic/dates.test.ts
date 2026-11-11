import { describe, it, expect } from 'vitest';
import { logicalDay, weekStart } from './dates';

describe('logicalDay', () => {
  it('returns today for daytime hours', () => {
    const d = new Date('2024-03-15T10:30:00');
    expect(logicalDay(d)).toBe('2024-03-15');
  });

  it('returns previous day for before 4 AM', () => {
    const d = new Date('2024-03-15T03:59:59');
    expect(logicalDay(d)).toBe('2024-03-14');
  });

  it('returns current day at exactly 4 AM', () => {
    const d = new Date('2024-03-15T04:00:00');
    expect(logicalDay(d)).toBe('2024-03-15');
  });

  it('handles midnight', () => {
    const d = new Date('2024-03-15T00:00:00');
    expect(logicalDay(d)).toBe('2024-03-14');
  });

  it('handles month boundary', () => {
    const d = new Date('2024-04-01T02:00:00');
    expect(logicalDay(d)).toBe('2024-03-31');
  });

  it('handles year boundary', () => {
    const d = new Date('2024-01-01T01:00:00');
    expect(logicalDay(d)).toBe('2023-12-31');
  });
});

describe('weekStart', () => {
  it('returns Monday for a Wednesday', () => {
    // 2024-03-13 is Wednesday
    const d = new Date('2024-03-13T12:00:00');
    expect(weekStart(d)).toBe('2024-03-11');
  });

  it('returns Monday for a Monday', () => {
    const d = new Date('2024-03-11T12:00:00');
    expect(weekStart(d)).toBe('2024-03-11');
  });

  it('returns Monday for a Sunday', () => {
    const d = new Date('2024-03-17T12:00:00');
    expect(weekStart(d)).toBe('2024-03-11');
  });
});

