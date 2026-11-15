import { describe, it, expect } from 'vitest';
import type { Todo, TodoPostponement } from '../db';
import { logicalDay } from './dates';
import {
  categorizeTodo,
  getTodoGroupKey,
  groupTodos,
  sortTodos,
  filterTodosList,
  createPostponement,
  computeTodoStats,
  formatDueLabel,
  getLogicalTomorrow,
  getLogicalEndOfWeek,
} from './todos';

describe('todos pure logic', () => {
  const baseTodo: Todo = {
    id: 'td-1',
    title: 'Clean room',
    description: null,
    dueDate: '2026-11-15',
    dueTime: '17:00',
    priority: 'medium',
    completed: false,
    completedAt: null,
    createdAt: '2026-11-10T10:00:00Z',
    updatedAt: '2026-11-10T10:00:00Z',
    deletedAt: null,
  };

  describe('4 AM logical day & overdue calculation', () => {
    it('applies 4 AM boundary rule to determine logical day', () => {
      // 3:59 AM on 2026-11-16 is logically 2026-11-15
      const earlyMorning = new Date('2026-11-16T03:59:00');
      expect(logicalDay(earlyMorning)).toBe('2026-11-15');

      // 4:00 AM on 2026-11-16 is logically 2026-11-16
      const fourAm = new Date('2026-11-16T04:00:00');
      expect(logicalDay(fourAm)).toBe('2026-11-16');
    });

    it('treats a task due on 2026-11-15 as DUE TODAY before 4 AM on Nov 16, and OVERDUE after 4 AM', () => {
      const todo: Todo = { ...baseTodo, dueDate: '2026-11-15' };

      // At 3:59 AM on Nov 16, today is still 2026-11-15
      const beforeBoundary = logicalDay(new Date('2026-11-16T03:59:00'));
      expect(categorizeTodo(todo, beforeBoundary)).toBe('today');
      expect(getTodoGroupKey(todo, beforeBoundary)).toBe('today');

      // At 4:01 AM on Nov 16, today becomes 2026-11-16
      const afterBoundary = logicalDay(new Date('2026-11-16T04:01:00'));
      expect(categorizeTodo(todo, afterBoundary)).toBe('overdue');
      expect(getTodoGroupKey(todo, afterBoundary)).toBe('overdue');
    });

    it('returns "none" category for completed tasks or tasks without due dates', () => {
      expect(categorizeTodo({ completed: true, dueDate: '2026-11-01' }, '2026-11-15')).toBe('none');
      expect(categorizeTodo({ completed: false, dueDate: null }, '2026-11-15')).toBe('none');
    });
  });

  describe('grouping into 7 collapsible sections', () => {
    // Reference date: Wednesday, 2026-11-11
    const todayStr = '2026-11-11';
    const tomorrowStr = getLogicalTomorrow(todayStr); // 2026-11-12 (Thursday)
    const endOfWeekStr = getLogicalEndOfWeek(todayStr); // 2026-11-15 (Sunday)

    it('correctly calculates tomorrow and end of week (Sunday)', () => {
      expect(tomorrowStr).toBe('2026-11-12');
      expect(endOfWeekStr).toBe('2026-11-15');
    });

    it('groups todos into overdue, today, tomorrow, thisWeek, later, noDate, and completed', () => {
      const todos: Todo[] = [
        { ...baseTodo, id: 't-overdue', dueDate: '2026-11-09' }, // Overdue
        { ...baseTodo, id: 't-today', dueDate: '2026-11-11' }, // Today
        { ...baseTodo, id: 't-tomorrow', dueDate: '2026-11-12' }, // Tomorrow
        { ...baseTodo, id: 't-thisweek', dueDate: '2026-11-14' }, // Saturday (This week)
        { ...baseTodo, id: 't-later', dueDate: '2026-11-20' }, // Next week (Later)
        { ...baseTodo, id: 't-nodate', dueDate: null }, // No date
        { ...baseTodo, id: 't-completed', completed: true, dueDate: '2026-11-05' }, // Completed
        { ...baseTodo, id: 't-deleted', deletedAt: '2026-11-10T00:00:00Z' }, // Deleted (ignored)
      ];

      const groups = groupTodos(todos, todayStr);

      expect(groups.overdue.map((t) => t.id)).toEqual(['t-overdue']);
      expect(groups.today.map((t) => t.id)).toEqual(['t-today']);
      expect(groups.tomorrow.map((t) => t.id)).toEqual(['t-tomorrow']);
      expect(groups.thisWeek.map((t) => t.id)).toEqual(['t-thisweek']);
      expect(groups.later.map((t) => t.id)).toEqual(['t-later']);
      expect(groups.noDate.map((t) => t.id)).toEqual(['t-nodate']);
      expect(groups.completed.map((t) => t.id)).toEqual(['t-completed']);
    });
  });

  describe('postponement logging', () => {
    it('creates a postponement representation with old and new date', () => {
      const p = createPostponement('todo-123', '2026-11-15', '2026-11-16');
      expect(p).toEqual({
        todoId: 'todo-123',
        oldDate: '2026-11-15',
        newDate: '2026-11-16',
      });
    });
  });

  describe('sorting', () => {
    it('sorts by priority (high > medium > low)', () => {
      const list: Todo[] = [
        { ...baseTodo, id: '1', priority: 'low', title: 'A' },
        { ...baseTodo, id: '2', priority: 'high', title: 'B' },
        { ...baseTodo, id: '3', priority: 'medium', title: 'C' },
      ];
      const sorted = sortTodos(list, 'priority');
      expect(sorted.map((t) => t.id)).toEqual(['2', '3', '1']);
    });

    it('sorts by dueDate (earliest first, null last)', () => {
      const list: Todo[] = [
        { ...baseTodo, id: '1', dueDate: '2026-11-18', dueTime: '10:00' },
        { ...baseTodo, id: '2', dueDate: null },
        { ...baseTodo, id: '3', dueDate: '2026-11-12', dueTime: '15:00' },
        { ...baseTodo, id: '4', dueDate: '2026-11-12', dueTime: '09:00' },
      ];
      const sorted = sortTodos(list, 'dueDate');
      expect(sorted.map((t) => t.id)).toEqual(['4', '3', '1', '2']);
    });

    it('sorts by created (newest first)', () => {
      const list: Todo[] = [
        { ...baseTodo, id: '1', createdAt: '2026-11-01T00:00:00Z' },
        { ...baseTodo, id: '2', createdAt: '2026-11-10T00:00:00Z' },
        { ...baseTodo, id: '3', createdAt: '2026-11-05T00:00:00Z' },
      ];
      const sorted = sortTodos(list, 'created');
      expect(sorted.map((t) => t.id)).toEqual(['2', '3', '1']);
    });
  });

  describe('filtering and search', () => {
    const todayStr = '2026-11-15';
    const sampleTodos: Todo[] = [
      { ...baseTodo, id: '1', title: 'Pay electric bill', dueDate: '2026-11-15' }, // Today
      { ...baseTodo, id: '2', title: 'Buy water filter', dueDate: '2026-11-10' }, // Overdue
      { ...baseTodo, id: '3', title: 'Book dentist appointment', dueDate: '2026-11-20' }, // Upcoming
      { ...baseTodo, id: '4', title: 'Finished taxes', completed: true, dueDate: '2026-11-14' }, // Completed
    ];

    it('filters by tab', () => {
      expect(filterTodosList(sampleTodos, 'today', '', todayStr).map((t) => t.id)).toEqual(['1']);
      expect(filterTodosList(sampleTodos, 'overdue', '', todayStr).map((t) => t.id)).toEqual(['2']);
      expect(filterTodosList(sampleTodos, 'upcoming', '', todayStr).map((t) => t.id)).toEqual(['3']);
      expect(filterTodosList(sampleTodos, 'completed', '', todayStr).map((t) => t.id)).toEqual(['4']);
    });

    it('filters by search text', () => {
      const res = filterTodosList(sampleTodos, 'all', 'dentist', todayStr);
      expect(res.map((t) => t.id)).toEqual(['3']);
    });
  });

  describe('formatDueLabel', () => {
    const todayStr = '2026-11-15';

    it('formats today with or without time', () => {
      expect(formatDueLabel('2026-11-15', null, todayStr)).toEqual({ label: 'Today', isOverdue: false });
      expect(formatDueLabel('2026-11-15', '17:00', todayStr)).toEqual({
        label: 'Today 5:00 PM',
        isOverdue: false,
      });
    });

    it('formats tomorrow with or without time', () => {
      expect(formatDueLabel('2026-11-16', null, todayStr)).toEqual({ label: 'Tomorrow', isOverdue: false });
      expect(formatDueLabel('2026-11-16', '09:30', todayStr)).toEqual({
        label: 'Tomorrow 9:30 AM',
        isOverdue: false,
      });
    });

    it('formats overdue with day count and isOverdue flag', () => {
      expect(formatDueLabel('2026-11-13', null, todayStr)).toEqual({
        label: 'Overdue 2d',
        isOverdue: true,
      });
    });

    it('formats upcoming dates', () => {
      expect(formatDueLabel('2026-11-25', null, todayStr)).toEqual({
        label: '25 Nov',
        isOverdue: false,
      });
    });
  });

  describe('computeTodoStats', () => {
    it('computes overdue, due today, active total, completed this week, and most postponed', () => {
      const todayStr = '2026-11-15'; // Sunday
      const todos: Todo[] = [
        { ...baseTodo, id: '1', dueDate: '2026-11-10', completed: false }, // Overdue
        { ...baseTodo, id: '2', dueDate: '2026-11-15', completed: false }, // Today
        { ...baseTodo, id: '3', dueDate: null, completed: false }, // Active, no date
        { ...baseTodo, id: '4', completed: true, completedAt: '2026-11-12T10:00:00Z' }, // Completed this week
      ];
      const postponements: TodoPostponement[] = [
        { id: 'p1', todoId: '1', oldDate: '2026-11-08', newDate: '2026-11-09', createdAt: '', updatedAt: '', deletedAt: null },
        { id: 'p2', todoId: '1', oldDate: '2026-11-09', newDate: '2026-11-10', createdAt: '', updatedAt: '', deletedAt: null },
        { id: 'p3', todoId: '2', oldDate: '2026-11-14', newDate: '2026-11-15', createdAt: '', updatedAt: '', deletedAt: null },
      ];

      const stats = computeTodoStats(todos, postponements, todayStr);
      expect(stats.overdueCount).toBe(1);
      expect(stats.dueTodayCount).toBe(1);
      expect(stats.activeTotal).toBe(3);
      expect(stats.completedThisWeek).toBe(1);
      expect(stats.mostPostponed?.todo.id).toBe('1');
      expect(stats.mostPostponed?.count).toBe(2);
    });
  });
});
