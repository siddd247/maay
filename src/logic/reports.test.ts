import { describe, it, expect } from 'vitest';
import { buildMonthCalendarGrid, computeMonthlyReport } from './reports';
import type { DailyTask, TaskCompletion, Todo, Transaction, SleepSession } from '../db';

describe('buildMonthCalendarGrid', () => {
  it('generates a 35-day grid starting on Monday', () => {
    const grid = buildMonthCalendarGrid(2024, 3, [], [], [], []);
    expect(grid).toHaveLength(35);
    // March 1, 2024 was Friday, so the week begins Monday Feb 26
    expect(grid[0].dateStr).toBe('2024-02-26');
  });

  it('correctly maps todos and completions into days', () => {
    const todos: Todo[] = [
      {
        id: '1',
        title: 'Call Accountant',
        description: null,
        dueDate: '2024-03-15',
        dueTime: null,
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
        id: 't1',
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
        id: 'c1',
        taskId: 't1',
        logicalDay: '2024-03-15',
        value: 1,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      },
    ];

    const grid = buildMonthCalendarGrid(2024, 3, todos, tasks, completions, ['2024-03-15']);
    const day15 = grid.find(d => d.dateStr === '2024-03-15');
    expect(day15).toBeDefined();
    expect(day15?.todos).toHaveLength(1);
    expect(day15?.taskCompletionsCount).toBe(1);
    expect(day15?.paymentDueCount).toBe(1);
  });
});

describe('computeMonthlyReport', () => {
  it('calculates monthly financial, tasks, and sleep aggregates', () => {
    const transactions: Transaction[] = [
      { id: '1', type: 'income', accountId: 'a', toAccountId: null, categoryId: null, amount: 100000_00, note: '', date: '2024-03-01', createdAt: '', updatedAt: '', deletedAt: null },
      { id: '2', type: 'expense', accountId: 'a', toAccountId: null, categoryId: null, amount: 40000_00, note: '', date: '2024-03-10', createdAt: '', updatedAt: '', deletedAt: null },
      { id: '3', type: 'expense', accountId: 'a', toAccountId: null, categoryId: null, amount: 20000_00, note: '', date: '2024-02-28', createdAt: '', updatedAt: '', deletedAt: null }, // previous month ignored
    ];

    const tasks: DailyTask[] = [
      { id: 't1', name: 'Meditate', type: 'boolean', targetAmount: null, unit: null, weekdays: null, important: false, sortOrder: 0, createdAt: '', updatedAt: '', deletedAt: null },
    ];

    const completions: TaskCompletion[] = [
      { id: 'c1', taskId: 't1', logicalDay: '2024-03-01', value: 1, completed: true, createdAt: '', updatedAt: '', deletedAt: null },
    ];

    const sleepSessions: SleepSession[] = [
      { id: 's1', bedtime: '2024-03-01T23:00:00Z', wakeTime: '2024-03-02T07:00:00Z', quality: 4, isNap: false, logicalDay: '2024-03-01', createdAt: '', updatedAt: '', deletedAt: null },
    ];

    const report = computeMonthlyReport(2024, 3, transactions, tasks, completions, sleepSessions);

    expect(report.incomePaise).toBe(100000_00);
    expect(report.expensePaise).toBe(40000_00);
    expect(report.netSavingsPaise).toBe(60000_00);
    expect(report.totalSleepHours).toBe(8);
    expect(report.averageSleepHours).toBe(8);
  });
});

