import { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import {
  Plus,
  Flame,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { db, type DailyTask, type TaskCompletion } from '../db';
import { logicalDay } from '../logic/dates';
import { parseDateSafe } from '../logic/formatDate';
import {
  getDailyTasksStatus,
  computeTaskStreak,
  computeDailyCompletionPercentage,
  computeMonthTaskStats,
  computeTask12WeekHeatmap,
  formatWeekdaySchedule,
  type DayTaskStatus,
} from '../logic/tasks';
import {
  PageShell,
  PageHeader,
  SegmentedTabs,
  Sheet,
  EmptyState,
  Chip,
  Switch,
  PageSkeletonFallback,
} from '../components/ui';
import { listItemVariants, SPRINGS } from '../lib/motion';
import MiniBarChart from '../components/charts/MiniBarChart';
import CompletionTrendChart, { type TrendDataPoint } from '../components/charts/CompletionTrendChart';
import TaskForm from '../components/tasks/TaskForm';
import styles from './tasks/tasks.module.css';

/* ── Format Subtitle ── */
function formatHeaderSubtitle(logicalDayStr: string): string {
  const d = parseDateSafe(logicalDayStr);
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${dayNames[d.getDay()]}, ${d.getDate()} ${monthNames[d.getMonth()]} · day resets at 4 AM`;
}

/* ── Demo Dataset for VITE_DEMO=1 ── */
const DEMO_TASKS: DailyTask[] = [
  {
    id: 'demo-t-1',
    name: 'Morning run 5km',
    type: 'amount',
    targetAmount: 5,
    unit: 'km',
    weekdays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    important: true,
    sortOrder: 1,
    createdAt: '2026-10-01T06:00:00Z',
    updatedAt: '2026-10-01T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 'demo-t-2',
    name: 'Read 30 pages',
    type: 'amount',
    targetAmount: 30,
    unit: 'pages',
    weekdays: [], // Everyday
    important: false,
    sortOrder: 2,
    createdAt: '2026-10-01T06:00:00Z',
    updatedAt: '2026-10-01T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 'demo-t-3',
    name: 'Deep work block',
    type: 'amount',
    targetAmount: 90,
    unit: 'min',
    weekdays: [1, 2, 3, 4, 5], // Mon-Fri
    important: true,
    sortOrder: 3,
    createdAt: '2026-10-01T06:00:00Z',
    updatedAt: '2026-10-01T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 'demo-t-4',
    name: 'Strength training',
    type: 'boolean',
    targetAmount: null,
    unit: null,
    weekdays: [1, 3, 5], // Mon, Wed, Fri
    important: true,
    sortOrder: 4,
    createdAt: '2026-10-01T06:00:00Z',
    updatedAt: '2026-10-01T06:00:00Z',
    deletedAt: null,
  },
  {
    id: 'demo-t-5',
    name: 'Evening meditation',
    type: 'boolean',
    targetAmount: null,
    unit: null,
    weekdays: [], // Everyday
    important: false,
    sortOrder: 5,
    createdAt: '2026-10-01T06:00:00Z',
    updatedAt: '2026-10-01T06:00:00Z',
    deletedAt: null,
  },
];

function generateDemoCompletions(todayStr: string): TaskCompletion[] {
  const comps: TaskCompletion[] = [];
  const today = new Date(todayStr + 'T12:00:00');

  for (let i = 0; i <= 60; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dayNum = String(d.getDate()).padStart(2, '0');
    const dStr = `${y}-${m}-${dayNum}`;
    const dayOfWeek = d.getDay() === 0 ? 7 : d.getDay();

    // Morning run (Mon-Sat)
    if (dayOfWeek !== 7) {
      const done = (i % 7 !== 4);
      comps.push({
        id: `demo-c-1-${dStr}`,
        taskId: 'demo-t-1',
        logicalDay: dStr,
        value: done ? 5 : (i === 0 ? 3 : 0),
        completed: done,
        createdAt: d.toISOString(),
        updatedAt: d.toISOString(),
        deletedAt: null,
      });
    }

    // Read 30 pages (everyday)
    const readPages = (i % 5 === 0) ? 15 : 30;
    comps.push({
      id: `demo-c-2-${dStr}`,
      taskId: 'demo-t-2',
      logicalDay: dStr,
      value: i === 0 ? 30 : readPages,
      completed: i === 0 ? true : readPages >= 30,
      createdAt: d.toISOString(),
      updatedAt: d.toISOString(),
      deletedAt: null,
    });

    // Deep work (weekdays)
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      const done = (i % 6 !== 3);
      comps.push({
        id: `demo-c-3-${dStr}`,
        taskId: 'demo-t-3',
        logicalDay: dStr,
        value: done ? 90 : (i === 0 ? 60 : 0),
        completed: done,
        createdAt: d.toISOString(),
        updatedAt: d.toISOString(),
        deletedAt: null,
      });
    }

    // Strength training (Mon, Wed, Fri)
    if ([1, 3, 5].includes(dayOfWeek)) {
      const done = (i % 5 !== 2);
      comps.push({
        id: `demo-c-4-${dStr}`,
        taskId: 'demo-t-4',
        logicalDay: dStr,
        value: done ? 1 : 0,
        completed: done,
        createdAt: d.toISOString(),
        updatedAt: d.toISOString(),
        deletedAt: null,
      });
    }

    // Meditation (everyday)
    const medDone = (i % 4 !== 1);
    comps.push({
      id: `demo-c-5-${dStr}`,
      taskId: 'demo-t-5',
      logicalDay: dStr,
      value: (i === 0 ? false : medDone) ? 1 : 0,
      completed: i === 0 ? false : medDone,
      createdAt: d.toISOString(),
      updatedAt: d.toISOString(),
      deletedAt: null,
    });
  }

  return comps;
}

export default function TasksPage() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'today' | 'progress' | 'manage'>('today');
  const [showTaskSheet, setShowTaskSheet] = useState(false);
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);
  const [showNotToday, setShowNotToday] = useState(false);

  // Month navigation for Progress tab
  const todayStr = useMemo(() => logicalDay(), []);
  const [selectedMonth, setSelectedMonth] = useState(() => todayStr.slice(0, 7)); // YYYY-MM
  const [selectedProgressTaskId, setSelectedProgressTaskId] = useState<string>('');

  // Live DB Queries
  const rawTasksQuery = useLiveQuery(() => db.dailyTasks.filter((t) => !t.deletedAt).toArray(), []);
  const rawCompletionsQuery = useLiveQuery(() => db.taskCompletions.filter((c) => !c.deletedAt).toArray(), []);
  const rawVacationDaysQuery = useLiveQuery(() => db.vacationDays.toArray(), []);

  const isLoaded = rawTasksQuery !== undefined && rawCompletionsQuery !== undefined;

  const rawTasks = rawTasksQuery ?? [];
  const rawCompletions = rawCompletionsQuery ?? [];
  const rawVacationDays = rawVacationDaysQuery ?? [];

  // Demo mode check
  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') &&
    rawTasks.length === 0;

  const tasks: DailyTask[] = useMemo(() => {
    if (isDemoMode) return DEMO_TASKS;
    return rawTasks;
  }, [isDemoMode, rawTasks]);

  const completions: TaskCompletion[] = useMemo(() => {
    if (isDemoMode) return generateDemoCompletions(todayStr);
    return rawCompletions;
  }, [isDemoMode, rawCompletions, todayStr]);

  const vacationDaysSet = useMemo(() => {
    return new Set(rawVacationDays.map((v) => v.logicalDay));
  }, [rawVacationDays]);

  const isTodayVacation = vacationDaysSet.has(todayStr);

  const toggleVacationMode = useCallback(async () => {
    if (isDemoMode) return;
    if (isTodayVacation) {
      const match = rawVacationDays.find((v) => v.logicalDay === todayStr);
      if (match) {
        await db.vacationDays.delete(match.id);
      }
    } else {
      await db.vacationDays.add({
        id: uuidv4(),
        logicalDay: todayStr,
      });
    }
  }, [isDemoMode, isTodayVacation, rawVacationDays, todayStr]);

  // Today Statuses
  const allStatuses: DayTaskStatus[] = useMemo(() => {
    return getDailyTasksStatus(tasks, completions, todayStr, isTodayVacation);
  }, [tasks, completions, todayStr, isTodayVacation]);

  const scheduledStatuses = useMemo(() => {
    return allStatuses.filter((s) => s.scheduled);
  }, [allStatuses]);

  const notTodayStatuses = useMemo(() => {
    return allStatuses.filter((s) => !s.scheduled);
  }, [allStatuses]);

  // Streaks
  const streaksMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      map.set(t.id, computeTaskStreak(t, completions, todayStr, vacationDaysSet));
    }
    return map;
  }, [tasks, completions, todayStr, vacationDaysSet]);

  const bestStreak = useMemo(() => {
    let max = 0;
    for (const val of streaksMap.values()) {
      if (val > max) max = val;
    }
    return max;
  }, [streaksMap]);

  // Completion calculation for today
  const dailyStats = useMemo(() => {
    return computeDailyCompletionPercentage(scheduledStatuses);
  }, [scheduledStatuses]);

  // Month stats for aside and progress tab
  const monthStats = useMemo(() => {
    return computeMonthTaskStats(tasks, completions, selectedMonth, vacationDaysSet, todayStr);
  }, [tasks, completions, selectedMonth, vacationDaysSet, todayStr]);

  // Default selected progress task derived during render
  const selectedProgressTaskIdActual = selectedProgressTaskId || (tasks[0]?.id ?? '');

  const selectedProgressTask = useMemo(() => {
    return tasks.find((t) => t.id === selectedProgressTaskIdActual) ?? tasks[0];
  }, [tasks, selectedProgressTaskIdActual]);

  // 12-week streak heatmap for selected progress task
  const twelveWeekHeatmap = useMemo(() => {
    if (!selectedProgressTask) return [];
    return computeTask12WeekHeatmap(selectedProgressTask, completions, vacationDaysSet, todayStr);
  }, [selectedProgressTask, completions, vacationDaysSet, todayStr]);

  // Trend data for completion trend line
  const trendLineData: TrendDataPoint[] = useMemo(() => {
    return monthStats.dailyTrend
      .filter((d) => d.percentage !== null)
      .map((d) => ({
        label: d.label,
        value: d.percentage as number,
        formatted: `${d.percentage}%`,
      }));
  }, [monthStats.dailyTrend]);

  // Task Actions
  const handleToggleTask = async (status: DayTaskStatus) => {
    if (isDemoMode) return;
    const now = new Date().toISOString();
    const existing = completions.find(
      (c) => c.taskId === status.task.id && c.logicalDay === todayStr && !c.deletedAt,
    );

    if (existing) {
      await db.taskCompletions.update(existing.id, {
        completed: !existing.completed,
        value: !existing.completed ? status.targetValue : 0,
        updatedAt: now,
      });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId: status.task.id,
        logicalDay: todayStr,
        value: status.targetValue,
        completed: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  };

  const handleUpdateAmount = async (status: DayTaskStatus, delta: number) => {
    if (isDemoMode) return;
    const now = new Date().toISOString();
    const existing = completions.find(
      (c) => c.taskId === status.task.id && c.logicalDay === todayStr && !c.deletedAt,
    );

    const nextVal = Math.max(0, status.currentValue + delta);
    const completed = nextVal >= status.targetValue;

    if (existing) {
      await db.taskCompletions.update(existing.id, {
        value: nextVal,
        completed,
        updatedAt: now,
      });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId: status.task.id,
        logicalDay: todayStr,
        value: nextVal,
        completed,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  };

  const handleMarkComplete = async (status: DayTaskStatus) => {
    if (isDemoMode) return;
    const now = new Date().toISOString();
    const existing = completions.find(
      (c) => c.taskId === status.task.id && c.logicalDay === todayStr && !c.deletedAt,
    );

    if (existing) {
      await db.taskCompletions.update(existing.id, {
        value: status.targetValue,
        completed: true,
        updatedAt: now,
      });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId: status.task.id,
        logicalDay: todayStr,
        value: status.targetValue,
        completed: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  };

  const handleArchiveTask = async (task: DailyTask) => {
    if (isDemoMode) return;
    if (window.confirm(`Archive "${task.name}"?`)) {
      await db.dailyTasks.update(task.id, {
        deletedAt: new Date().toISOString(),
      });
    }
  };

  // Month navigation helpers
  const handlePrevMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const prev = new Date(y, m - 2, 1);
    setSelectedMonth(`${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const next = new Date(y, m, 1);
    setSelectedMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
  };

  const selectedMonthDisplay = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    return `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  }, [selectedMonth]);

  // Mini bar data for selected task in progress tab
  const taskMonthBarData = useMemo(() => {
    if (!selectedProgressTask) return [];
    const [y, m] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const points = [];

    const compMap = new Map<string, TaskCompletion>();
    for (const c of completions) {
      if (c.taskId === selectedProgressTask.id && !c.deletedAt) {
        compMap.set(c.logicalDay, c);
      }
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      const c = compMap.get(dStr);
      const val = c?.value ?? (c?.completed ? 1 : 0);
      points.push({
        label: String(day),
        value: val,
        formatted: selectedProgressTask.unit ? `${val} ${selectedProgressTask.unit}` : val ? 'Done' : 'Missed',
      });
    }
    return points;
  }, [selectedProgressTask, selectedMonth, completions]);

  // SVG Ring calculation (72px ring, radius 28, circumference ~175.93)
  const ringRadius = 28;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset =
    dailyStats.percentage !== null
      ? circumference - (circumference * dailyStats.percentage) / 100
      : circumference;

  // Leading blanks for calendar heatmap so days align with M T W T F S S
  const leadingBlanks = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1).getDay(); // 0 is Sun
    const isoDay = firstDay === 0 ? 7 : firstDay; // 1 is Mon .. 7 is Sun
    return isoDay - 1;
  }, [selectedMonth]);

  /* ── Header Actions ── */
  const headerActions = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-12)', flexWrap: 'wrap' }}>
      <div
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8)' }}
        title="Only important tasks count"
      >
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>
          Vacation mode
        </span>
        <Switch
          checked={isTodayVacation}
          onChange={toggleVacationMode}
          aria-label="Vacation mode toggle"
        />
      </div>

      <button
        type="button"
        className={styles.primaryBtn}
        onClick={() => {
          setEditingTask(null);
          setShowTaskSheet(true);
        }}
      >
        <Plus size={15} strokeWidth={2.2} />
        <span>+ Add task</span>
      </button>
    </div>
  );

  /* ── Contextual Aside (Today Tab) ── */
  const todayAside = (
    <div className={styles.whiteCard}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <h2 className={styles.cardTitle}>This Month</h2>
          <p className={styles.cardSub}>Consistency heatmap</p>
        </div>
        <span className={styles.asideRateBadge}>
          {monthStats.displayPercentage}
        </span>
      </div>

      {/* Mini Calendar Heatmap */}
      <div>
        <div className={styles.heatmapGrid}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
            <div key={i} className={styles.heatmapDayHeader}>
              {day}
            </div>
          ))}
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className={`${styles.heatmapCell} ${styles.heatmapCellNone}`} />
          ))}
          {monthStats.heatmapCells.map((cell, idx) => {
            let cellClass = styles.heatmapCell;
            if (cell.status === 'complete') cellClass += ` ${styles.heatmapCellComplete}`;
            else if (cell.status === 'partial') cellClass += ` ${styles.heatmapCellPartial}`;
            else if (cell.status === 'missed') cellClass += ` ${styles.heatmapCellMissed}`;
            else if (cell.status === 'paused') cellClass += ` ${styles.heatmapCellPaused}`;
            else if (cell.status === 'future') cellClass += ` ${styles.heatmapCellFuture}`;
            else cellClass += ` ${styles.heatmapCellNone}`;

            return (
              <div
                key={idx}
                className={cellClass}
                title={cell.dateStr ? `${cell.dateStr}: ${cell.status}` : undefined}
              >
                {cell.day ?? ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Stats in Aside */}
      <div className={styles.asideStatsRow}>
        <div className={styles.asideStatBox}>
          <span className={styles.asideStatLabel}>Best streak</span>
          <span className={styles.asideStatValue}>
            {monthStats.bestStreak > 0 ? `${monthStats.bestStreak}d` : '-'}
          </span>
        </div>
        <div className={styles.asideStatBox}>
          <span className={styles.asideStatLabel}>This week</span>
          <span className={styles.asideStatValue}>
            {monthStats.thisWeekCompletion !== null ? `${monthStats.thisWeekCompletion}%` : '-'}
          </span>
        </div>
      </div>
    </div>
  );

  if (!isLoaded) {
    return <PageSkeletonFallback title="Daily Tasks" hasHero />;
  }

  return (
    <PageShell
      header={
        <PageHeader
          title="Daily Tasks"
          subtitle={formatHeaderSubtitle(todayStr)}
          actions={headerActions}
        />
      }
      top={
        <div style={{ marginBottom: 'var(--space-20)' }}>
          <SegmentedTabs
            tabs={[
              { id: 'today', label: 'Today', count: scheduledStatuses.length || undefined },
              { id: 'progress', label: 'Progress' },
              { id: 'manage', label: 'Manage', count: tasks.length || undefined },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'today' | 'progress' | 'manage')}
          />
        </div>
      }
      aside={activeTab === 'today' ? todayAside : undefined}
    >
      <div className={styles.pageContainer}>
        {/* ── TODAY TAB ── */}
        {activeTab === 'today' && (
          <>
            {/* Vacation Banner */}
            {isTodayVacation && (
              <div className={styles.vacationBanner}>
                <span className={styles.vacationBannerIcon}>🌴</span>
                <div>
                  <strong>Vacation mode active</strong>
                  <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>
                    Only important tasks count. Non-important days are paused without hurting streaks.
                  </div>
                </div>
              </div>
            )}

            {/* Dark Hero Card: Daily Routine Summary (Matches Dashboard Hero System) */}
            <div className={styles.heroCard}>
              <div className={styles.heroTopRow}>
                <div className={styles.heroHeaderLeft}>
                  <h2 className={styles.heroPreLabel}>Daily Overview</h2>
                  <span className={styles.heroSubText}>Recurring habits</span>
                </div>

                {bestStreak > 0 && (
                  <div className={styles.heroStreakBadge}>
                    <Flame size={12} strokeWidth={2} color="#FF9500" />
                    <span>{bestStreak} day streak</span>
                  </div>
                )}
              </div>

              {/* Inner White Card */}
              <div className={styles.heroNestedWhite}>
                <div className={styles.heroSummaryRow}>
                  <div className={styles.ringContainer}>
                    <svg className={styles.ringSvg} viewBox="0 0 68 68">
                      <circle className={styles.ringBg} cx="34" cy="34" r={ringRadius} />
                      <circle
                        className={styles.ringFill}
                        cx="34"
                        cy="34"
                        r={ringRadius}
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <span className={styles.ringText}>{dailyStats.display}</span>
                  </div>

                  <div className={styles.progressInfo}>
                    <h3 className={styles.progressTitle}>
                      {dailyStats.completedCount} of {dailyStats.totalScheduled} completed
                    </h3>
                    <span className={styles.progressSub}>
                      {dailyStats.totalScheduled === 0
                        ? 'No tasks scheduled today'
                        : dailyStats.completedCount === dailyStats.totalScheduled
                        ? 'All done for today!'
                        : `${dailyStats.totalScheduled - dailyStats.completedCount} remaining`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Today's Tasks in White Card */}
            <div className={styles.whiteCard}>
              <div className={styles.cardHeader}>
                <div className={styles.cardHeaderLeft}>
                  <h2 className={styles.cardTitle}>Today's Tasks</h2>
                  <p className={styles.cardSub}>
                    {dailyStats.totalScheduled === 0
                      ? 'No tasks scheduled'
                      : `${dailyStats.completedCount} of ${dailyStats.totalScheduled} completed`}
                  </p>
                </div>
              </div>

              {tasks.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 size={24} />}
                  title="No tasks yet"
                  text="Create your first recurring daily task to build lasting momentum."
                  action={{
                    label: '+ Add your first task',
                    onClick: () => {
                      setEditingTask(null);
                      setShowTaskSheet(true);
                    },
                  }}
                />
              ) : scheduledStatuses.length === 0 ? (
                <div className={styles.emptyNotice}>
                  No tasks scheduled for today.
                </div>
              ) : (
                <div className={styles.tasksList}>
                  <AnimatePresence initial={false}>
                    {scheduledStatuses.map((status) => {
                      const streak = streaksMap.get(status.task.id) ?? 0;
                      const schedLabel = formatWeekdaySchedule(status.task.weekdays);

                      return (
                        <motion.div
                          key={status.task.id}
                          layout
                          variants={listItemVariants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          className={`${styles.taskRow} ${
                            status.completed ? styles.taskRowCompleted : ''
                          }`}
                        >
                          <div className={styles.taskLeft}>
                            {/* Check Circle */}
                            <motion.button
                              type="button"
                              className={`${styles.checkCircle} ${
                                status.completed ? styles.checkCircleActive : ''
                              }`}
                              onClick={() => handleToggleTask(status)}
                              aria-label={status.completed ? 'Mark incomplete' : 'Mark done'}
                              whileTap={{ scale: 0.85 }}
                              transition={SPRINGS.badge}
                            >
                              {status.completed && (
                                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRINGS.badge}>
                                  <Check size={13} strokeWidth={2.8} />
                                </motion.span>
                              )}
                            </motion.button>

                            <div className={styles.taskMain}>
                              <div className={styles.taskTitleRow}>
                                <span
                                  className={`${styles.taskName} ${
                                    status.completed ? styles.taskNameDone : ''
                                  }`}
                                >
                                  {status.task.name}
                                </span>

                                {status.task.important && (
                                  <Chip variant="warning">Important</Chip>
                                )}

                                {schedLabel !== 'Every day' && (
                                  <Chip variant="neutral">{schedLabel}</Chip>
                                )}

                                {streak > 0 && (
                                  <span className={styles.taskStreakBadge}>
                                    <Flame size={12} color="#FF9500" />
                                    <span>{streak}</span>
                                  </span>
                                )}
                              </div>

                              {/* Amount-based progress row */}
                              {status.task.type === 'amount' && (
                                <div className={styles.amountControlsRow}>
                                  <div className={styles.amountProgressTrack}>
                                    <div
                                      className={styles.amountProgressFill}
                                      style={{
                                        width: `${Math.min(
                                          100,
                                          Math.round(
                                            (status.currentValue / status.targetValue) * 100,
                                          ),
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                  <span className={styles.amountText}>
                                    {status.currentValue} / {status.targetValue}{' '}
                                    {status.task.unit ?? ''}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right controls */}
                          <div className={styles.taskRight}>
                            {status.task.type === 'amount' && (
                              <div style={{ display: 'flex', gap: 5 }}>
                                <button
                                  type="button"
                                  className={styles.amountStepBtn}
                                  onClick={() => handleUpdateAmount(status, -5)}
                                  title="Decrease 5"
                                >
                                  -5
                                </button>
                                <button
                                  type="button"
                                  className={styles.amountStepBtn}
                                  onClick={() => handleUpdateAmount(status, 5)}
                                  title="Increase 5"
                                >
                                  +5
                                </button>
                                {!status.completed && (
                                  <button
                                    type="button"
                                    className={styles.markCompleteBtn}
                                    onClick={() => handleMarkComplete(status)}
                                  >
                                    Done
                                  </button>
                                )}
                              </div>
                            )}

                            <button
                              type="button"
                              className={styles.taskActionIconBtn}
                              onClick={() => {
                                setEditingTask(status.task);
                                setShowTaskSheet(true);
                              }}
                              aria-label="Edit task"
                            >
                              <Edit2 size={13} strokeWidth={1.8} />
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {/* Collapsed "Not Today" group */}
              {notTodayStatuses.length > 0 && (
                <div className={styles.notTodaySection}>
                  <button
                    type="button"
                    className={styles.notTodayToggle}
                    onClick={() => setShowNotToday(!showNotToday)}
                  >
                    <span>
                      Not scheduled today ({notTodayStatuses.length})
                    </span>
                    {showNotToday ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {showNotToday && (
                    <div className={styles.notTodayRows}>
                      {notTodayStatuses.map((status) => (
                        <div
                          key={status.task.id}
                          className={styles.taskRow}
                          style={{ opacity: 0.65, minHeight: 46 }}
                        >
                          <div className={styles.taskLeft}>
                            <span className={styles.taskName}>{status.task.name}</span>
                            <Chip variant="neutral">
                              {formatWeekdaySchedule(status.task.weekdays)}
                            </Chip>
                          </div>
                          <div className={styles.taskRight}>
                            <button
                              type="button"
                              className={styles.taskActionIconBtn}
                              onClick={() => {
                                setEditingTask(status.task);
                                setShowTaskSheet(true);
                              }}
                            >
                              <Edit2 size={13} strokeWidth={1.8} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* ── PROGRESS TAB ── */}
        {activeTab === 'progress' && (
          <div className={styles.progressTabContent}>
            {/* Month Picker Row */}
            <div className={styles.monthSelectRow}>
              <div className={styles.monthNav}>
                <button
                  type="button"
                  className={styles.monthNavBtn}
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className={styles.monthHeading}>{selectedMonthDisplay}</span>
                <button
                  type="button"
                  className={styles.monthNavBtn}
                  onClick={handleNextMonth}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                  Average completion:
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-ui)',
                    fontWeight: 600,
                    fontSize: 15,
                    fontFeatureSettings: "'tnum'",
                  }}
                >
                  {monthStats.displayPercentage}
                </span>
              </div>
            </div>

            {/* Summary Stats Grid */}
            <div className={styles.statsGrid}>
              <div className={styles.whiteCard}>
                <div className={styles.statCardInner}>
                  <span className={styles.statLabel}>Average Completion</span>
                  <span className={styles.statValue}>
                    {monthStats.averageCompletion !== null ? `${monthStats.averageCompletion}%` : '-'}
                  </span>
                  <span className={styles.statSub}>Excludes vacation / paused days</span>
                </div>
              </div>

              <div className={styles.whiteCard}>
                <div className={styles.statCardInner}>
                  <span className={styles.statLabel}>Best Day of Week</span>
                  <span className={styles.statValue}>{monthStats.bestDay ?? '-'}</span>
                  <span className={styles.statSub}>Highest completion consistency</span>
                </div>
              </div>

              <div className={styles.whiteCard}>
                <div className={styles.statCardInner}>
                  <span className={styles.statLabel}>Most Missed Task</span>
                  <span className={styles.statValue} style={{ fontSize: 16 }}>
                    {monthStats.mostMissedTask ?? '-'}
                  </span>
                  <span className={styles.statSub}>Greatest opportunity for improvement</span>
                </div>
              </div>
            </div>

            {/* Overall Completion Trend Line */}
            <div className={styles.whiteCard}>
              <div className={styles.chartCardHeader}>
                <div>
                  <h3 className={styles.chartTitle}>Daily Completion Trend</h3>
                  <span className={styles.cardSub}>Excludes vacation days</span>
                </div>
              </div>
              <CompletionTrendChart data={trendLineData} height={140} />
            </div>

            {/* Per-Task Bar Chart & Streak Heatmap */}
            {tasks.length > 0 && selectedProgressTask && (
              <div className={styles.whiteCard}>
                <div className={styles.chartCardHeader}>
                  <div>
                    <h3 className={styles.chartTitle}>Per-Task Focus</h3>
                    <span className={styles.cardSub}>
                      Daily activity in {selectedMonthDisplay}
                    </span>
                  </div>
                  {/* Task Selector Chips */}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {tasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedProgressTaskId(t.id)}
                        className={
                          t.id === selectedProgressTask.id
                            ? styles.primaryBtn
                            : styles.secondaryBtn
                        }
                        style={{ padding: '4px 10px', fontSize: 11.5 }}
                      >
                        {t.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginTop: 'var(--space-8)' }}>
                  <MiniBarChart data={taskMonthBarData} height={100} barWidth={8} />
                </div>

                {/* 12-Week Streak Heatmap */}
                <div style={{ marginTop: 'var(--space-16)', paddingTop: 'var(--space-12)', borderTop: '1px solid rgba(28, 26, 24, 0.05)' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      justifyContent: 'space-between',
                      marginBottom: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--color-charcoal)' }}>
                      12-Week Streak Heatmap
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                      Mon - Sun columns
                    </span>
                  </div>

                  <div className={styles.twelveWeekHeatmap}>
                    <div className={styles.twelveWeekCols}>
                      {twelveWeekHeatmap.map((week, wIdx) => (
                        <div key={wIdx} className={styles.twelveWeekCol}>
                          {week.map((cell) => {
                            let cellBg = 'rgba(0,0,0,0.03)';
                            if (cell.status === 'complete') cellBg = '#2E7D32';
                            else if (cell.status === 'missed') cellBg = 'rgba(186, 50, 40, 0.15)';
                            else if (cell.status === 'paused') {
                              cellBg =
                                'repeating-linear-gradient(45deg, rgba(233, 227, 216, 0.5), rgba(233, 227, 216, 0.5) 4px, rgba(42, 39, 36, 0.08) 4px, rgba(42, 39, 36, 0.08) 8px)';
                            }

                            return (
                              <div
                                key={cell.dateStr}
                                className={styles.twelveWeekCell}
                                style={{ background: cellBg }}
                                title={`${cell.dateStr}: ${cell.status}`}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── MANAGE TAB ── */}
        {activeTab === 'manage' && (
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderLeft}>
                <h2 className={styles.cardTitle}>Configured Tasks</h2>
                <p className={styles.cardSub}>
                  {tasks.length} recurring {tasks.length === 1 ? 'habit' : 'habits'}
                </p>
              </div>
            </div>

            {tasks.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 size={24} />}
                title="No tasks configured"
                text="Create recurring tasks with schedules, targets, and importance levels."
                action={{
                  label: '+ Add task',
                  onClick: () => {
                    setEditingTask(null);
                    setShowTaskSheet(true);
                  },
                }}
              />
            ) : (
              <div className={styles.manageList}>
                {tasks.map((task) => (
                  <div key={task.id} className={styles.manageRow}>
                    <div className={styles.manageLeft}>
                      <div className={styles.manageInfo}>
                        <div className={styles.manageTitleRow}>
                          <span className={styles.manageName}>{task.name}</span>
                          {task.important && <Chip variant="warning">Important</Chip>}
                          <Chip variant="neutral">{formatWeekdaySchedule(task.weekdays)}</Chip>
                        </div>
                        <span className={styles.manageSub}>
                          {task.type === 'amount'
                            ? `Target: ${task.targetAmount} ${task.unit ?? ''}`
                            : 'Done / Not done'}
                        </span>
                      </div>
                    </div>

                    <div className={styles.manageActions}>
                      <button
                        type="button"
                        className={styles.taskActionIconBtn}
                        onClick={() => {
                          setEditingTask(task);
                          setShowTaskSheet(true);
                        }}
                        aria-label="Edit task"
                      >
                        <Edit2 size={13} strokeWidth={1.8} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.taskActionIconBtn} ${styles.iconBtnDanger}`}
                        onClick={() => handleArchiveTask(task)}
                        aria-label="Archive task"
                      >
                        <Trash2 size={13} strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Task Sheet */}
      <Sheet
        open={showTaskSheet}
        onOpenChange={(open) => {
          setShowTaskSheet(open);
          if (!open) setEditingTask(null);
        }}
        title={editingTask ? 'Edit Daily Task' : 'Add Daily Task'}
        description={
          editingTask
            ? 'Adjust schedule, targets, or importance level.'
            : 'Configure a recurring habit or system.'
        }
      >
        <TaskForm
          task={editingTask}
          onSave={() => {
            setShowTaskSheet(false);
            setEditingTask(null);
          }}
          onCancel={() => {
            setShowTaskSheet(false);
            setEditingTask(null);
          }}
        />
      </Sheet>
    </PageShell>
  );
}
