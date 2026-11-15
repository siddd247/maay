import { describe, it, expect } from 'vitest';
import {
  computeSessionDurationMinutes,
  computeSessionMetrics,
  computeDailySleepSummary,
  computePeriodSleepDebt,
  computeSleepConsistencyScore,
  validateSleepSession,
  buildSessionTimestamps,
  findActiveSession,
  computeSuggestedBedtimes,
  formatDurationHuman,
} from './sleep';
import type { SleepSession } from '../db';

describe('sleep logic & bug fixes', () => {
  const baseSession: SleepSession = {
    id: 's-1',
    bedtime: '2026-11-15T23:30:00Z',
    wakeTime: '2026-11-16T07:00:00Z', // 7.5 hours = 450m = 5 cycles
    quality: 4,
    isNap: false,
    logicalDay: '2026-11-15',
    createdAt: '2026-11-15T23:30:00Z',
    updatedAt: '2026-11-16T07:00:00Z',
    deletedAt: null,
  };

  describe('Bug 1: Open / active sessions', () => {
    it('computes session duration in minutes correctly and handles null wakeTime', () => {
      expect(computeSessionDurationMinutes('2026-11-15T23:30:00Z', '2026-11-16T07:00:00Z')).toBe(450);
      expect(computeSessionDurationMinutes('2026-11-15T23:30:00Z', null)).toBe(0);
    });

    it('finds active session with wakeTime === null', () => {
      const active: SleepSession = {
        ...baseSession,
        id: 's-active',
        wakeTime: null,
      };
      expect(findActiveSession([baseSession, active])).toBe(active);
    });

    it('never treats open session as finished 0h entry; excludes it from totals until woken', () => {
      const openSession: SleepSession = {
        ...baseSession,
        id: 's-open',
        wakeTime: null,
      };

      const summary = computeDailySleepSummary('2026-11-15', [openSession]);
      expect(summary.hasData).toBe(false);
      expect(summary.totalDurationMinutes).toBe(0);
      expect(summary.totalDurationHours).toBe(0);
      expect(summary.sleepDebtHours).toBeNull();
      expect(summary.nightCoreMet).toBeNull();
      expect(summary.sessions).toHaveLength(0);
    });
  });

  describe('Bug 2: Empty states & positive sleep debt', () => {
    it('returns empty state with no completed logs (no -7.5h debt, no Below 6h)', () => {
      const summary = computeDailySleepSummary('2026-11-15', []);
      expect(summary.hasData).toBe(false);
      expect(summary.totalDurationHours).toBe(0);
      expect(summary.sleepDebtHours).toBeNull();
      expect(summary.nightCoreMet).toBeNull();

      const periodDebt = computePeriodSleepDebt([], ['2026-11-15']);
      expect(periodDebt.debtHours).toBeNull();
      expect(periodDebt.display).toBe('-');
    });

    it('calculates sleep debt as a positive behind target figure, never negative', () => {
      // 6h night sleep = 360m (target 450m -> 90m deficit = 1.5h)
      const shortNight: SleepSession = {
        ...baseSession,
        wakeTime: '2026-11-16T05:30:00Z',
      };
      const summaryShort = computeDailySleepSummary('2026-11-15', [shortNight]);
      expect(summaryShort.sleepDebtHours).toBe(1.5);

      const periodDebtShort = computePeriodSleepDebt([shortNight], ['2026-11-15']);
      expect(periodDebtShort.debtHours).toBe(1.5);
      expect(periodDebtShort.display).toBe('+1.5h behind');

      // 8.5h sleep (510m -> surplus, debt is 0, never negative)
      const longNight: SleepSession = {
        ...baseSession,
        wakeTime: '2026-11-16T08:00:00Z',
      };
      const summaryLong = computeDailySleepSummary('2026-11-15', [longNight]);
      expect(summaryLong.sleepDebtHours).toBe(0);

      const periodDebtLong = computePeriodSleepDebt([longNight], ['2026-11-15']);
      expect(periodDebtLong.debtHours).toBe(0);
      expect(periodDebtLong.display).toBe('On track');
    });
  });

  describe('Bug 3: Consistency score requires at least 3 completed nights', () => {
    it('returns null ("-") with fewer than 3 completed nights', () => {
      expect(computeSleepConsistencyScore([])).toBeNull();
      expect(computeSleepConsistencyScore([baseSession])).toBeNull();
      const twoSessions = [
        baseSession,
        { ...baseSession, id: 's-2', logicalDay: '2026-11-16' },
      ];
      expect(computeSleepConsistencyScore(twoSessions)).toBeNull();
    });

    it('computes consistency score when at least 3 completed nights exist', () => {
      const threeConsistentNights: SleepSession[] = [
        { ...baseSession, id: '1', bedtime: '2026-11-14T23:30:00Z', wakeTime: '2026-11-15T07:00:00Z' },
        { ...baseSession, id: '2', bedtime: '2026-11-15T23:30:00Z', wakeTime: '2026-11-16T07:00:00Z' },
        { ...baseSession, id: '3', bedtime: '2026-11-16T23:30:00Z', wakeTime: '2026-11-17T07:00:00Z' },
      ];
      const score = computeSleepConsistencyScore(threeConsistentNights);
      expect(score).not.toBeNull();
      expect(score).toBe(100);

      // Irregular bedtimes give lower consistency
      const irregularNights: SleepSession[] = [
        { ...baseSession, id: '1', bedtime: '2026-11-14T21:00:00Z', wakeTime: '2026-11-15T06:00:00Z' },
        { ...baseSession, id: '2', bedtime: '2026-11-15T03:00:00Z', wakeTime: '2026-11-16T10:00:00Z' },
        { ...baseSession, id: '3', bedtime: '2026-11-16T23:00:00Z', wakeTime: '2026-11-17T07:00:00Z' },
      ];
      const irregularScore = computeSleepConsistencyScore(irregularNights);
      expect(irregularScore).not.toBeNull();
      expect(irregularScore).toBeLessThan(80);
    });
  });

  describe('Bug 4: Manual entry validation & midnight crossing', () => {
    it('validates wake time must be after bedtime', () => {
      const res = validateSleepSession(
        '2026-11-15T23:00:00Z',
        '2026-11-15T22:00:00Z',
        [],
      );
      expect(res.valid).toBe(false);
      expect(res.error).toBe('Wake time must be after bedtime');
    });

    it('rejects sessions exceeding 16 hours', () => {
      const res = validateSleepSession(
        '2026-11-15T20:00:00Z',
        '2026-11-16T13:00:00Z', // 17 hours
        [],
      );
      expect(res.valid).toBe(false);
      expect(res.error).toBe('Sleep duration cannot exceed 16 hours');
    });

    it('rejects overlapping sessions', () => {
      const existing: SleepSession[] = [
        {
          ...baseSession,
          bedtime: '2026-11-15T23:00:00Z',
          wakeTime: '2026-11-16T07:00:00Z',
        },
      ];

      // Overlaps from 06:00 to 09:00
      const res = validateSleepSession(
        '2026-11-16T06:00:00Z',
        '2026-11-16T09:00:00Z',
        existing,
      );
      expect(res.valid).toBe(false);
      expect(res.error).toBe('Session overlaps with an existing sleep record');
    });

    it('correctly handles midnight crossing with buildSessionTimestamps', () => {
      // 11:30 PM to 07:15 AM
      const timestamps = buildSessionTimestamps('2026-11-15', '23:30', null, '07:15');
      const start = new Date(timestamps.bedtimeIso);
      const end = new Date(timestamps.wakeTimeIso);
      const durationMins = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
      expect(durationMins).toBe(465); // 7 hours 45 min
    });
  });

  describe('Cycle maths and metrics', () => {
    it('computes 90-minute sleep cycles correctly', () => {
      const metrics = computeSessionMetrics(baseSession); // 450 minutes
      expect(metrics.durationMinutes).toBe(450);
      expect(metrics.durationHours).toBe(7.5);
      expect(metrics.cycles).toBe(5); // 450 / 90 = 5.0
    });

    it('formats human duration strings', () => {
      expect(formatDurationHuman(450)).toBe('7h 30m');
      expect(formatDurationHuman(45)).toBe('45m');
      expect(formatDurationHuman(480)).toBe('8h');
    });
  });

  describe('Suggested bedtimes for Tonight card', () => {
    it('returns null when no wake history exists', () => {
      const suggestions = computeSuggestedBedtimes([]);
      expect(suggestions.usualWakeTime).toBeNull();
      expect(suggestions.fiveCycles).toBeNull();
      expect(suggestions.sixCycles).toBeNull();
    });

    it('suggests bedtimes for 5 cycles (7.5h) and 6 cycles (9.0h) based on wake time', () => {
      // Wake time 07:00 AM
      const session: SleepSession = {
        ...baseSession,
        bedtime: '2026-11-15T23:00:00.000',
        wakeTime: '2026-11-16T07:00:00.000',
      };
      const suggestions = computeSuggestedBedtimes([session]);
      expect(suggestions.usualWakeTime).toBe('7:00 AM');
      expect(suggestions.fiveCycles).toBe('11:30 PM'); // 7.5h before
      expect(suggestions.sixCycles).toBe('10:00 PM'); // 9.0h before
    });
  });
});
