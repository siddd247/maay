/**
 * Pure calculation logic for Daily Tasks and To-dos.
 * No DB dependencies.
 */

import type { DailyTask, TaskCompletion, Todo, TodoPostponement } from '../db';

/* ── Daily Tasks Logic ── */

/**
 * Returns whether a task is scheduled for a given date.
 * weekdays: array of 1 (Mon) .. 7 (Sun), or null/empty for everyday.
 */
export function isTaskScheduledForDay(
  task: Pick<DailyTask, 'weekdays'>,
  dateStr: string, // YYYY-MM-DD
): boolean {
  if (!task.weekdays || task.weekdays.length === 0) {
    return true;
  }
  const d = new Date(dateStr + 'T12:00:00');
  const jsDay = d.getDay(); // 0 is Sun, 1 is Mon...
  const isoDay = jsDay === 0 ? 7 : jsDay;
  return task.weekdays.includes(isoDay);
}

/**
 * Evaluates completion state of a task for a given day.
 */
export function isTaskCompletedOnDay(
  task: Pick<DailyTask, 'id' | 'type' | 'targetAmount'>,
  completion?: Pick<TaskCompletion, 'completed' | 'value'>,
): boolean {
  if (!completion) return false;
  if (completion.completed) return true;
  if (task.type === 'amount' && task.targetAmount) {
    return completion.value >= task.targetAmount;
  }
  return false;
}

export interface DayTaskStatus {
  task: DailyTask;
  scheduled: boolean;
  completed: boolean;
  currentValue: number;
  targetValue: number;
}

/**
 * Compute status for all tasks on a given logical day, considering vacation mode.
 * In vacation mode, non-important tasks are ignored (scheduled = false).
 */
export function getDailyTasksStatus(
  tasks: DailyTask[],
  completions: TaskCompletion[],
  dayStr: string,
  isVacation: boolean,
): DayTaskStatus[] {
  const completionMap = new Map<string, TaskCompletion>();
  for (const c of completions) {
    if (c.logicalDay === dayStr && !c.deletedAt) {
      completionMap.set(c.taskId, c);
    }
  }

  const results: DayTaskStatus[] = [];
  for (const task of tasks) {
    if (task.deletedAt) continue;

    // Vacation mode: only important tasks count
    if (isVacation && !task.important) {
      continue;
    }

    const scheduled = isTaskScheduledForDay(task, dayStr);
    const comp = completionMap.get(task.id);
    const completed = scheduled ? isTaskCompletedOnDay(task, comp) : false;
    const currentValue = comp?.value ?? 0;
    const targetValue = task.type === 'amount' ? task.targetAmount ?? 1 : 1;

    results.push({
      task,
      scheduled,
      completed,
      currentValue,
      targetValue,
    });
  }

  return results;
}

/**
 * Calculate streak for a task up to a reference day.
 * - Vacation days are skipped without breaking streaks.
 * - Non-scheduled days are skipped without breaking streaks.
 */
export function computeTaskStreak(
  task: DailyTask,
  completions: Pick<TaskCompletion, 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[],
  todayStr: string,
  vacationDays: Set<string>,
): number {
  const compMap = new Map<string, Pick<TaskCompletion, 'completed' | 'value' | 'deletedAt'>>();
  for (const c of completions) {
    if (!c.deletedAt) {
      compMap.set(c.logicalDay, c);
    }
  }

  let streak = 0;
  let curr = new Date(todayStr + 'T12:00:00');

  // Check up to 365 days in the past
  for (let i = 0; i < 365; i++) {
    const y = curr.getFullYear();
    const m = String(curr.getMonth() + 1).padStart(2, '0');
    const d = String(curr.getDate()).padStart(2, '0');
    const dayStr = `${y}-${m}-${d}`;

    const isVacation = vacationDays.has(dayStr);
    if (isVacation && !task.important) {
      // Skipped during vacation mode, streak continues unbroken
      curr.setDate(curr.getDate() - 1);
      continue;
    }

    const scheduled = isTaskScheduledForDay(task, dayStr);
    if (!scheduled) {
      // Not scheduled, skip day without breaking streak
      curr.setDate(curr.getDate() - 1);
      continue;
    }

    const comp = compMap.get(dayStr);
    const completed = isTaskCompletedOnDay(task, comp);

    if (completed) {
      streak++;
    } else {
      // If checking today and it's not completed yet, don't break previous streak
      if (i === 0) {
        curr.setDate(curr.getDate() - 1);
        continue;
      }
      break;
    }

    curr.setDate(curr.getDate() - 1);
  }

  return streak;
}

/* ── Schedule Formatting ── */

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function formatWeekdaySchedule(weekdays: number[] | null): string {
  if (!weekdays || weekdays.length === 0 || weekdays.length === 7) {
    return 'Every day';
  }
  const sorted = [...weekdays].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.every((d, i) => d === i + 1)) {
    return 'Weekdays';
  }
  if (sorted.length === 2 && sorted[0] === 6 && sorted[1] === 7) {
    return 'Weekends';
  }
  return sorted.map((d) => DAY_NAMES[d - 1] ?? '').filter(Boolean).join(', ');
}

/* ── Completion & Progress Metrics ── */

export interface DailyCompletionResult {
  percentage: number | null;
  completedCount: number;
  totalScheduled: number;
  display: string;
}

export function computeDailyCompletionPercentage(
  statuses: DayTaskStatus[],
): DailyCompletionResult {
  const scheduled = statuses.filter((s) => s.scheduled);
  if (scheduled.length === 0) {
    return {
      percentage: null,
      completedCount: 0,
      totalScheduled: 0,
      display: '-',
    };
  }

  const completedCount = scheduled.filter((s) => s.completed).length;
  const percentage = Math.round((completedCount / scheduled.length) * 100);

  return {
    percentage,
    completedCount,
    totalScheduled: scheduled.length,
    display: `${percentage}%`,
  };
}

/* ── Month Task Heatmap & Analytics ── */

export interface HeatmapCell {
  day: number;
  dateStr: string;
  status: 'complete' | 'partial' | 'missed' | 'paused' | 'future' | 'none';
  percentage: number | null;
}

export interface MonthTaskStats {
  completionPercentage: number | null;
  displayPercentage: string;
  heatmapCells: HeatmapCell[];
  averageCompletion: number | null;
  bestDay: string | null;
  mostMissedTask: string | null;
  thisWeekCompletion: number | null;
  bestStreak: number;
  dailyTrend: { date: string; label: string; percentage: number | null; isPaused: boolean }[];
}

export function computeMonthTaskStats(
  tasks: DailyTask[],
  completions: Pick<TaskCompletion, 'taskId' | 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[],
  monthStr: string, // YYYY-MM
  vacationDays: Set<string>,
  todayStr: string,
): MonthTaskStats {
  const activeTasks = tasks.filter((t) => !t.deletedAt);
  const [yearStr, monthNumStr] = monthStr.split('-');
  const year = parseInt(yearStr, 10);
  const monthIndex = parseInt(monthNumStr, 10) - 1;

  // Number of days in this month
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const completionMap = new Map<string, Map<string, Pick<TaskCompletion, 'completed' | 'value' | 'deletedAt'>>>();
  for (const c of completions) {
    if (c.deletedAt) continue;
    if (!completionMap.has(c.logicalDay)) {
      completionMap.set(c.logicalDay, new Map());
    }
    completionMap.get(c.logicalDay)!.set(c.taskId, c);
  }

  const heatmapCells: HeatmapCell[] = [];
  const dailyPercentages: number[] = [];
  const dailyTrend: { date: string; label: string; percentage: number | null; isPaused: boolean }[] = [];

  // Track misses per task: taskId -> count
  const taskMisses = new Map<string, number>();
  // Track completions by day of week: dayOfWeek (0=Sun..6=Sat) -> { totalScheduled: number, totalCompleted: number }
  const dayOfWeekStats: { scheduled: number; completed: number }[] = Array.from({ length: 7 }, () => ({
    scheduled: 0,
    completed: 0,
  }));

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${yearStr}-${monthNumStr}-${String(day).padStart(2, '0')}`;
    const isFuture = dayStr > todayStr;
    const isVacation = vacationDays.has(dayStr);
    const dateObj = new Date(year, monthIndex, day);
    const dayOfWeek = dateObj.getDay(); // 0 is Sun

    if (isFuture) {
      heatmapCells.push({
        day,
        dateStr: dayStr,
        status: 'future',
        percentage: null,
      });
      continue;
    }

    const scheduledTasks = activeTasks.filter((t) => {
      if (isVacation && !t.important) return false;
      return isTaskScheduledForDay(t, dayStr);
    });

    if (scheduledTasks.length === 0) {
      if (isVacation) {
        heatmapCells.push({
          day,
          dateStr: dayStr,
          status: 'paused',
          percentage: null,
        });
        dailyTrend.push({ date: dayStr, label: String(day), percentage: null, isPaused: true });
      } else {
        heatmapCells.push({
          day,
          dateStr: dayStr,
          status: 'none',
          percentage: null,
        });
        dailyTrend.push({ date: dayStr, label: String(day), percentage: null, isPaused: false });
      }
      continue;
    }

    const dayComps = completionMap.get(dayStr);
    let completedCount = 0;

    for (const t of scheduledTasks) {
      const c = dayComps?.get(t.id);
      const isDone = isTaskCompletedOnDay(t, c);
      if (isDone) {
        completedCount++;
      } else {
        taskMisses.set(t.id, (taskMisses.get(t.id) ?? 0) + 1);
      }
    }

    const pct = Math.round((completedCount / scheduledTasks.length) * 100);
    dailyPercentages.push(pct);
    dailyTrend.push({ date: dayStr, label: String(day), percentage: pct, isPaused: false });

    dayOfWeekStats[dayOfWeek].scheduled += scheduledTasks.length;
    dayOfWeekStats[dayOfWeek].completed += completedCount;

    let status: HeatmapCell['status'] = 'missed';
    if (completedCount === scheduledTasks.length) {
      status = 'complete';
    } else if (completedCount > 0) {
      status = 'partial';
    }

    heatmapCells.push({
      day,
      dateStr: dayStr,
      status,
      percentage: pct,
    });
  }

  // Monthly Overall Completion %
  const totalDaysWithTasks = dailyPercentages.length;
  const overallPercentage =
    totalDaysWithTasks > 0
      ? Math.round(dailyPercentages.reduce((a, b) => a + b, 0) / totalDaysWithTasks)
      : null;

  // Best Day of Week
  const dayNamesFull = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let bestDay: string | null = null;
  let highestDayRate = -1;

  for (let dow = 0; dow < 7; dow++) {
    const s = dayOfWeekStats[dow];
    if (s.scheduled >= 2) {
      const rate = s.completed / s.scheduled;
      if (rate > highestDayRate) {
        highestDayRate = rate;
        bestDay = dayNamesFull[dow];
      }
    }
  }

  // Most-missed task
  let mostMissedTask: string | null = null;
  let maxMisses = 0;
  for (const [taskId, misses] of taskMisses.entries()) {
    if (misses > maxMisses) {
      maxMisses = misses;
      const found = activeTasks.find((t) => t.id === taskId);
      if (found) mostMissedTask = found.name;
    }
  }

  // This Week Completion (Monday of current week to today)
  const todayDate = new Date(todayStr + 'T12:00:00');
  const currentDayOfWeek = todayDate.getDay() === 0 ? 7 : todayDate.getDay(); // 1=Mon..7=Sun
  let thisWeekScheduled = 0;
  let thisWeekCompleted = 0;

  for (let offset = 0; offset < currentDayOfWeek; offset++) {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - offset);
    const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const isVac = vacationDays.has(dStr);

    const sched = activeTasks.filter((t) => {
      if (isVac && !t.important) return false;
      return isTaskScheduledForDay(t, dStr);
    });

    const comps = completionMap.get(dStr);
    for (const t of sched) {
      thisWeekScheduled++;
      if (isTaskCompletedOnDay(t, comps?.get(t.id))) {
        thisWeekCompleted++;
      }
    }
  }

  const thisWeekCompletion =
    thisWeekScheduled > 0 ? Math.round((thisWeekCompleted / thisWeekScheduled) * 100) : null;

  // Best Current Streak across all active tasks
  let bestStreak = 0;
  for (const t of activeTasks) {
    const streak = computeTaskStreak(t, completions, todayStr, vacationDays);
    if (streak > bestStreak) {
      bestStreak = streak;
    }
  }

  return {
    completionPercentage: overallPercentage,
    displayPercentage: overallPercentage !== null ? `${overallPercentage}%` : '-',
    heatmapCells,
    averageCompletion: overallPercentage,
    bestDay,
    mostMissedTask,
    thisWeekCompletion,
    bestStreak,
    dailyTrend,
  };
}

/* ── 12-Week Streak Heatmap for a Single Task ── */

export interface WeekDayHeatmapCell {
  dateStr: string;
  dayOfWeek: number; // 1=Mon..7=Sun
  status: 'complete' | 'missed' | 'paused' | 'unscheduled' | 'future';
}

export function computeTask12WeekHeatmap(
  task: DailyTask,
  completions: Pick<TaskCompletion, 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[],
  vacationDays: Set<string>,
  todayStr: string,
): WeekDayHeatmapCell[][] {
  const compMap = new Map<string, Pick<TaskCompletion, 'completed' | 'value' | 'deletedAt'>>();
  for (const c of completions) {
    if (!c.deletedAt) {
      compMap.set(c.logicalDay, c);
    }
  }

  const today = new Date(todayStr + 'T12:00:00');
  const todayIsoDay = today.getDay() === 0 ? 7 : today.getDay();

  // Find end of current week (Sunday)
  const currentWeekEnd = new Date(today);
  currentWeekEnd.setDate(currentWeekEnd.getDate() + (7 - todayIsoDay));

  // 12 weeks = 84 days
  const weeks: WeekDayHeatmapCell[][] = [];

  for (let w = 11; w >= 0; w--) {
    const weekCells: WeekDayHeatmapCell[] = [];
    for (let d = 1; d <= 7; d++) {
      // Calculate date
      const daysBack = w * 7 + (7 - d);
      const targetDate = new Date(currentWeekEnd);
      targetDate.setDate(targetDate.getDate() - daysBack);

      const y = targetDate.getFullYear();
      const m = String(targetDate.getMonth() + 1).padStart(2, '0');
      const dayNum = String(targetDate.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dayNum}`;

      if (dateStr > todayStr) {
        weekCells.push({ dateStr, dayOfWeek: d, status: 'future' });
        continue;
      }

      const isVacation = vacationDays.has(dateStr);
      if (isVacation && !task.important) {
        weekCells.push({ dateStr, dayOfWeek: d, status: 'paused' });
        continue;
      }

      const scheduled = isTaskScheduledForDay(task, dateStr);
      if (!scheduled) {
        weekCells.push({ dateStr, dayOfWeek: d, status: 'unscheduled' });
        continue;
      }

      const comp = compMap.get(dateStr);
      const isDone = isTaskCompletedOnDay(task, comp);

      weekCells.push({
        dateStr,
        dayOfWeek: d,
        status: isDone ? 'complete' : 'missed',
      });
    }
    weeks.push(weekCells);
  }

  return weeks;
}


/* ── To-dos Logic ── */

export type TodoFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';

export function categorizeTodo(todo: Todo, todayStr: string): 'overdue' | 'today' | 'upcoming' | 'none' {
  if (todo.completed || !todo.dueDate) return 'none';
  if (todo.dueDate < todayStr) return 'overdue';
  if (todo.dueDate === todayStr) return 'today';
  return 'upcoming';
}

/**
 * Filter and sort to-dos.
 */
export function filterTodos(
  todos: Todo[],
  filter: TodoFilter,
  todayStr: string,
): Todo[] {
  const active = todos.filter(t => !t.deletedAt);

  return active.filter(t => {
    if (filter === 'completed') return t.completed;
    if (t.completed) return false;

    if (filter === 'all') return true;
    const cat = categorizeTodo(t, todayStr);
    if (filter === 'overdue') return cat === 'overdue';
    if (filter === 'today') return cat === 'today';
    if (filter === 'upcoming') return cat === 'upcoming';
    return true;
  });
}

/**
 * Create a postponement record representation.
 */
export function createPostponement(
  todoId: string,
  oldDate: string | null,
  newDate: string | null,
): Omit<TodoPostponement, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> {
  return {
    todoId,
    oldDate,
    newDate,
  };
}

