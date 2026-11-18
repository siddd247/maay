/**
 * Pure calculation logic for Calendar and Reports.
 * Follows AGENTS.md rules:
 * - Day boundary 4:00 AM logical day
 * - Week starts Monday
 * - Transfers between accounts are never income or expense
 * - All monetary values in integer paise
 */

import type {
  Transaction,
  DailyTask,
  TaskCompletion,
  SleepSession,
  Todo,
  PersonEntry,
  Account,
  Category,
  NetWorthSnapshot,
  TodoPostponement,
  VacationDay,
} from '../db';
import { isTaskCompletedOnDay, isTaskScheduledForDay } from './tasks';
import { computeSessionDurationMinutes, computeSleepConsistencyScore } from './sleep';
import { getOpenDues } from './ledger';

export interface CalendarPaymentDue {
  id: string;
  personAccountId: string;
  personName: string;
  amount: number;
  direction: 'in' | 'out'; // in = they owe me, out = I owe them
  dueDate: string;
  note: string;
}

export interface MonthDayAgenda {
  dateStr: string; // YYYY-MM-DD
  dayOfMonth: number;
  isCurrentMonth: boolean;
  todos: Todo[];
  taskCompletionsCount: number;
  totalScheduledTasks: number;
  paymentsDue: CalendarPaymentDue[];
  paymentDueCount: number;
  sleepSession: SleepSession | null;
  transactions: Transaction[];
}

/**
 * Builds the grid of days for a calendar month view (Monday start).
 * The month grid must always render every week of the month.
 * Computes from the first Monday on or before the 1st to the last Sunday on or after the last day.
 * Example: November 2026 starts on a Sunday and needs 6 rows (42 days), including 30 Nov in week 6.
 */
export function buildMonthCalendarGrid(
  year: number,
  month: number, // 1 to 12
  todos: Todo[] = [],
  tasks: DailyTask[] = [],
  completions: TaskCompletion[] = [],
  personEntries: PersonEntry[] = [],
  accounts: Account[] = [],
  sleepSessions: SleepSession[] = [],
  transactions: Transaction[] = [],
): MonthDayAgenda[] {
  // 1. Calculate grid range from Monday on or before 1st to Sunday on or after last day
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0); // Last day of month

  // Sunday = 0, Monday = 1, ..., Saturday = 6
  const firstDayOfWeek = firstDay.getDay();
  const daysBackToMonday = (firstDayOfWeek + 6) % 7;
  const startDate = new Date(year, month - 1, 1 - daysBackToMonday);

  const lastDayOfWeek = lastDay.getDay();
  const daysForwardToSunday = (7 - lastDayOfWeek) % 7;
  const endDate = new Date(year, month - 1, lastDay.getDate() + daysForwardToSunday);

  // Total days = difference in days + 1
  const totalDays =
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  // 2. Pre-calculate lookup maps for performance
  const accountMap = new Map<string, Account>();
  for (const a of accounts) {
    if (!a.deletedAt) accountMap.set(a.id, a);
  }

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

  const paymentMap = new Map<string, CalendarPaymentDue[]>();
  for (const a of accounts) {
    if (a.deletedAt || (a.type !== 'receivable' && a.type !== 'payable')) continue;
    const pEntries = personEntries.filter(e => e.personAccountId === a.id && !e.deletedAt);
    const openDues = getOpenDues(a, pEntries);
    for (const due of openDues) {
      const orig = pEntries.find(e => e.id === due.entryId);
      const item: CalendarPaymentDue = {
        id: due.entryId,
        personAccountId: a.id,
        personName: a.name || 'Unknown Person',
        amount: due.outstanding,
        direction: a.type === 'receivable' ? 'in' : 'out', // 'in' = owed to me, 'out' = I owe
        dueDate: due.dueDate,
        note: orig?.note ?? '',
      };
      const arr = paymentMap.get(due.dueDate) ?? [];
      arr.push(item);
      paymentMap.set(due.dueDate, arr);
    }
  }

  const sleepMap = new Map<string, SleepSession>();
  for (const s of sleepSessions) {
    if (!s.deletedAt && s.wakeTime && !s.isNap) {
      // Primary night sleep for the day
      if (!sleepMap.has(s.logicalDay)) {
        sleepMap.set(s.logicalDay, s);
      }
    }
  }

  const transactionMap = new Map<string, Transaction[]>();
  for (const t of transactions) {
    if (!t.deletedAt) {
      const arr = transactionMap.get(t.date) ?? [];
      arr.push(t);
      transactionMap.set(t.date, arr);
    }
  }

  const days: MonthDayAgenda[] = [];

  for (let i = 0; i < totalDays; i++) {
    const cur = new Date(startDate);
    cur.setDate(startDate.getDate() + i);

    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const isCurrentMonth = cur.getMonth() === month - 1;

    const dayTodos = todoMap.get(dateStr) ?? [];
    const dayCompMap = completionMap.get(dateStr);
    const dayPayments = paymentMap.get(dateStr) ?? [];
    const daySleep = sleepMap.get(dateStr) ?? null;
    const dayTxns = transactionMap.get(dateStr) ?? [];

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
      paymentsDue: dayPayments,
      paymentDueCount: dayPayments.length,
      sleepSession: daySleep,
      transactions: dayTxns,
    });
  }

  return days;
}

/**
 * Builds a 7-day week calendar grid (Monday to Sunday) containing anchorDate.
 */
export function buildWeekCalendarGrid(
  anchorDateStr: string,
  todos: Todo[] = [],
  tasks: DailyTask[] = [],
  completions: TaskCompletion[] = [],
  personEntries: PersonEntry[] = [],
  accounts: Account[] = [],
  sleepSessions: SleepSession[] = [],
  transactions: Transaction[] = [],
): MonthDayAgenda[] {
  const [y, m, d] = anchorDateStr.split('-').map(Number);
  const anchorDate = new Date(y, m - 1, d);

  // Find Monday of this week
  const dayOfWeek = anchorDate.getDay();
  const daysBackToMonday = (dayOfWeek + 6) % 7;
  const mondayDate = new Date(y, m - 1, d - daysBackToMonday);

  const accountMap = new Map<string, Account>();
  for (const a of accounts) {
    if (!a.deletedAt) accountMap.set(a.id, a);
  }

  const days: MonthDayAgenda[] = [];

  for (let i = 0; i < 7; i++) {
    const cur = new Date(mondayDate);
    cur.setDate(mondayDate.getDate() + i);

    const cy = cur.getFullYear();
    const cm = String(cur.getMonth() + 1).padStart(2, '0');
    const cd = String(cur.getDate()).padStart(2, '0');
    const dateStr = `${cy}-${cm}-${cd}`;

    const dayTodos = todos.filter((t) => !t.deletedAt && t.dueDate === dateStr);
    const dayPayments: CalendarPaymentDue[] = [];
    for (const a of accounts) {
      if (a.deletedAt || (a.type !== 'receivable' && a.type !== 'payable')) continue;
      const pEntries = personEntries.filter(e => e.personAccountId === a.id && !e.deletedAt);
      const openDues = getOpenDues(a, pEntries);
      for (const due of openDues) {
        if (due.dueDate === dateStr) {
          const orig = pEntries.find(e => e.id === due.entryId);
          dayPayments.push({
            id: due.entryId,
            personAccountId: a.id,
            personName: a.name || 'Unknown Person',
            amount: due.outstanding,
            direction: a.type === 'receivable' ? 'in' : 'out',
            dueDate: due.dueDate,
            note: orig?.note ?? '',
          });
        }
      }
    }

    const daySleep =
      sleepSessions.find((s) => !s.deletedAt && s.wakeTime && !s.isNap && s.logicalDay === dateStr) ??
      null;

    const dayTxns = transactions.filter((t) => !t.deletedAt && t.date === dateStr);

    let compCount = 0;
    let schedCount = 0;

    for (const task of tasks) {
      if (task.deletedAt) continue;
      if (isTaskScheduledForDay(task, dateStr)) {
        schedCount++;
        const c = completions.find(
          (comp) => !comp.deletedAt && comp.taskId === task.id && comp.logicalDay === dateStr,
        );
        if (isTaskCompletedOnDay(task, c)) {
          compCount++;
        }
      }
    }

    days.push({
      dateStr,
      dayOfMonth: cur.getDate(),
      isCurrentMonth: true,
      todos: dayTodos,
      taskCompletionsCount: compCount,
      totalScheduledTasks: schedCount,
      paymentsDue: dayPayments,
      paymentDueCount: dayPayments.length,
      sleepSession: daySleep,
      transactions: dayTxns,
    });
  }

  return days;
}

export interface WeeklyFinancialAggregate {
  weekLabel: string;
  startDate: string;
  endDate: string;
  incomePaise: number;
  expensePaise: number;
}

export interface ExpenseCategorySummary {
  categoryId: string | null;
  categoryName: string;
  amountPaise: number;
  percentage: number; // 0 to 100
}

export interface TaskPerformanceItem {
  taskId: string;
  name: string;
  scheduledDays: number;
  completedDays: number;
  rate: number; // 0 to 100
}

export interface PostponedTodoSummary {
  todoId: string;
  title: string;
  count: number;
}

export interface MonthlyReportData {
  year: number;
  month: number;
  monthLabel: string;
  incomePaise: number;
  expensePaise: number;
  netSavingsPaise: number;
  netWorthChangePaise: number | null;
  taskCompletionRate: number; // 0 to 100
  averageSleepHours: number;
  totalSleepHours: number;
  weeklyFinance: WeeklyFinancialAggregate[];
  netWorthTrend: { date: string; netWorth: number }[];
  taskTrend: { dateStr: string; completionRate: number; isVacation: boolean }[];
  sleepWeeklyAvg: { weekLabel: string; avgDurationHours: number; consistencyScore: number | null }[];
  topExpenseCategories: ExpenseCategorySummary[];
  mostPostponedTodos: PostponedTodoSummary[];
  taskPerformance: {
    best: TaskPerformanceItem[];
    worst: TaskPerformanceItem[];
  };
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Computes complete monthly report data, strictly adhering to rules:
 * - Transfers between accounts are never income or expense.
 * - Net savings = incomePaise - expensePaise.
 * - Net worth change computed from snapshots.
 */
export function computeMonthlyReport(
  year: number,
  month: number, // 1 to 12
  transactions: Transaction[] = [],
  tasks: DailyTask[] = [],
  completions: TaskCompletion[] = [],
  sleepSessions: SleepSession[] = [],
  categories: Category[] = [],
  netWorthSnapshots: NetWorthSnapshot[] = [],
  todos: Todo[] = [],
  postponements: TodoPostponement[] = [],
  vacationDays: VacationDay[] = [],
): MonthlyReportData {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();

  const categoryMap = new Map<string, string>();
  for (const c of categories) {
    if (!c.deletedAt) categoryMap.set(c.id, c.name);
  }

  // 1. Transactions: Income & Expense (Transfers strictly excluded)
  let incomePaise = 0;
  let expensePaise = 0;
  const categoryExpenses = new Map<string | null, number>();

  for (const t of transactions) {
    if (t.deletedAt || !t.date.startsWith(prefix)) continue;
    // Transfers are NEVER income or expense
    if (t.type === 'income') {
      incomePaise += t.amount;
    } else if (t.type === 'expense') {
      expensePaise += t.amount;
      const catId = t.categoryId ?? null;
      categoryExpenses.set(catId, (categoryExpenses.get(catId) ?? 0) + t.amount);
    }
  }

  // Top 5 expense categories
  const topExpenseCategories: ExpenseCategorySummary[] = Array.from(categoryExpenses.entries())
    .map(([catId, amountPaise]) => {
      const categoryName = catId ? categoryMap.get(catId) ?? 'Uncategorized' : 'Uncategorized';
      const percentage = expensePaise > 0 ? Math.round((amountPaise / expensePaise) * 100) : 0;
      return { categoryId: catId, categoryName, amountPaise, percentage };
    })
    .sort((a, b) => b.amountPaise - a.amountPaise)
    .slice(0, 5);

  // 2. Weekly financial aggregates (Weeks 1 to 4/5)
  const weeklyFinance: WeeklyFinancialAggregate[] = [];
  const weekCount = Math.ceil(daysInMonth / 7);

  for (let w = 0; w < weekCount; w++) {
    const startDay = w * 7 + 1;
    const endDay = Math.min(daysInMonth, (w + 1) * 7);
    const startDate = `${prefix}-${String(startDay).padStart(2, '0')}`;
    const endDate = `${prefix}-${String(endDay).padStart(2, '0')}`;

    let wIncome = 0;
    let wExpense = 0;

    for (const t of transactions) {
      if (t.deletedAt || t.date < startDate || t.date > endDate) continue;
      if (t.type === 'income') wIncome += t.amount;
      else if (t.type === 'expense') wExpense += t.amount;
    }

    weeklyFinance.push({
      weekLabel: `W${w + 1}`,
      startDate,
      endDate,
      incomePaise: wIncome,
      expensePaise: wExpense,
    });
  }

  // 3. Net worth change from snapshots
  const monthSnapshots = netWorthSnapshots
    .filter((s) => s.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  let netWorthChangePaise: number | null = null;
  if (monthSnapshots.length >= 2) {
    const firstSnap = monthSnapshots[0];
    const lastSnap = monthSnapshots[monthSnapshots.length - 1];
    netWorthChangePaise = lastSnap.netWorth - firstSnap.netWorth;
  }

  const netWorthTrend = monthSnapshots.map((s) => ({
    date: s.date,
    netWorth: s.netWorth,
  }));

  // 4. Daily tasks & completion trend
  const vacationSet = new Set(vacationDays.map((v) => v.logicalDay));
  const monthCompletions = completions.filter(
    (c) => !c.deletedAt && c.logicalDay.startsWith(prefix),
  );
  const compLookup = new Map<string, TaskCompletion>();
  for (const c of monthCompletions) {
    compLookup.set(`${c.taskId}_${c.logicalDay}`, c);
  }

  let totalScheduled = 0;
  let totalCompleted = 0;
  const taskTrend: { dateStr: string; completionRate: number; isVacation: boolean }[] = [];

  const taskStatsMap = new Map<
    string,
    { task: DailyTask; scheduled: number; completed: number }
  >();
  for (const t of tasks) {
    if (!t.deletedAt) {
      taskStatsMap.set(t.id, { task: t, scheduled: 0, completed: 0 });
    }
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dayStr = `${prefix}-${String(day).padStart(2, '0')}`;
    const isVacation = vacationSet.has(dayStr);

    let dayScheduled = 0;
    let dayCompleted = 0;

    for (const task of tasks) {
      if (task.deletedAt) continue;
      // In vacation mode, only important tasks count
      if (isVacation && !task.important) continue;

      if (isTaskScheduledForDay(task, dayStr)) {
        dayScheduled++;
        const c = compLookup.get(`${task.id}_${dayStr}`);
        const isDone = isTaskCompletedOnDay(task, c);
        if (isDone) dayCompleted++;

        const stat = taskStatsMap.get(task.id);
        if (stat) {
          stat.scheduled++;
          if (isDone) stat.completed++;
        }
      }
    }

    totalScheduled += dayScheduled;
    totalCompleted += dayCompleted;

    const rate = dayScheduled > 0 ? Math.round((dayCompleted / dayScheduled) * 100) : 0;
    taskTrend.push({ dateStr: dayStr, completionRate: rate, isVacation });
  }

  const taskCompletionRate =
    totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;

  // Task performance: best and worst
  const allTaskPerformances: TaskPerformanceItem[] = Array.from(taskStatsMap.values())
    .filter((s) => s.scheduled > 0)
    .map((s) => ({
      taskId: s.task.id,
      name: s.task.name,
      scheduledDays: s.scheduled,
      completedDays: s.completed,
      rate: Math.round((s.completed / s.scheduled) * 100),
    }))
    .sort((a, b) => b.rate - a.rate);

  const bestTasks = allTaskPerformances.slice(0, 3);
  const worstTasks = [...allTaskPerformances].reverse().slice(0, 3);

  // 5. Sleep monthly aggregates and weekly breakdown
  let totalSleepMinutes = 0;
  let sleepDaysCount = 0;
  const monthSleep = sleepSessions.filter(
    (s) => !s.deletedAt && s.wakeTime && s.logicalDay.startsWith(prefix),
  );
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
  const averageSleepHours =
    sleepDaysCount > 0 ? Math.round((totalSleepMinutes / sleepDaysCount / 60) * 10) / 10 : 0;

  const sleepWeeklyAvg: { weekLabel: string; avgDurationHours: number; consistencyScore: number | null }[] =
    [];

  for (let w = 0; w < weekCount; w++) {
    const startDay = w * 7 + 1;
    const endDay = Math.min(daysInMonth, (w + 1) * 7);
    const startDate = `${prefix}-${String(startDay).padStart(2, '0')}`;
    const endDate = `${prefix}-${String(endDay).padStart(2, '0')}`;

    const weekSessions = monthSleep.filter(
      (s) => s.logicalDay >= startDate && s.logicalDay <= endDate,
    );

    let wTotalMins = 0;
    const wDays = new Set<string>();

    for (const s of weekSessions) {
      const mins = computeSessionDurationMinutes(s.bedtime, s.wakeTime);
      wTotalMins += mins;
      wDays.add(s.logicalDay);
    }

    const avgDur =
      wDays.size > 0 ? Math.round((wTotalMins / wDays.size / 60) * 10) / 10 : 0;
    const consistency = computeSleepConsistencyScore(weekSessions);

    sleepWeeklyAvg.push({
      weekLabel: `W${w + 1}`,
      avgDurationHours: avgDur,
      consistencyScore: consistency,
    });
  }

  // 6. Most-postponed to-dos
  const todoMap = new Map<string, Todo>();
  for (const t of todos) {
    if (!t.deletedAt) todoMap.set(t.id, t);
  }

  const postponementCounts = new Map<string, number>();
  for (const p of postponements) {
    if (!p.deletedAt && p.createdAt.startsWith(prefix)) {
      postponementCounts.set(p.todoId, (postponementCounts.get(p.todoId) ?? 0) + 1);
    }
  }

  const mostPostponedTodos: PostponedTodoSummary[] = Array.from(postponementCounts.entries())
    .map(([todoId, count]) => {
      const t = todoMap.get(todoId);
      return {
        todoId,
        title: t ? t.title : 'Deleted or unknown to-do',
        count,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    year,
    month,
    monthLabel: `${MONTH_NAMES[month - 1]} ${year}`,
    incomePaise,
    expensePaise,
    netSavingsPaise: incomePaise - expensePaise,
    netWorthChangePaise,
    taskCompletionRate,
    averageSleepHours,
    totalSleepHours,
    weeklyFinance,
    netWorthTrend,
    taskTrend,
    sleepWeeklyAvg,
    topExpenseCategories,
    mostPostponedTodos,
    taskPerformance: {
      best: bestTasks,
      worst: worstTasks,
    },
  };
}
