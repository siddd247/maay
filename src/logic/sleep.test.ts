import { describe, it, expect } from 'vitest';
import {
  computeSessionDurationMinutes,
  computeSessionMetrics,
  computeDailySleepSummary,
  computeSleepConsistencyScore,
} from './sleep';
import type { SleepSession } from '../db';

describe('computeSessionDurationMinutes', () => {
  it('returns 0 if wakeTime is null', () => {
    expect(computeSessionDurationMinutes('2024-03-15T23:00:00Z', null)).toBe(0);
  });

  it('calculates duration across midnight correctly', () => {
    const start = '2024-03-15T23:00:00Z';
    const end = '2024-03-16T07:00:00Z';
    // 8 hours = 480 minutes
    expect(computeSessionDurationMinutes(start, end)).toBe(480);
  });

  it('handles invalid dates gracefully', () => {
    expect(computeSessionDurationMinutes('invalid', 'invalid')).toBe(0);
  });
});

describe('computeSessionMetrics', () => {
  it('computes cycles and hours correctly', () => {
    const session: SleepSession = {
      id: '1',
      bedtime: '2024-03-15T23:00:00Z',
      wakeTime: '2024-03-16T06:30:00Z', // 7.5 hours = 450 minutes = 5 cycles
      quality: 4,
      isNap: false,
      logicalDay: '2024-03-15',
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    };

    const metrics = computeSessionMetrics(session);
    expect(metrics.durationMinutes).toBe(450);
    expect(metrics.durationHours).toBe(7.5);
    expect(metrics.cycles).toBe(5);
    expect(metrics.isNap).toBe(false);
  });
});

describe('computeDailySleepSummary', () => {
  it('aggregates night sleep and naps', () => {
    const sessions: SleepSession[] = [
      {
        id: 's1',
        bedtime: '2024-03-15T23:30:00Z',
        wakeTime: '2024-03-16T06:00:00Z', // 6.5 hours = 390m
        quality: 4,
        isNap: false,
        logicalDay: '2024-03-15',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 's2',
        bedtime: '2024-03-16T14:00:00Z',
        wakeTime: '2024-03-16T15:00:00Z', // 1 hour = 60m nap
        quality: 5,
        isNap: true,
        logicalDay: '2024-03-15',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const summary = computeDailySleepSummary('2024-03-15', sessions);
    expect(summary.totalDurationMinutes).toBe(450); // 7.5h
    expect(summary.totalDurationHours).toBe(7.5);
    expect(summary.nightDurationHours).toBe(6.5);
    expect(summary.napDurationHours).toBe(1.0);
    expect(summary.nightCoreMet).toBe(true); // >= 6h at night
    expect(summary.targetMet).toBe(true); // between 7.5h and 9h
    expect(summary.oversleep).toBe(false);
    expect(summary.sleepDebtMinutes).toBe(0);
  });

  it('detects oversleep and deficit properly', () => {
    const longSession: SleepSession = {
      id: 's1',
      bedtime: '2024-03-15T21:00:00Z',
      wakeTime: '2024-03-16T07:00:00Z', // 10h = 600m
      quality: 3,
      isNap: false,
      logicalDay: '2024-03-15',
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    };
    const summary = computeDailySleepSummary('2024-03-15', [longSession]);
    expect(summary.oversleep).toBe(true);
    expect(summary.sleepDebtHours).toBe(-2.5); // surplus
  });
});

describe('computeSleepConsistencyScore', () => {
  it('gives 100 for identical bedtimes', () => {
    const sessions: SleepSession[] = [
      { id: '1', bedtime: '2024-03-15T23:00:00Z', wakeTime: '2024-03-16T07:00:00Z', quality: 4, isNap: false, logicalDay: '2024-03-15', createdAt: '', updatedAt: '', deletedAt: null },
      { id: '2', bedtime: '2024-03-16T23:00:00Z', wakeTime: '2024-03-17T07:00:00Z', quality: 4, isNap: false, logicalDay: '2024-03-16', createdAt: '', updatedAt: '', deletedAt: null },
    ];
    expect(computeSleepConsistencyScore(sessions)).toBe(100);
  });

  it('penalizes fluctuating bedtimes', () => {
    const sessions: SleepSession[] = [
      { id: '1', bedtime: '2024-03-15T21:00:00Z', wakeTime: '2024-03-16T07:00:00Z', quality: 4, isNap: false, logicalDay: '2024-03-15', createdAt: '', updatedAt: '', deletedAt: null },
      { id: '2', bedtime: '2024-03-16T03:00:00Z', wakeTime: '2024-03-17T11:00:00Z', quality: 4, isNap: false, logicalDay: '2024-03-16', createdAt: '', updatedAt: '', deletedAt: null },
    ];
    const score = computeSleepConsistencyScore(sessions);
    expect(score).toBeLessThan(80);
  });
});

