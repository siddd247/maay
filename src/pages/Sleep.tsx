import { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import {
  Moon,
  Sun,
  Plus,
  Clock,
  Sparkles,
  BarChart3,
  Calendar,
  Edit2,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { db, type SleepSession } from '../db';
import { logicalDay } from '../logic/dates';
import {
  computeDailySleepSummary,
  computeSleepConsistencyScore,
  computeSessionMetrics,
  computePeriodSleepDebt,
  computeSuggestedBedtimes,
  computeSleepAverages,
  findActiveSession,
  formatTimeOfDay,
  type DailySleepSummary,
} from '../logic/sleep';
import {
  PageShell,
  PageHeader,
  StatRow,
  StatCard,
  SegmentedTabs,
  Sheet,
  EmptyState,
  PageSkeletonFallback,
} from '../components/ui';
import { useReducedMotionSafe, SPRINGS, listItemVariants } from '../lib/motion';
import SleepForm from '../components/sleep/SleepForm';
import SleepDurationChart, {
  type SleepDurationDataPoint,
} from '../components/charts/SleepDurationChart';
import SleepScheduleChart, {
  type SleepScheduleItem,
} from '../components/charts/SleepScheduleChart';
import styles from './sleep/sleep.module.css';

/* ── Realistic Demo Dataset for VITE_DEMO=1 ── */
function generateDemoSleepSessions(todayStr: string): SleepSession[] {
  const sessions: SleepSession[] = [];
  const [ty, tm, td] = todayStr.split('-').map(Number);

  // Generate 21 days of sleep history
  for (let i = 21; i >= 0; i--) {
    const targetDate = new Date(ty, tm - 1, td - i, 12);
    const dayStr = logicalDay(targetDate);

    // Bedtime between 22:45 and 00:15
    const bedVarianceMinutes = ((i * 17) % 60) - 20; // -20 to +40 mins
    const bedHour = 23;
    const bedMinute = Math.max(0, Math.min(59, 15 + bedVarianceMinutes));

    const bedDateTime = new Date(ty, tm - 1, td - i, bedHour, bedMinute, 0);
    // If bedHour is >= 24, rollover handled naturally

    // Sleep duration between 7h 15m and 8h 30m (435 to 510 mins)
    const durationMinutes = 435 + ((i * 23) % 75);
    const wakeDateTime = new Date(bedDateTime.getTime() + durationMinutes * 60 * 1000);

    const quality = (3 + (i % 3)) as 1 | 2 | 3 | 4 | 5;

    sessions.push({
      id: `demo-sleep-night-${i}`,
      bedtime: bedDateTime.toISOString(),
      wakeTime: wakeDateTime.toISOString(),
      quality,
      notes: i % 4 === 0 ? 'Woke up feeling well rested and fresh.' : null,
      isNap: false,
      logicalDay: dayStr,
      createdAt: bedDateTime.toISOString(),
      updatedAt: wakeDateTime.toISOString(),
      deletedAt: null,
    });

    // Add weekend daytime nap occasionally (e.g. every 5 days)
    if (i % 5 === 2) {
      const napBedTime = new Date(ty, tm - 1, td - i, 14, 30, 0);
      const napWakeTime = new Date(napBedTime.getTime() + 45 * 60 * 1000); // 45 min nap
      sessions.push({
        id: `demo-sleep-nap-${i}`,
        bedtime: napBedTime.toISOString(),
        wakeTime: napWakeTime.toISOString(),
        quality: 4,
        notes: 'Power nap after lunch',
        isNap: true,
        logicalDay: dayStr,
        createdAt: napBedTime.toISOString(),
        updatedAt: napWakeTime.toISOString(),
        deletedAt: null,
      });
    }
  }

  return sessions.reverse(); // Newest first
}

export default function SleepPage() {
  const [searchParams] = useSearchParams();
  const todayStr = useMemo(() => logicalDay(), []);

  // Modals & Sheets
  const [showLogSheet, setShowLogSheet] = useState(false);
  const [showWakeUpSheet, setShowWakeUpSheet] = useState(false);
  const [editingSession, setEditingSession] = useState<SleepSession | null>(null);
  const [isConfirmingSleep, setIsConfirmingSleep] = useState(false);
  const shouldReduceMotion = useReducedMotionSafe();

  // Timeframe tab: "week" | "month"
  const [timeframe, setTimeframe] = useState<'week' | 'month'>('week');

  // Active Session Live Timer
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Wake Up Sheet Form Fields
  const [wakeUpTime, setWakeUpTime] = useState('');
  const [wakeUpQuality, setWakeUpQuality] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [wakeUpNotes, setWakeUpNotes] = useState('');

  // Undo Toast State
  const [deletedSession, setDeletedSession] = useState<SleepSession | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Live Query from DB
  const rawSessionsQuery = useLiveQuery(
    () => db.sleepSessions.filter((s) => !s.deletedAt).reverse().toArray(),
    [],
  );

  const isLoaded = rawSessionsQuery !== undefined;
  const rawSessions = rawSessionsQuery ?? [];

  // Demo Mode Check
  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') &&
    rawSessions.length === 0;

  const demoSessions = useMemo(() => generateDemoSleepSessions(todayStr), [todayStr]);

  const allSessions: SleepSession[] = useMemo(() => {
    if (isDemoMode) return demoSessions;
    return rawSessions;
  }, [isDemoMode, demoSessions, rawSessions]);

  // Active in-progress session (wakeTime is null)
  const activeSession = useMemo(() => {
    return findActiveSession(rawSessions);
  }, [rawSessions]);

  // Update live elapsed timer when active session is present
  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      return;
    }

    const updateTimer = () => {
      const start = new Date(activeSession.bedtime).getTime();
      const now = Date.now();
      const diffSecs = Math.max(0, Math.floor((now - start) / 1000));
      setElapsedSeconds(diffSecs);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [activeSession]);

  // Formatted date string for page header subtitle
  const headerDateFormatted = useMemo(() => {
    const today = new Date();
    return today.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  // Today and Yesterday summaries
  const todaySummary: DailySleepSummary = useMemo(() => {
    return computeDailySleepSummary(todayStr, allSessions);
  }, [todayStr, allSessions]);

  const yesterdayStr = useMemo(() => {
    const [y, m, d] = todayStr.split('-').map(Number);
    const yest = new Date(y, m - 1, d - 1, 12);
    return logicalDay(yest);
  }, [todayStr]);

  const yesterdaySummary: DailySleepSummary = useMemo(() => {
    return computeDailySleepSummary(yesterdayStr, allSessions);
  }, [yesterdayStr, allSessions]);

  // Hero Card Summary: use today if completed night exists, else yesterday
  const heroSummary = todaySummary.hasData ? todaySummary : yesterdaySummary;

  // Period Days list for calculations and charts
  const periodDaysList = useMemo(() => {
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const count = timeframe === 'week' ? 7 : 30;
    const days: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      const dt = new Date(ty, tm - 1, td - i, 12);
      days.push(logicalDay(dt));
    }
    return days;
  }, [todayStr, timeframe]);

  // Period Sleep Debt
  const periodDebt = useMemo(() => {
    return computePeriodSleepDebt(allSessions, periodDaysList);
  }, [allSessions, periodDaysList]);

  // Consistency Score (needs >= 3 completed nights)
  const consistencyScore = useMemo(() => {
    return computeSleepConsistencyScore(allSessions);
  }, [allSessions]);

  // Suggested Bedtimes based on usual wake time
  const suggestedBedtimes = useMemo(() => {
    return computeSuggestedBedtimes(allSessions);
  }, [allSessions]);

  // 7-day Averages and Month Highlights
  const sleepAverages = useMemo(() => {
    return computeSleepAverages(allSessions, todayStr);
  }, [allSessions, todayStr]);

  // Prepare Chart Data
  const durationChartData: SleepDurationDataPoint[] = useMemo(() => {
    return periodDaysList.map((dayStr) => {
      const summary = computeDailySleepSummary(dayStr, allSessions);
      const [y, m, d] = dayStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d, 12);
      const weekdayShort = dt.toLocaleDateString(undefined, { weekday: 'short' });
      const dayNum = dt.getDate();
      const label = timeframe === 'week' ? `${weekdayShort} ${dayNum}` : `${dayNum}`;

      return {
        dateStr: dayStr,
        label,
        nightHours: summary.nightDurationHours,
        napHours: summary.napDurationHours,
        totalHours: summary.totalDurationHours,
        cycles: summary.totalCycles,
      };
    });
  }, [periodDaysList, allSessions, timeframe]);

  const scheduleChartData: SleepScheduleItem[] = useMemo(() => {
    return periodDaysList.map((dayStr) => {
      const [y, m, d] = dayStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d, 12);
      const weekdayShort = dt.toLocaleDateString(undefined, { weekday: 'short' });
      const dayNum = dt.getDate();
      const label = timeframe === 'week' ? `${weekdayShort}` : `${dayNum}`;

      // Find the night session for this logical day
      const nightSession = allSessions.find(
        (s) => s.logicalDay === dayStr && !s.isNap && !s.deletedAt && s.wakeTime,
      );

      if (!nightSession || !nightSession.wakeTime) {
        return {
          dateStr: dayStr,
          label,
          bedHour: null,
          wakeHour: null,
        };
      }

      const bedD = new Date(nightSession.bedtime);
      const wakeD = new Date(nightSession.wakeTime);

      let bedH = bedD.getHours() + bedD.getMinutes() / 60;
      if (bedH < 12) {
        bedH += 24; // Rollover past midnight: 1 AM = 25
      }

      let wakeH = wakeD.getHours() + wakeD.getMinutes() / 60;
      if (wakeH < 12) {
        wakeH += 24; // 7 AM = 31
      }

      return {
        dateStr: dayStr,
        label,
        bedHour: bedH,
        wakeHour: wakeH,
        bedtimeFormatted: formatTimeOfDay(nightSession.bedtime),
        wakeTimeFormatted: formatTimeOfDay(nightSession.wakeTime),
      };
    });
  }, [periodDaysList, allSessions, timeframe]);

  // Completed sessions grouped by logical day (newest first)
  const groupedCompletedSessions = useMemo(() => {
    const completed = allSessions.filter((s) => !s.deletedAt && s.wakeTime);
    // Sort descending by bedtime
    completed.sort((a, b) => new Date(b.bedtime).getTime() - new Date(a.bedtime).getTime());

    const groups: { dayStr: string; label: string; sessions: SleepSession[] }[] = [];
    const groupMap = new Map<string, SleepSession[]>();

    for (const s of completed) {
      const list = groupMap.get(s.logicalDay) ?? [];
      list.push(s);
      groupMap.set(s.logicalDay, list);
    }

    for (const [dStr, list] of groupMap.entries()) {
      let label = dStr;
      if (dStr === todayStr) {
        label = 'Today';
      } else if (dStr === yesterdayStr) {
        label = 'Yesterday';
      } else {
        const [y, m, d] = dStr.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d, 12);
        label = dateObj.toLocaleDateString(undefined, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
      }
      groups.push({ dayStr: dStr, label, sessions: list });
    }

    return groups;
  }, [allSessions, todayStr, yesterdayStr]);

  // Action: Start "Going to sleep"
  const handleStartSleep = async () => {
    setIsConfirmingSleep(true);
    setTimeout(async () => {
      try {
        const now = new Date().toISOString();
        const newSession: SleepSession = {
          id: uuidv4(),
          bedtime: now,
          wakeTime: null,
          quality: null,
          notes: null,
          isNap: false,
          logicalDay: todayStr,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.sleepSessions.add(newSession);
      } catch (err) {
        console.error('Failed to start sleep session:', err);
      } finally {
        setIsConfirmingSleep(false);
      }
    }, shouldReduceMotion ? 0 : 350);
  };

  // Open Wake Up Sheet
  const handleOpenWakeUpSheet = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setWakeUpTime(`${hh}:${mm}`);
    setWakeUpQuality(4);
    setWakeUpNotes('');
    setShowWakeUpSheet(true);
  };

  // Action: Complete Wake Up
  const handleCompleteWakeUp = async () => {
    if (!activeSession) return;

    const [hh, mm] = wakeUpTime.split(':').map(Number);
    const wakeDate = new Date();
    wakeDate.setHours(hh, mm, 0, 0);

    const nowIso = new Date().toISOString();
    await db.sleepSessions.update(activeSession.id, {
      wakeTime: wakeDate.toISOString(),
      quality: wakeUpQuality,
      notes: wakeUpNotes.trim() || null,
      updatedAt: nowIso,
    });

    setShowWakeUpSheet(false);
  };

  // Action: Delete Session with Undo
  const handleDeleteSession = async (session: SleepSession) => {
    if (isDemoMode) {
      alert('Demo data is read-only. Add a real sleep session to test editing and deletion.');
      return;
    }

    const now = new Date().toISOString();
    await db.sleepSessions.update(session.id, {
      deletedAt: now,
      updatedAt: now,
    });

    setDeletedSession(session);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedSession(null);
    }, 5000);
  };

  // Action: Undo Delete
  const handleUndoDelete = async () => {
    if (!deletedSession) return;
    const now = new Date().toISOString();
    await db.sleepSessions.update(deletedSession.id, {
      deletedAt: null,
      updatedAt: now,
    });
    setDeletedSession(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  // Format Elapsed Live Time
  const formattedElapsed = useMemo(() => {
    const hours = Math.floor(elapsedSeconds / 3600);
    const mins = Math.floor((elapsedSeconds % 3600) / 60);
    return `${hours}h ${mins}m`;
  }, [elapsedSeconds]);

  // Cycle segment calculations for hero card
  const heroCycleSegments = useMemo(() => {
    const targetCycles = 6; // max 6 segments (9 hours)
    const currentCycles = heroSummary.hasData ? heroSummary.totalCycles : 0;
    const fullFilled = Math.floor(currentCycles);

    return Array.from({ length: targetCycles }).map((_, idx) => ({
      index: idx,
      isFilled: idx < fullFilled,
    }));
  }, [heroSummary]);

  if (!isLoaded) {
    return <PageSkeletonFallback title="Sleep" hasHero />;
  }

  return (
    <PageShell>
      <div className={styles.pageContainer}>
        {/* Page Header */}
        <PageHeader
          title="Sleep"
          subtitle={headerDateFormatted}
          actions={
            <>
              {activeSession ? (
                <button
                  type="button"
                  className={styles.heroWakeBtn}
                  onClick={handleOpenWakeUpSheet}
                >
                  <Sun size={15} />
                  Wake up
                </button>
              ) : (
                <motion.button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleStartSleep}
                  disabled={isConfirmingSleep}
                  whileTap={{ scale: 0.97 }}
                  whileHover={{ y: -1 }}
                  transition={SPRINGS.spring}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isConfirmingSleep ? (
                      <motion.span
                        key="confirming"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Sparkles size={14} />
                        <span>Starting sleep tracking...</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Moon size={15} />
                        <span>Going to sleep</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingSession(null);
                  setShowLogSheet(true);
                }}
              >
                <Plus size={15} />
                Log manually
              </button>
            </>
          }
        />

        {/* Hero Card (Charcoal #2A2724) */}
        {activeSession ? (
          <div className={styles.heroCard}>
            <div className={styles.heroHeaderRow}>
              <div className={styles.heroLabel}>
                <span className={styles.heroLivePulse} />
                Active Sleep Session
              </div>
              <span style={{ fontSize: 12, opacity: 0.7, fontFamily: 'var(--font-ui)' }}>
                Fell asleep at {formatTimeOfDay(activeSession.bedtime)}
              </span>
            </div>

            <div className={styles.heroContentRow}>
              <div className={styles.heroMainStat}>
                <span className={styles.heroBigNumber}>{formattedElapsed}</span>
                <span className={styles.heroUnit}>elapsed</span>
              </div>
              <button
                type="button"
                className={styles.heroWakeBtn}
                onClick={handleOpenWakeUpSheet}
              >
                <Sun size={16} />
                Wake up & log sleep
              </button>
            </div>

            <div className={styles.heroSubtext}>
              <span>Tracking live resting time</span>
              <span className={styles.heroDot}>•</span>
              <span>Tap "Wake up" when your sleep ends to record quality and finish.</span>
            </div>
          </div>
        ) : (
          <div className={styles.heroCard}>
            <div className={styles.heroHeaderRow}>
              <div className={styles.heroLabel}>
                <Moon size={13} />
                {todaySummary.hasData
                  ? "Today's Sleep Log"
                  : yesterdaySummary.hasData
                  ? "Last Night's Sleep"
                  : 'Sleep Tracking'}
              </div>
              {heroSummary.hasData && (
                <span style={{ fontSize: 12, opacity: 0.7, fontFamily: 'var(--font-ui)' }}>
                  {heroSummary.logicalDay}
                </span>
              )}
            </div>

            <div className={styles.heroContentRow}>
              {heroSummary.hasData ? (
                <div className={styles.heroMainStat}>
                  <span className={styles.heroBigNumber}>
                    {heroSummary.totalDurationHours}
                  </span>
                  <span className={styles.heroUnit}>h</span>
                </div>
              ) : (
                <div style={{ fontSize: 18, color: 'rgba(244, 241, 236, 0.9)' }}>
                  No sleep logged yet
                </div>
              )}

              {heroSummary.hasData && (
                <div className={styles.heroSubtext}>
                  <span>{heroSummary.totalCycles} cycles</span>
                  <span className={styles.heroDot}>•</span>
                  <span>
                    {heroSummary.targetMet
                      ? 'Target met (7.5–9.0h)'
                      : heroSummary.totalDurationHours < 7.5
                      ? 'Below 7.5h target'
                      : 'Overslept (>9h)'}
                  </span>
                </div>
              )}
            </div>

            {/* Cycle Bar */}
            <div className={styles.cycleBarContainer}>
              <div className={styles.cycleBarSegments}>
                {heroCycleSegments.map((seg) => (
                  <div
                    key={seg.index}
                    className={`${styles.cycleSegment} ${
                      seg.isFilled ? styles.cycleSegmentFilled : ''
                    }`}
                    title={`Cycle ${seg.index + 1} (90 min)`}
                  />
                ))}
              </div>
              <div className={styles.cycleBarLegend}>
                <span>0h</span>
                <span>3h (2 cycles)</span>
                <span>6h (Night Core)</span>
                <span>7.5h (Target)</span>
                <span>9h (Max)</span>
              </div>
            </div>
          </div>
        )}

        {/* StatRow (4 Equal Cards) */}
        <StatRow>
          {/* 1. Night Core */}
          <StatCard
            label="Night Core (≥6h)"
            value={
              heroSummary.hasData && heroSummary.nightDurationHours > 0
                ? `${heroSummary.nightDurationHours}h`
                : '-'
            }
            subLine={
              heroSummary.nightCoreMet === true ? (
                <span style={{ color: 'var(--color-green)' }}>Target met</span>
              ) : heroSummary.nightCoreMet === false ? (
                <span style={{ color: 'var(--color-red)' }}>Below 6h target</span>
              ) : (
                '-'
              )
            }
          />

          {/* 2. Daily Total */}
          <StatCard
            label="Daily Total"
            value={
              heroSummary.hasData ? `${heroSummary.totalDurationHours}h` : '-'
            }
            subLine={
              heroSummary.hasData ? (
                heroSummary.targetMet ? (
                  <span style={{ color: 'var(--color-green)' }}>7.5–9.0h met</span>
                ) : (
                  '7.5–9.0h target'
                )
              ) : (
                '-'
              )
            }
          />

          {/* 3. Consistency Score */}
          <StatCard
            label="Consistency Score"
            value={consistencyScore !== null ? `${consistencyScore}%` : '-'}
            subLine={
              consistencyScore !== null
                ? 'Bedtime stability'
                : 'Need 3+ nights'
            }
          />

          {/* 4. Sleep Debt */}
          <StatCard
            label="Sleep Debt (vs 7.5h)"
            value={periodDebt.display}
            subLine={
              periodDebt.debtHours !== null ? `${timeframe} total` : '-'
            }
          />
        </StatRow>

        {/* Content Grid (Main 8 cols, Aside 4 cols) */}
        <div className={styles.contentGrid}>
          {/* Main Column */}
          <div className={styles.mainColumn}>
            {/* Charts Card */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <div className={styles.cardTitle}>
                    <BarChart3 size={16} />
                    Duration & Cycles
                  </div>
                  <div className={styles.cardSubtitle}>
                    Daily sleep breakdown with 7.5–9.0h target band & 6.0h night core line
                  </div>
                </div>
                <SegmentedTabs
                  tabs={[
                    { id: 'week', label: 'Week' },
                    { id: 'month', label: 'Month' },
                  ]}
                  activeId={timeframe}
                  onChange={(id) => setTimeframe(id as 'week' | 'month')}
                />
              </div>

              {/* Stacked Duration Chart */}
              <SleepDurationChart data={durationChartData} height={200} />

              {/* Schedule Title & Floating Bars Chart */}
              <div className={styles.chartSubtitleBar} style={{ marginTop: 12 }}>
                <span style={{ fontWeight: 600 }}>Sleep Schedule (Bedtime → Wake Time)</span>
                <div className={styles.chartLegend}>
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendDot}
                      style={{ background: 'var(--color-charcoal)' }}
                    />
                    Night Sleep
                  </span>
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendDot}
                      style={{ background: 'var(--color-cream)' }}
                    />
                    Nap
                  </span>
                </div>
              </div>

              <SleepScheduleChart data={scheduleChartData} height={190} />
            </div>

            {/* Session History List */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <div className={styles.cardTitle}>
                  <Clock size={16} />
                  Sleep History
                </div>
                <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                  {allSessions.filter((s) => !s.deletedAt && s.wakeTime).length} records logged
                </span>
              </div>

              {groupedCompletedSessions.length === 0 ? (
                <EmptyState
                  icon={<Moon size={22} />}
                  title="No sleep records yet"
                  text="Log your sleep manually or tap 'Going to sleep' before you head to bed."
                  action={{
                    label: '+ Log First Session',
                    onClick: () => setShowLogSheet(true),
                  }}
                />
              ) : (
                groupedCompletedSessions.map((group) => (
                  <div key={group.dayStr} className={styles.historyGroup}>
                    <div className={styles.historyGroupTitle}>{group.label}</div>
                    <div className={styles.historyList}>
                      <AnimatePresence initial={false}>
                        {group.sessions.map((session) => {
                          const metrics = computeSessionMetrics(session);
                          const bedtimeStr = formatTimeOfDay(session.bedtime);
                          const wakeTimeStr = session.wakeTime
                            ? formatTimeOfDay(session.wakeTime)
                            : '';

                          return (
                            <motion.div
                              key={session.id}
                              layout
                              variants={listItemVariants}
                              initial="hidden"
                              animate="visible"
                              exit="exit"
                              className={styles.historyRow}
                            >
                              <div className={styles.historyRowLeft}>
                                <div className={styles.historyRowTop}>
                                  <span
                                    className={`${styles.sessionTypeChip} ${
                                      session.isNap ? styles.sessionTypeNap : ''
                                    }`}
                                  >
                                    {session.isNap ? 'Daytime Nap' : 'Night Sleep'}
                                  </span>
                                  {session.quality && (
                                    <span className={styles.qualityStars}>
                                      {'★'.repeat(session.quality)}
                                    </span>
                                  )}
                                  <span className={styles.historyTimeRange}>
                                    {bedtimeStr} → {wakeTimeStr}
                                  </span>
                                </div>
                                {session.notes && (
                                  <div className={styles.historyNotes} title={session.notes}>
                                    “{session.notes}”
                                  </div>
                                )}
                              </div>

                              <div className={styles.historyRowRight}>
                                <div className={styles.historyDurationCol}>
                                  <div className={styles.historyHours}>
                                    {metrics.durationHours}
                                    <span className={styles.historyHoursDim}>h</span>
                                  </div>
                                  <div className={styles.historyCycles}>
                                    {metrics.cycles} cycles
                                  </div>
                                </div>

                                <div className={styles.historyActions}>
                                  <button
                                    type="button"
                                    className={styles.iconBtn}
                                    title="Edit sleep record"
                                    onClick={() => {
                                      setEditingSession(session);
                                      setShowLogSheet(true);
                                    }}
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                                    title="Delete record"
                                    onClick={() => handleDeleteSession(session)}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Aside Column */}
          <div className={styles.asideColumn}>
            {/* "Tonight" Card */}
            <div className={styles.card}>
              <div className={styles.asideSectionTitle}>
                <Sparkles size={14} />
                Tonight's Sleep Window
              </div>

              {suggestedBedtimes.usualWakeTime ? (
                <div className={styles.suggestedTimesList}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                    Based on your average wake time (~{suggestedBedtimes.usualWakeTime}):
                  </div>

                  <div className={styles.suggestedTimeRow}>
                    <div className={styles.suggestedTimeInfo}>
                      <span className={styles.suggestedCycles}>5 Sleep Cycles</span>
                      <span className={styles.suggestedHoursDesc}>7.5 hours (optimal minimum)</span>
                    </div>
                    <span className={styles.suggestedTimeValue}>
                      {suggestedBedtimes.fiveCycles}
                    </span>
                  </div>

                  <div className={styles.suggestedTimeRow}>
                    <div className={styles.suggestedTimeInfo}>
                      <span className={styles.suggestedCycles}>6 Sleep Cycles</span>
                      <span className={styles.suggestedHoursDesc}>9.0 hours (full recovery)</span>
                    </div>
                    <span className={styles.suggestedTimeValue}>
                      {suggestedBedtimes.sixCycles}
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', lineHeight: 1.5 }}>
                  Log a few nights to see personalized bedtime recommendations for 5 and 6 full
                  sleep cycles.
                </div>
              )}
            </div>

            {/* 7-Day Averages Card */}
            <div className={styles.card}>
              <div className={styles.asideSectionTitle}>
                <Calendar size={14} />
                7-Day Averages
              </div>

              <div className={styles.averagesGrid}>
                <div className={styles.averageMetricBox}>
                  <span className={styles.averageLabel}>Total Sleep</span>
                  <span className={styles.averageValue}>
                    {sleepAverages.avgTotalHours !== null ? (
                      <>
                        {sleepAverages.avgTotalHours}
                        <span className={styles.averageValueDim}>h</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                </div>

                <div className={styles.averageMetricBox}>
                  <span className={styles.averageLabel}>Night Core</span>
                  <span className={styles.averageValue}>
                    {sleepAverages.avgNightHours !== null ? (
                      <>
                        {sleepAverages.avgNightHours}
                        <span className={styles.averageValueDim}>h</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                </div>

                <div className={styles.averageMetricBox}>
                  <span className={styles.averageLabel}>Day Nap</span>
                  <span className={styles.averageValue}>
                    {sleepAverages.avgNapHours !== null ? (
                      <>
                        {sleepAverages.avgNapHours}
                        <span className={styles.averageValueDim}>h</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                </div>

                <div className={styles.averageMetricBox}>
                  <span className={styles.averageLabel}>Avg Quality</span>
                  <span className={styles.averageValue}>
                    {sleepAverages.avgQuality !== null ? (
                      <>
                        {sleepAverages.avgQuality}
                        <span className={styles.averageValueDim}> / 5</span>
                      </>
                    ) : (
                      '-'
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Month Highlights Card */}
            <div className={styles.card}>
              <div className={styles.asideSectionTitle}>
                <CheckCircle2 size={14} />
                This Month's Highs & Lows
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className={styles.bestWorstNightRow}>
                  <span className={styles.bestWorstLabel}>
                    <Sun size={12} style={{ color: 'var(--color-green)' }} />
                    Longest Night
                  </span>
                  <span className={styles.bestWorstVal}>
                    {sleepAverages.bestNight
                      ? `${sleepAverages.bestNight.durationHours}h`
                      : '-'}
                  </span>
                </div>

                <div className={styles.bestWorstNightRow}>
                  <span className={styles.bestWorstLabel}>
                    <Moon size={12} style={{ color: 'var(--color-red)' }} />
                    Shortest Night
                  </span>
                  <span className={styles.bestWorstVal}>
                    {sleepAverages.worstNight
                      ? `${sleepAverages.worstNight.durationHours}h`
                      : '-'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Manual Log / Edit Sheet */}
        <Sheet
          open={showLogSheet}
          onOpenChange={(open) => {
            setShowLogSheet(open);
            if (!open) setEditingSession(null);
          }}
          title={editingSession ? 'Edit Sleep Record' : 'Log Sleep Session'}
          description="Record bedtime, wake time, quality, and notes"
        >
          <SleepForm
            session={editingSession}
            existingSessions={allSessions}
            onSave={() => {
              setShowLogSheet(false);
              setEditingSession(null);
            }}
            onCancel={() => {
              setShowLogSheet(false);
              setEditingSession(null);
            }}
          />
        </Sheet>

        {/* Wake Up Modal / Sheet */}
        <Sheet
          open={showWakeUpSheet}
          onOpenChange={(open) => {
            setShowWakeUpSheet(open);
          }}
          title="Wake Up"
          description="Confirm wake time and rate how you feel"
        >
          {activeSession && (
            <div className={styles.wakeUpForm}>
              <div className={styles.wakeUpRecapBox}>
                <span className={styles.wakeUpRecapLabel}>Current Session</span>
                <span className={styles.wakeUpRecapVal}>
                  Asleep since {formatTimeOfDay(activeSession.bedtime)}
                </span>
                <span className={styles.wakeUpRecapSub}>
                  Total resting time: ~{formattedElapsed}
                </span>
              </div>

              <div>
                <label
                  htmlFor="wake-time-input"
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 500,
                    marginBottom: 6,
                    color: 'var(--color-charcoal)',
                  }}
                >
                  Wake Time
                </label>
                <input
                  id="wake-time-input"
                  type="time"
                  value={wakeUpTime}
                  onChange={(e) => setWakeUpTime(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 'var(--r-md)',
                    border: '1px solid rgba(42, 39, 36, 0.15)',
                    fontFamily: 'var(--font-ui)',
                    fontSize: 14,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div className={styles.qualityRatingContainer}>
                <span className={styles.qualityRatingLabel}>How rested do you feel?</span>
                <div className={styles.starRatingRow}>
                  {([1, 2, 3, 4, 5] as const).map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      className={`${styles.starButton} ${
                        wakeUpQuality >= starVal ? styles.starButtonActive : ''
                      }`}
                      onClick={() => setWakeUpQuality(starVal)}
                      title={`${starVal} Star`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <span className={styles.qualityDescText}>
                  {wakeUpQuality === 1 && '1/5 - Poor, exhausted'}
                  {wakeUpQuality === 2 && '2/5 - Fair, groggy'}
                  {wakeUpQuality === 3 && '3/5 - Good, normal'}
                  {wakeUpQuality === 4 && '4/5 - Very Good, refreshed'}
                  {wakeUpQuality === 5 && '5/5 - Excellent, fully energized'}
                </span>
              </div>

              <div>
                <label
                  htmlFor="wake-notes-input"
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 500,
                    marginBottom: 6,
                    color: 'var(--color-charcoal)',
                  }}
                >
                  Notes (optional)
                </label>
                <input
                  id="wake-notes-input"
                  type="text"
                  placeholder="e.g. Woke up without alarm, deep dreams"
                  value={wakeUpNotes}
                  onChange={(e) => setWakeUpNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 'var(--r-md)',
                    border: '1px solid rgba(42, 39, 36, 0.15)',
                    fontFamily: 'var(--font-ui)',
                    fontSize: 13,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div className={styles.sheetActions}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowWakeUpSheet(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCompleteWakeUp}
                >
                  Save & Complete
                </button>
              </div>
            </div>
          )}
        </Sheet>

        {/* Undo Toast */}
        {deletedSession && (
          <div className={styles.undoToast}>
            <span>Sleep session deleted</span>
            <button
              type="button"
              className={styles.undoToastBtn}
              onClick={handleUndoDelete}
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </PageShell>
  );
}
