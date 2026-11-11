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

  // We check up to 365 days in the past
  for (let i = 0; i < 365; i++) {
    const y = curr.getFullYear();
    const m = String(curr.getMonth() + 1).padStart(2, '0');
    const d = String(curr.getDate()).padStart(2, '0');
    const dayStr = `${y}-${m}-${d}`;

    const isVacation = vacationDays.has(dayStr);
    if (isVacation && !task.important) {
      // Skipped during vacation mode, streak continues
      curr.setDate(curr.getDate() - 1);
      continue;
    }

    const scheduled = isTaskScheduledForDay(task, dayStr);
    if (!scheduled) {
      // Not scheduled, skip day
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
        // Today is not done yet, continue check from yesterday
        curr.setDate(curr.getDate() - 1);
        continue;
      }
      break;
    }

    curr.setDate(curr.getDate() - 1);
  }

  return streak;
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

