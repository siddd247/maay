/**
 * Pure calculation logic for Sleep tracking.
 * Targets: 7.5 to 9h daily total; at least 6h at night.
 * All duration values computed in minutes or hours.
 * Uses logicalDay (4 AM boundary rule).
 */

import type { SleepSession } from '../db';
import { logicalDay } from './dates';

export interface SleepMetrics {
  durationMinutes: number;
  durationHours: number;
  /** cycles = duration / 90min */
  cycles: number;
  isNap: boolean;
  quality: number | null;
}

export interface DailySleepSummary {
  logicalDay: string;
  hasData: boolean;
  totalDurationMinutes: number;
  totalDurationHours: number;
  nightDurationHours: number;
  napDurationHours: number;
  totalCycles: number;
  /** Sleep debt vs target 7.5h (450 minutes). Positive "behind target" figure, null if no data, 0 if met/exceeded */
  sleepDebtMinutes: number | null;
  sleepDebtHours: number | null;
  oversleep: boolean;
  nightCoreMet: boolean | null; // true if >= 6h at night, false if < 6h, null if no night data
  targetMet: boolean; // between 7.5h and 9h
  sessions: SleepSession[];
}

/**
 * Calculates duration in minutes between ISO bedtime and wakeTime.
 * Returns 0 if wakeTime is null (active session) or invalid.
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
 * Finds an open / active session (started, no wake time).
 */
export function findActiveSession(sessions: SleepSession[]): SleepSession | null {
  for (const s of sessions) {
    if (!s.deletedAt && !s.wakeTime) {
      return s;
    }
  }
  return null;
}

/**
 * Aggregates all completed sleep sessions belonging to a specific logical day.
 * Active / open sessions (no wake time) are excluded until completed.
 */
export function computeDailySleepSummary(
  targetLogicalDay: string,
  sessions: SleepSession[],
): DailySleepSummary {
  // Only include completed, non-deleted sessions for this logical day
  const daySessions = sessions.filter(
    (s) => s.logicalDay === targetLogicalDay && !s.deletedAt && s.wakeTime,
  );

  if (daySessions.length === 0) {
    return {
      logicalDay: targetLogicalDay,
      hasData: false,
      totalDurationMinutes: 0,
      totalDurationHours: 0,
      nightDurationHours: 0,
      napDurationHours: 0,
      totalCycles: 0,
      sleepDebtMinutes: null,
      sleepDebtHours: null,
      oversleep: false,
      nightCoreMet: null,
      targetMet: false,
      sessions: [],
    };
  }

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

  const targetMinutes = 450; // 7.5 hours target
  // Sleep debt is a positive "behind target" figure, never negative (0 if target met or surplus)
  const rawDeficit = targetMinutes - totalMinutes;
  const sleepDebtMinutes = Math.max(0, rawDeficit);
  const sleepDebtHours = Math.max(0, Math.round((rawDeficit / 60) * 10) / 10);

  const oversleep = totalMinutes > 540; // > 9 hours
  const nightCoreMet = nightMinutes >= 360; // >= 6 hours
  const targetMet = totalMinutes >= 450 && totalMinutes <= 540;

  return {
    logicalDay: targetLogicalDay,
    hasData: true,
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
 * Computes period cumulative sleep debt vs 7.5h/day target.
 * Debt is ONLY computed when at least one completed log exists in the period.
 * Positive "behind target" figure, shown as "+1.5h behind", never negative.
 */
export function computePeriodSleepDebt(
  sessions: SleepSession[],
  logicalDaysInPeriod: string[],
): { debtHours: number | null; display: string } {
  const completed = sessions.filter((s) => !s.deletedAt && s.wakeTime);
  if (completed.length === 0) {
    return { debtHours: null, display: '-' };
  }

  // Group by logical day
  const dayMinutes = new Map<string, number>();
  for (const s of completed) {
    if (logicalDaysInPeriod.includes(s.logicalDay)) {
      const mins = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
      dayMinutes.set(s.logicalDay, (dayMinutes.get(s.logicalDay) ?? 0) + mins);
    }
  }

  if (dayMinutes.size === 0) {
    return { debtHours: null, display: '-' };
  }

  let totalDeficitMinutes = 0;
  for (const mins of dayMinutes.values()) {
    const deficit = Math.max(0, 450 - mins); // 7.5h target = 450m
    totalDeficitMinutes += deficit;
  }

  const debtHours = Math.round((totalDeficitMinutes / 60) * 10) / 10;
  if (debtHours <= 0) {
    return { debtHours: 0, display: 'On track' };
  }

  return { debtHours, display: `+${debtHours}h behind` };
}

/**
 * Computes sleep consistency score (0 to 100).
 * Needs at least 3 completed night sessions, otherwise returns null ("-").
 */
export function computeSleepConsistencyScore(sessions: SleepSession[]): number | null {
  const nightSessions = sessions.filter((s) => !s.isNap && !s.deletedAt && s.wakeTime);
  if (nightSessions.length < 3) return null; // Needs at least 3 completed nights

  // Extract bedtime in minutes past midnight (normalized so 22:00 = -120, 02:00 = 120)
  const times = nightSessions.map((s) => {
    const d = new Date(s.bedtime);
    let mins = d.getHours() * 60 + d.getMinutes();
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

export interface SleepValidationResult {
  valid: boolean;
  error?: string;
  durationMinutes?: number;
}

/**
 * Validates manual sleep entry:
 * - wake must be after bedtime (handling crossing midnight)
 * - maximum 16 hours (960 minutes)
 * - no overlapping sessions
 */
export function validateSleepSession(
  bedtimeIso: string,
  wakeTimeIso: string,
  existingSessions: SleepSession[],
  currentSessionId?: string,
): SleepValidationResult {
  const start = new Date(bedtimeIso).getTime();
  const end = new Date(wakeTimeIso).getTime();

  if (isNaN(start) || isNaN(end)) {
    return { valid: false, error: 'Invalid bedtime or wake time' };
  }

  if (end <= start) {
    return { valid: false, error: 'Wake time must be after bedtime' };
  }

  const durationMinutes = Math.round((end - start) / (1000 * 60));

  if (durationMinutes > 960) {
    return { valid: false, error: 'Sleep duration cannot exceed 16 hours' };
  }

  // Check overlaps
  for (const s of existingSessions) {
    if (s.deletedAt || !s.wakeTime || (currentSessionId && s.id === currentSessionId)) {
      continue;
    }
    const sStart = new Date(s.bedtime).getTime();
    const sEnd = new Date(s.wakeTime).getTime();

    // Intervals overlap when: start < sEnd && end > sStart
    if (start < sEnd && end > sStart) {
      return { valid: false, error: 'Session overlaps with an existing sleep record' };
    }
  }

  return { valid: true, durationMinutes };
}

/**
 * Constructs ISO bedtime and wake time datetimes handling midnight crossing.
 */
export function buildSessionTimestamps(
  bedDateStr: string,
  bedTimeStr: string,
  wakeDateStr: string | null,
  wakeTimeStr: string,
): { bedtimeIso: string; wakeTimeIso: string } {
  const bedDateTime = new Date(`${bedDateStr}T${bedTimeStr}:00`);

  let wakeDateTime: Date;
  if (wakeDateStr) {
    wakeDateTime = new Date(`${wakeDateStr}T${wakeTimeStr}:00`);
  } else {
    wakeDateTime = new Date(`${bedDateStr}T${wakeTimeStr}:00`);
    if (wakeTimeStr <= bedTimeStr) {
      wakeDateTime.setDate(wakeDateTime.getDate() + 1);
    }
  }

  return {
    bedtimeIso: bedDateTime.toISOString(),
    wakeTimeIso: wakeDateTime.toISOString(),
  };
}

export interface SuggestedBedtimes {
  usualWakeTime: string | null;
  fiveCycles: string | null;
  sixCycles: string | null;
}

/**
 * Calculates suggested bedtimes for 5 cycles (7.5h) and 6 cycles (9.0h) based on usual wake time.
 * Returns null if no completed night sessions exist.
 */
export function computeSuggestedBedtimes(sessions: SleepSession[]): SuggestedBedtimes {
  const nightSessions = sessions.filter((s) => !s.isNap && !s.deletedAt && s.wakeTime);
  if (nightSessions.length === 0) {
    return { usualWakeTime: null, fiveCycles: null, sixCycles: null };
  }

  const wakeMinutesList = nightSessions.slice(-14).map((s) => {
    const d = new Date(s.wakeTime!);
    return d.getHours() * 60 + d.getMinutes();
  });

  const avgWakeMins = Math.round(
    wakeMinutesList.reduce((a, b) => a + b, 0) / wakeMinutesList.length,
  );

  const formatMins = (totalMins: number): string => {
    const normalized = ((totalMins % (24 * 60)) + 24 * 60) % (24 * 60);
    const hh = Math.floor(normalized / 60);
    const mm = normalized % 60;
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 || 12;
    return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
  };

  return {
    usualWakeTime: formatMins(avgWakeMins),
    fiveCycles: formatMins(avgWakeMins - 450), // 5 * 90m = 450m
    sixCycles: formatMins(avgWakeMins - 540), // 6 * 90m = 540m
  };
}

export interface SleepAverages {
  avgTotalHours: number | null;
  avgNightHours: number | null;
  avgNapHours: number | null;
  avgQuality: number | null;
  bestNight: { date: string; durationHours: number; quality: number | null } | null;
  worstNight: { date: string; durationHours: number; quality: number | null } | null;
}

/**
 * Computes 7-day averages and month best/worst nights.
 */
export function computeSleepAverages(
  sessions: SleepSession[],
  todayStr: string,
): SleepAverages {
  const completed = sessions.filter((s) => !s.deletedAt && s.wakeTime);
  if (completed.length === 0) {
    return {
      avgTotalHours: null,
      avgNightHours: null,
      avgNapHours: null,
      avgQuality: null,
      bestNight: null,
      worstNight: null,
    };
  }

  // Past 7 days calculation
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const sevenDaysAgo = new Date(ty, tm - 1, td - 7, 12);
  const sevenDaysAgoStr = logicalDay(sevenDaysAgo);

  const past7DaysSessions = completed.filter(
    (s) => s.logicalDay >= sevenDaysAgoStr && s.logicalDay <= todayStr,
  );

  let avgTotalHours: number | null = null;
  let avgNightHours: number | null = null;
  let avgNapHours: number | null = null;
  let avgQuality: number | null = null;

  if (past7DaysSessions.length > 0) {
    // Group by day to compute daily totals
    const dayMap = new Map<string, { total: number; night: number; nap: number }>();
    const qualities: number[] = [];

    for (const s of past7DaysSessions) {
      const mins = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
      const cur = dayMap.get(s.logicalDay) ?? { total: 0, night: 0, nap: 0 };
      cur.total += mins;
      if (s.isNap) cur.nap += mins;
      else cur.night += mins;
      dayMap.set(s.logicalDay, cur);

      if (s.quality) qualities.push(s.quality);
    }

    const dayCount = dayMap.size;
    let sumTotal = 0;
    let sumNight = 0;
    let sumNap = 0;
    for (const d of dayMap.values()) {
      sumTotal += d.total;
      sumNight += d.night;
      sumNap += d.nap;
    }

    avgTotalHours = Math.round((sumTotal / dayCount / 60) * 10) / 10;
    avgNightHours = Math.round((sumNight / dayCount / 60) * 10) / 10;
    avgNapHours = Math.round((sumNap / dayCount / 60) * 10) / 10;
    if (qualities.length > 0) {
      avgQuality = Math.round((qualities.reduce((a, b) => a + b, 0) / qualities.length) * 10) / 10;
    }
  }

  // Month best and worst night
  const currentMonthStr = todayStr.slice(0, 7);
  const monthNights = completed.filter((s) => !s.isNap && s.logicalDay.startsWith(currentMonthStr));

  let bestNight: { date: string; durationHours: number; quality: number | null } | null = null;
  let worstNight: { date: string; durationHours: number; quality: number | null } | null = null;

  if (monthNights.length > 0) {
    let maxDur = -1;
    let minDur = 99999;

    for (const s of monthNights) {
      const dur = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
      const hours = Math.round((dur / 60) * 10) / 10;
      if (dur > maxDur) {
        maxDur = dur;
        bestNight = { date: s.logicalDay, durationHours: hours, quality: s.quality };
      }
      if (dur < minDur) {
        minDur = dur;
        worstNight = { date: s.logicalDay, durationHours: hours, quality: s.quality };
      }
    }
  }

  return {
    avgTotalHours,
    avgNightHours,
    avgNapHours,
    avgQuality,
    bestNight,
    worstNight,
  };
}

/**
 * Formats ISO datetime string to 12-hour format e.g. "11:30 PM".
 */
export function formatTimeOfDay(isoString: string): string {
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  const hh = d.getHours();
  const mm = d.getMinutes();
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
}

/**
 * Formats duration in minutes to e.g. "7h 30m" or "45m".
 */
export function formatDurationHuman(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
