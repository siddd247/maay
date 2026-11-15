import { describe, it, expect } from 'vitest';
import {
  buildMonthCalendarGrid,
  buildWeekCalendarGrid,
  computeMonthlyReport,
} from './reports';
import type {
  DailyTask,
  TaskCompletion,
  Todo,
  Transaction,
  SleepSession,
  PersonEntry,
  Account,
  NetWorthSnapshot,
  TodoPostponement,
  Category,
  VacationDay,
} from '../db';

describe('buildMonthCalendarGrid bug fix & edge cases', () => {
  it('Bug fix: November 2026 starts on a Sunday and renders all 6 weeks (42 days); 30 Nov is present', () => {
    const grid = buildMonthCalendarGrid(2026, 11, [], [], [], [], [], [], []);

    // 6 rows x 7 days = 42 cells
    expect(grid).toHaveLength(42);

    // Starts on Monday Oct 26, 2026
    expect(grid[0].dateStr).toBe('2026-10-26');
    expect(grid[0].dayOfMonth).toBe(26);
    expect(grid[0].isCurrentMonth).toBe(false);

    // Nov 1 is a Sunday (index 6, the last day of week 1)
    expect(grid[6].dateStr).toBe('2026-11-01');
    expect(grid[6].dayOfMonth).toBe(1);
    expect(grid[6].isCurrentMonth).toBe(true);

    // Nov 30 is a Monday (index 35, the first day of week 6)
    expect(grid[35].dateStr).toBe('2026-11-30');
    expect(grid[35].dayOfMonth).toBe(30);
    expect(grid[35].isCurrentMonth).toBe(true);

    // Ends on Sunday Dec 6, 2026 (index 41)
    expect(grid[41].dateStr).toBe('2026-12-06');
    expect(grid[41].dayOfMonth).toBe(6);
    expect(grid[41].isCurrentMonth).toBe(false);

    // Ensure 30 Nov is present
    const nov30 = grid.find((d) => d.dateStr === '2026-11-30');
    expect(nov30).toBeDefined();
    expect(nov30?.isCurrentMonth).toBe(true);
  });

  it('renders February 2021 (starts Monday Feb 1, ends Sunday Feb 28: exactly 28 days)', () => {
    const grid = buildMonthCalendarGrid(2021, 2, [], [], [], [], [], [], []);
    expect(grid).toHaveLength(28);
    expect(grid[0].dateStr).toBe('2021-02-01');
    expect(grid[27].dateStr).toBe('2021-02-28');
  });

  it('maps todos, task completions, payments due, sleep, and transactions to matching days', () => {
    const todos: Todo[] = [
      {
        id: 'td-1',
        title: 'Electricity Bill',
        description: null,
        dueDate: '2026-11-15',
        dueTime: '17:00',
        priority: 'high',
        completed: false,
        completedAt: null,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const tasks: DailyTask[] = [
      {
        id: 'task-1',
        name: 'Gym',
        type: 'boolean',
        targetAmount: null,
        unit: null,
        weekdays: null,
        important: false,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const completions: TaskCompletion[] = [
      {
        id: 'comp-1',
        taskId: 'task-1',
        logicalDay: '2026-11-15',
        value: 1,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const accounts: Account[] = [
      {
        id: 'acc-person-1',
        name: 'Rohan Sharma',
        type: 'receivable',
        openingBalance: 0,
        liquid: false,
        inHand: false,
        goalTarget: null,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const personEntries: PersonEntry[] = [
      {
        id: 'pe-1',
        personAccountId: 'acc-person-1',
        direction: 'in',
        amount: 500000,
        note: 'Repayment',
        date: '2026-11-10',
        dueDate: '2026-11-15',
        interestRate: null,
        interestType: null,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const sleepSessions: SleepSession[] = [
      {
        id: 'sleep-1',
        bedtime: '2026-11-15T23:00:00Z',
        wakeTime: '2026-11-16T07:00:00Z',
        quality: 5,
        isNap: false,
        logicalDay: '2026-11-15',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const transactions: Transaction[] = [
      {
        id: 'txn-1',
        type: 'expense',
        accountId: 'acc-bank',
        toAccountId: null,
        categoryId: null,
        amount: 25000,
        note: 'Groceries',
        date: '2026-11-15',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const grid = buildMonthCalendarGrid(
      2026,
      11,
      todos,
      tasks,
      completions,
      personEntries,
      accounts,
      sleepSessions,
      transactions,
    );

    const day15 = grid.find((d) => d.dateStr === '2026-11-15');
    expect(day15).toBeDefined();
    expect(day15?.todos).toHaveLength(1);
    expect(day15?.todos[0].title).toBe('Electricity Bill');
    expect(day15?.taskCompletionsCount).toBe(1);
    expect(day15?.paymentDueCount).toBe(1);
    expect(day15?.paymentsDue[0].personName).toBe('Rohan Sharma');
    expect(day15?.sleepSession?.quality).toBe(5);
    expect(day15?.transactions).toHaveLength(1);
  });
});

describe('buildWeekCalendarGrid', () => {
  it('builds a 7-day week starting on Monday containing anchor date', () => {
    // 2026-11-18 is Wednesday
    const week = buildWeekCalendarGrid('2026-11-18');
    expect(week).toHaveLength(7);
    expect(week[0].dateStr).toBe('2026-11-16'); // Monday
    expect(week[6].dateStr).toBe('2026-11-22'); // Sunday
  });
});

describe('computeMonthlyReport & transfer exclusion', () => {
  it('excludes transfers strictly from income, expense, and net savings', () => {
    const transactions: Transaction[] = [
      {
        id: 't-inc',
        type: 'income',
        accountId: 'acc-bank',
        toAccountId: null,
        categoryId: 'cat-salary',
        amount: 15000000, // ₹1,50,000
        note: 'Salary',
        date: '2026-11-01',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 't-exp',
        type: 'expense',
        accountId: 'acc-bank',
        toAccountId: null,
        categoryId: 'cat-rent',
        amount: 4000000, // ₹40,000
        note: 'Rent',
        date: '2026-11-05',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 't-trans',
        type: 'transfer',
        accountId: 'acc-bank',
        toAccountId: 'acc-cash',
        categoryId: null,
        amount: 2000000, // ₹20,000 transfer - MUST BE EXCLUDED!
        note: 'ATM cash withdrawal',
        date: '2026-11-10',
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 't-other-month',
        type: 'income',
        accountId: 'acc-bank',
        toAccountId: null,
        categoryId: null,
        amount: 5000000,
        note: 'Oct salary',
        date: '2026-10-31', // Different month
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const categories: Category[] = [
      { id: 'cat-salary', name: 'Salary', type: 'income', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
      { id: 'cat-rent', name: 'Housing & Rent', type: 'expense', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
    ];

    const report = computeMonthlyReport(
      2026,
      11,
      transactions,
      [],
      [],
      [],
      categories,
    );

    // Income is only salary (150000_00)
    expect(report.incomePaise).toBe(15000000);
    // Expense is only rent (40000_00); transfer is NOT an expense
    expect(report.expensePaise).toBe(4000000);
    // Net saved = income - expense = 110000_00
    expect(report.netSavingsPaise).toBe(11000000);

    // Category breakdown
    expect(report.topExpenseCategories).toHaveLength(1);
    expect(report.topExpenseCategories[0].categoryName).toBe('Housing & Rent');
    expect(report.topExpenseCategories[0].percentage).toBe(100);
  });

  it('computes net worth change from snapshots and reports null if insufficient snapshots', () => {
    const snapshots: NetWorthSnapshot[] = [
      { id: 'sn-1', date: '2026-11-01', netWorth: 100000000 }, // 10,00,000
      { id: 'sn-2', date: '2026-11-15', netWorth: 105000000 },
      { id: 'sn-3', date: '2026-11-30', netWorth: 112000000 }, // 11,20,000
    ];

    const report = computeMonthlyReport(2026, 11, [], [], [], [], [], snapshots);
    expect(report.netWorthChangePaise).toBe(12000000); // 1,12,000 - 1,00,000 = +12,000

    const reportNoSnaps = computeMonthlyReport(2026, 11, [], [], [], [], [], [snapshots[0]]);
    expect(reportNoSnaps.netWorthChangePaise).toBeNull();
  });

  it('computes task performance and vacation mode correctly', () => {
    const tasks: DailyTask[] = [
      {
        id: 'tk-gym',
        name: 'Gym Workout',
        type: 'boolean',
        targetAmount: null,
        unit: null,
        weekdays: null,
        important: true,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
      {
        id: 'tk-read',
        name: 'Read Book',
        type: 'boolean',
        targetAmount: null,
        unit: null,
        weekdays: null,
        important: false, // not important
        sortOrder: 1,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const completions: TaskCompletion[] = [
      {
        id: 'cp-1',
        taskId: 'tk-gym',
        logicalDay: '2026-11-01',
        value: 1,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const vacationDays: VacationDay[] = [
      { id: 'v-1', logicalDay: '2026-11-02' },
    ];

    const report = computeMonthlyReport(
      2026,
      11,
      [],
      tasks,
      completions,
      [],
      [],
      [],
      [],
      [],
      vacationDays,
    );

    expect(report.taskPerformance.best.length).toBeGreaterThan(0);
    expect(report.taskPerformance.best[0].taskId).toBe('tk-gym');
  });

  it('computes most postponed to-dos from postponement records', () => {
    const todos: Todo[] = [
      {
        id: 'td-taxes',
        title: 'File Income Tax Return',
        description: null,
        dueDate: '2026-11-20',
        dueTime: null,
        priority: 'high',
        completed: false,
        completedAt: null,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const postponements: TodoPostponement[] = [
      { id: 'p1', todoId: 'td-taxes', oldDate: '2026-11-05', newDate: '2026-11-10', createdAt: '2026-11-05T10:00:00Z', updatedAt: '', deletedAt: null },
      { id: 'p2', todoId: 'td-taxes', oldDate: '2026-11-10', newDate: '2026-11-15', createdAt: '2026-11-10T10:00:00Z', updatedAt: '', deletedAt: null },
      { id: 'p3', todoId: 'td-taxes', oldDate: '2026-11-15', newDate: '2026-11-20', createdAt: '2026-11-15T10:00:00Z', updatedAt: '', deletedAt: null },
    ];

    const report = computeMonthlyReport(2026, 11, [], [], [], [], [], [], todos, postponements);
    expect(report.mostPostponedTodos).toHaveLength(1);
    expect(report.mostPostponedTodos[0].title).toBe('File Income Tax Return');
    expect(report.mostPostponedTodos[0].count).toBe(3);
  });
});
