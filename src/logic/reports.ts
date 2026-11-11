/**
 * Pure calculation logic for Calendar and Reports.
 */

import type { Transaction, DailyTask, TaskCompletion, SleepSession, Todo } from '../db';
import { isTaskCompletedOnDay, isTaskScheduledForDay } from './tasks';
import { computeSessionDurationMinutes } from './sleep';

export interface MonthDayAgenda {
  dateStr: string; // YYYY-MM-DD
  dayOfMonth: number;
  isCurrentMonth: boolean;
  todos: Todo[];
  taskCompletionsCount: number;
  totalScheduledTasks: number;
  paymentDueCount: number;
}

/**
 * Builds the grid of days for a calendar month view (Monday start).
 */
export function buildMonthCalendarGrid(
  year: number,
  month: number, // 1 to 12
  todos: Todo[],
  tasks: DailyTask[],
  completions: TaskCompletion[],
  paymentDueDates: string[],
): MonthDayAgenda[] {
  // First day of month
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);

  // Monday = 1, Sunday = 7
  let startOffset = firstDay.getDay();
  startOffset = startOffset === 0 ? 6 : startOffset - 1;

  const days: MonthDayAgenda[] = [];

  // Pre-calculate maps
  const todoMap = new Map<string, Todo[]>();
  for (const t of todos) {
    if (!t.deletedAt && t.dueDate) {
      const arr = todoMap.get(t.dueDate) ?? [];
      arr.push(t);
      todoMap.set(t.dueDate, arr);
    }
  }

  const completionMap = new Map<string, Map<string, TaskCompletion>>();
  for (const c of completions) {
    if (!c.deletedAt) {
      let dayMap = completionMap.get(c.logicalDay);
      if (!dayMap) {
        dayMap = new Map();
        completionMap.set(c.logicalDay, dayMap);
      }
      dayMap.set(c.taskId, c);
    }
  }

  const paymentSet = new Set(paymentDueDates);

  // Fill calendar (start from previous month's trailing days)
  const startDate = new Date(year, month - 1, 1 - startOffset);

  for (let i = 0; i < 35; i++) {
    const cur = new Date(startDate);
    cur.setDate(startDate.getDate() + i);

    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const isCurrentMonth = cur.getMonth() === month - 1;

    const dayTodos = todoMap.get(dateStr) ?? [];
    const dayCompMap = completionMap.get(dateStr);

    let compCount = 0;
    let schedCount = 0;

    for (const task of tasks) {
      if (task.deletedAt) continue;
      if (isTaskScheduledForDay(task, dateStr)) {
        schedCount++;
        const comp = dayCompMap?.get(task.id);
        if (isTaskCompletedOnDay(task, comp)) {
          compCount++;
        }
      }
    }

    days.push({
      dateStr,
      dayOfMonth: cur.getDate(),
      isCurrentMonth,
      todos: dayTodos,
      taskCompletionsCount: compCount,
      totalScheduledTasks: schedCount,
      paymentDueCount: paymentSet.has(dateStr) ? 1 : 0,
    });
  }

  return days;
}

export interface MonthlyReportData {
  year: number;
  month: number;
  incomePaise: number;
  expensePaise: number;
  netSavingsPaise: number;
  taskCompletionRate: number; // 0 to 100
  averageSleepHours: number;
  totalSleepHours: number;
}

export function computeMonthlyReport(
  year: number,
  month: number,
  transactions: Transaction[],
  tasks: DailyTask[],
  completions: TaskCompletion[],
  sleepSessions: SleepSession[],
): MonthlyReportData {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;

  // 1. Transactions
  let incomePaise = 0;
  let expensePaise = 0;

  for (const t of transactions) {
    if (t.deletedAt || !t.date.startsWith(prefix)) continue;
    if (t.type === 'income') incomePaise += t.amount;
    else if (t.type === 'expense') expensePaise += t.amount;
  }

  // 2. Tasks completion rate
  let totalScheduled = 0;
  let totalCompleted = 0;

  const monthCompletions = completions.filter(c => !c.deletedAt && c.logicalDay.startsWith(prefix));
  const compLookup = new Map<string, TaskCompletion>();
  for (const c of monthCompletions) {
    compLookup.set(`${c.taskId}_${c.logicalDay}`, c);
  }

  const daysInMonth = new Date(year, month, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${prefix}-${String(day).padStart(2, '0')}`;
    for (const task of tasks) {
      if (task.deletedAt) continue;
      if (isTaskScheduledForDay(task, dayStr)) {
        totalScheduled++;
        const c = compLookup.get(`${task.id}_${dayStr}`);
        if (isTaskCompletedOnDay(task, c)) {
          totalCompleted++;
        }
      }
    }
  }

  const taskCompletionRate = totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;

  // 3. Sleep
  let totalSleepMinutes = 0;
  let sleepDaysCount = 0;

  const monthSleep = sleepSessions.filter(s => !s.deletedAt && s.logicalDay.startsWith(prefix));
  const sleepByDay = new Map<string, number>();

  for (const s of monthSleep) {
    const mins = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
    sleepByDay.set(s.logicalDay, (sleepByDay.get(s.logicalDay) ?? 0) + mins);
  }

  for (const mins of sleepByDay.values()) {
    totalSleepMinutes += mins;
    sleepDaysCount++;
  }

  const totalSleepHours = Math.round((totalSleepMinutes / 60) * 10) / 10;
  const averageSleepHours = sleepDaysCount > 0 ? Math.round((totalSleepMinutes / sleepDaysCount / 60) * 10) / 10 : 0;

  return {
    year,
    month,
    incomePaise,
    expensePaise,
    netSavingsPaise: incomePaise - expensePaise,
    taskCompletionRate,
    averageSleepHours,
    totalSleepHours,
  };
}
