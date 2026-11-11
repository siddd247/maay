import { describe, it, expect } from 'vitest';
import {
  isTaskScheduledForDay,
  isTaskCompletedOnDay,
  getDailyTasksStatus,
  computeTaskStreak,
  categorizeTodo,
  filterTodos,
  createPostponement,
} from './tasks';
import type { DailyTask, TaskCompletion, Todo } from '../db';

describe('isTaskScheduledForDay', () => {
  it('returns true for everyday tasks (null or empty weekdays)', () => {
    expect(isTaskScheduledForDay({ weekdays: null }, '2024-03-15')).toBe(true);
    expect(isTaskScheduledForDay({ weekdays: [] }, '2024-03-15')).toBe(true);
  });

  it('correctly handles specific weekdays (1=Mon..7=Sun)', () => {
    // 2024-03-15 is Friday (5)
    expect(isTaskScheduledForDay({ weekdays: [5] }, '2024-03-15')).toBe(true);
    expect(isTaskScheduledForDay({ weekdays: [1, 2, 3] }, '2024-03-15')).toBe(false);

    // 2024-03-17 is Sunday (7)
    expect(isTaskScheduledForDay({ weekdays: [7] }, '2024-03-17')).toBe(true);
    expect(isTaskScheduledForDay({ weekdays: [1, 2, 3, 4, 5, 6] }, '2024-03-17')).toBe(false);
  });
});

describe('isTaskCompletedOnDay', () => {
  const boolTask: Pick<DailyTask, 'id' | 'type' | 'targetAmount'> = {
    id: 't1',
    type: 'boolean',
    targetAmount: null,
  };
  const amountTask: Pick<DailyTask, 'id' | 'type' | 'targetAmount'> = {
    id: 't2',
    type: 'amount',
    targetAmount: 45,
  };

  it('handles boolean task', () => {
    expect(isTaskCompletedOnDay(boolTask, undefined)).toBe(false);
    expect(isTaskCompletedOnDay(boolTask, { completed: false, value: 0 })).toBe(false);
    expect(isTaskCompletedOnDay(boolTask, { completed: true, value: 1 })).toBe(true);
  });

  it('handles amount-based task', () => {
    expect(isTaskCompletedOnDay(amountTask, { completed: false, value: 30 })).toBe(false);
    expect(isTaskCompletedOnDay(amountTask, { completed: false, value: 45 })).toBe(true);
    expect(isTaskCompletedOnDay(amountTask, { completed: false, value: 60 })).toBe(true);
    // manual completion flag overrides value
    expect(isTaskCompletedOnDay(amountTask, { completed: true, value: 10 })).toBe(true);
  });
});

describe('getDailyTasksStatus', () => {
  const baseTask: DailyTask = {
    id: 't1',
    name: 'Read Book',
    type: 'amount',
    targetAmount: 30,
    unit: 'mins',
    weekdays: null,
    important: false,
    sortOrder: 0,
    createdAt: '',
    updatedAt: '',
    deletedAt: null,
  };

  const impTask: DailyTask = {
    ...baseTask,
    id: 't2',
    name: 'Medicine',
    important: true,
  };

  it('filters out non-important tasks in vacation mode', () => {
    const tasks = [baseTask, impTask];
    const status = getDailyTasksStatus(tasks, [], '2024-03-15', true);
    expect(status).toHaveLength(1);
    expect(status[0].task.id).toBe('t2');
  });

  it('includes all scheduled tasks in normal mode', () => {
    const tasks = [baseTask, impTask];
    const status = getDailyTasksStatus(tasks, [], '2024-03-15', false);
    expect(status).toHaveLength(2);
  });
});

describe('computeTaskStreak', () => {
  const task: DailyTask = {
    id: 't1',
    name: 'Workout',
    type: 'boolean',
    targetAmount: null,
    unit: null,
    weekdays: null, // everyday
    important: false,
    sortOrder: 0,
    createdAt: '',
    updatedAt: '',
    deletedAt: null,
  };

  it('computes basic consecutive streak', () => {
    const completions: Pick<TaskCompletion, 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[] = [
      { logicalDay: '2024-03-15', completed: true, value: 1, deletedAt: null },
      { logicalDay: '2024-03-14', completed: true, value: 1, deletedAt: null },
      { logicalDay: '2024-03-13', completed: true, value: 1, deletedAt: null },
      { logicalDay: '2024-03-11', completed: true, value: 1, deletedAt: null }, // gap on 12th
    ];

    const streak = computeTaskStreak(task, completions, '2024-03-15', new Set());
    expect(streak).toBe(3);
  });

  it('does not break streak if today is not yet done', () => {
    const completions: Pick<TaskCompletion, 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[] = [
      { logicalDay: '2024-03-14', completed: true, value: 1, deletedAt: null },
      { logicalDay: '2024-03-13', completed: true, value: 1, deletedAt: null },
    ];

    // Today is 15th, not yet done
    const streak = computeTaskStreak(task, completions, '2024-03-15', new Set());
    expect(streak).toBe(2);
  });

  it('skips vacation days without breaking streak', () => {
    const completions: Pick<TaskCompletion, 'logicalDay' | 'completed' | 'value' | 'deletedAt'>[] = [
      { logicalDay: '2024-03-15', completed: true, value: 1, deletedAt: null },
      // 2024-03-14 was vacation
      { logicalDay: '2024-03-13', completed: true, value: 1, deletedAt: null },
    ];
    const vacationDays = new Set(['2024-03-14']);

    const streak = computeTaskStreak(task, completions, '2024-03-15', vacationDays);
    expect(streak).toBe(2);
  });
});

describe('To-dos logic', () => {
  const baseTodo: Todo = {
    id: 'td1',
    title: 'Pay Electricity Bill',
    description: null,
    dueDate: '2024-03-15',
    dueTime: null,
    priority: 'high',
    completed: false,
    completedAt: null,
    createdAt: '',
    updatedAt: '',
    deletedAt: null,
  };

  it('categorizes todos correctly', () => {
    expect(categorizeTodo({ ...baseTodo, dueDate: '2024-03-14' }, '2024-03-15')).toBe('overdue');
    expect(categorizeTodo({ ...baseTodo, dueDate: '2024-03-15' }, '2024-03-15')).toBe('today');
    expect(categorizeTodo({ ...baseTodo, dueDate: '2024-03-16' }, '2024-03-15')).toBe('upcoming');
    expect(categorizeTodo({ ...baseTodo, completed: true }, '2024-03-15')).toBe('none');
  });

  it('filters todos', () => {
    const todos: Todo[] = [
      { ...baseTodo, id: '1', dueDate: '2024-03-14' }, // overdue
      { ...baseTodo, id: '2', dueDate: '2024-03-15' }, // today
      { ...baseTodo, id: '3', dueDate: '2024-03-18' }, // upcoming
      { ...baseTodo, id: '4', completed: true },       // completed
    ];

    expect(filterTodos(todos, 'overdue', '2024-03-15')).toHaveLength(1);
    expect(filterTodos(todos, 'today', '2024-03-15')).toHaveLength(1);
    expect(filterTodos(todos, 'upcoming', '2024-03-15')).toHaveLength(1);
    expect(filterTodos(todos, 'completed', '2024-03-15')).toHaveLength(1);
    expect(filterTodos(todos, 'all', '2024-03-15')).toHaveLength(3); // excludes completed in 'all' active
  });

  it('creates postponement', () => {
    const p = createPostponement('td1', '2024-03-15', '2024-03-17');
    expect(p.todoId).toBe('td1');
    expect(p.oldDate).toBe('2024-03-15');
    expect(p.newDate).toBe('2024-03-17');
  });
});

