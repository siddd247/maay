/**
 * Pure calculation logic for Sleep tracking.
 * Targets: 7.5 to 9h daily total; at least 6h at night.
 * All duration values computed in minutes or hours.
 */

import type { SleepSession } from '../db';

export interface SleepMetrics {
  durationMinutes: number;
  durationHours: number;
  /** cycles = duration / 90min */
  cycles: number;
  /** isNap flag */
  isNap: boolean;
  quality: number | null;
}

export interface DailySleepSummary {
  logicalDay: string;
  totalDurationMinutes: number;
  totalDurationHours: number;
  nightDurationHours: number;
  napDurationHours: number;
  totalCycles: number;
  /** Sleep debt vs target 7.5h (450 minutes). Positive = deficit, Negative = surplus */
  sleepDebtMinutes: number;
  sleepDebtHours: number;
  /** Oversleep flag if total > 9h (540 minutes) */
  oversleep: boolean;
  /** Night core met flag (at least 6h / 360m at night) */
  nightCoreMet: boolean;
  /** Target met (between 7.5h and 9h) */
  targetMet: boolean;
  sessions: SleepSession[];
}

/**
 * Calculates duration between ISO bedtime and wakeTime.
 * Returns minutes (0 if still sleeping or invalid).
 */
export function computeSessionDurationMinutes(bedtime: string, wakeTime: string | null): number {
  if (!wakeTime) return 0;
  const start = new Date(bedtime).getTime();
  const end = new Date(wakeTime).getTime();
  if (isNaN(start) || isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / (1000 * 60));
}

/**
 * Metrics for a single session.
 */
export function computeSessionMetrics(session: SleepSession): SleepMetrics {
  const durationMinutes = computeSessionDurationMinutes(session.bedtime, session.wakeTime);
  const durationHours = Math.round((durationMinutes / 60) * 10) / 10;
  const cycles = Math.round((durationMinutes / 90) * 10) / 10;

  return {
    durationMinutes,
    durationHours,
    cycles,
    isNap: session.isNap,
    quality: session.quality,
  };
}

/**
 * Aggregates all sleep sessions belonging to a specific logical day.
 */
export function computeDailySleepSummary(
  logicalDay: string,
  sessions: SleepSession[],
): DailySleepSummary {
  const daySessions = sessions.filter(s => s.logicalDay === logicalDay && !s.deletedAt);

  let totalMinutes = 0;
  let nightMinutes = 0;
  let napMinutes = 0;

  for (const s of daySessions) {
    const mins = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
    totalMinutes += mins;
    if (s.isNap) {
      napMinutes += mins;
    } else {
      nightMinutes += mins;
    }
  }

  const totalDurationHours = Math.round((totalMinutes / 60) * 10) / 10;
  const nightDurationHours = Math.round((nightMinutes / 60) * 10) / 10;
  const napDurationHours = Math.round((napMinutes / 60) * 10) / 10;
  const totalCycles = Math.round((totalMinutes / 90) * 10) / 10;

  const targetMinutes = 450; // 7.5 hours
  const sleepDebtMinutes = targetMinutes - totalMinutes;
  const sleepDebtHours = Math.round((sleepDebtMinutes / 60) * 10) / 10;

  const oversleep = totalMinutes > 540; // > 9 hours
  const nightCoreMet = nightMinutes >= 360; // >= 6 hours
  const targetMet = totalMinutes >= 450 && totalMinutes <= 540;

  return {
    logicalDay,
    totalDurationMinutes: totalMinutes,
    totalDurationHours,
    nightDurationHours,
    napDurationHours,
    totalCycles,
    sleepDebtMinutes,
    sleepDebtHours,
    oversleep,
    nightCoreMet,
    targetMet,
    sessions: daySessions,
  };
}

/**
 * Computes a consistency score (0 to 100) based on the variance of night bedtimes across days.
 * Lower variance = higher consistency.
 */
export function computeSleepConsistencyScore(sessions: SleepSession[]): number {
  const nightSessions = sessions.filter(s => !s.isNap && !s.deletedAt && s.wakeTime);
  if (nightSessions.length < 2) return 100; // default for insufficient data

  // Extract bedtime in minutes past midnight (normalized so 22:00 = -120, 02:00 = 120)
  const times = nightSessions.map(s => {
    const d = new Date(s.bedtime);
    let mins = d.getHours() * 60 + d.getMinutes();
    // Normalize anything after 18:00 to negative offset from midnight
    if (mins >= 18 * 60) {
      mins -= 24 * 60;
    }
    return mins;
  });

  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const variance = times.reduce((acc, t) => acc + Math.pow(t - mean, 2), 0) / times.length;
  const stdDevMinutes = Math.sqrt(variance);

  // 0 min std dev = 100% score; 120 min (2h) std dev = 40%; std dev >= 180 min (3h) = 10%
  const score = Math.max(10, Math.round(100 - (stdDevMinutes / 120) * 60));
  return Math.min(100, score);
}

