/**
 * Pure calculation logic for To-dos and Postponements.
 * No DB dependencies.
 */

import type { Todo, TodoPostponement } from '../db';
import { logicalDay, weekStart } from './dates';

export type TodoFilter = 'all' | 'today' | 'upcoming' | 'overdue' | 'completed';
export type TodoSortBy = 'dueDate' | 'priority' | 'created';
export type TodoGroupKey =
  | 'overdue'
  | 'today'
  | 'tomorrow'
  | 'thisWeek'
  | 'later'
  | 'noDate'
  | 'completed';

export interface GroupedTodos {
  overdue: Todo[];
  today: Todo[];
  tomorrow: Todo[];
  thisWeek: Todo[];
  later: Todo[];
  noDate: Todo[];
  completed: Todo[];
}

/**
 * Calculates tomorrow's logical day string (YYYY-MM-DD) from a base logical day.
 */
export function getLogicalTomorrow(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0);
  date.setDate(date.getDate() + 1);
  const nextY = date.getFullYear();
  const nextM = String(date.getMonth() + 1).padStart(2, '0');
  const nextD = String(date.getDate()).padStart(2, '0');
  return `${nextY}-${nextM}-${nextD}`;
}

/**
 * Calculates Sunday of the current logical week (YYYY-MM-DD).
 * Week starts Monday, so Sunday is weekStart + 6 days.
 */
export function getLogicalEndOfWeek(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  const refDate = new Date(y, m - 1, d, 12, 0, 0);
  const monStr = weekStart(refDate);
  const [my, mm, md] = monStr.split('-').map(Number);
  const sunDate = new Date(my, mm - 1, md, 12, 0, 0);
  sunDate.setDate(sunDate.getDate() + 6);
  const sunY = sunDate.getFullYear();
  const sunM = String(sunDate.getMonth() + 1).padStart(2, '0');
  const sunD = String(sunDate.getDate()).padStart(2, '0');
  return `${sunY}-${sunM}-${sunD}`;
}

/**
 * Categorize a todo into overdue, today, upcoming, or none.
 */
export function categorizeTodo(
  todo: Pick<Todo, 'completed' | 'dueDate'>,
  todayStr: string,
): 'overdue' | 'today' | 'upcoming' | 'none' {
  if (todo.completed || !todo.dueDate) return 'none';
  if (todo.dueDate < todayStr) return 'overdue';
  if (todo.dueDate === todayStr) return 'today';
  return 'upcoming';
}

/**
 * Determine the specific bucket / group for a todo.
 */
export function getTodoGroupKey(
  todo: Pick<Todo, 'completed' | 'dueDate'>,
  todayStr: string,
  tomorrowStr: string = getLogicalTomorrow(todayStr),
  endOfWeekStr: string = getLogicalEndOfWeek(todayStr),
): TodoGroupKey {
  if (todo.completed) return 'completed';
  if (!todo.dueDate) return 'noDate';
  if (todo.dueDate < todayStr) return 'overdue';
  if (todo.dueDate === todayStr) return 'today';
  if (todo.dueDate === tomorrowStr) return 'tomorrow';
  if (todo.dueDate <= endOfWeekStr) return 'thisWeek';
  return 'later';
}

/**
 * Group active and completed todos into collapsible categories.
 */
export function groupTodos(
  todos: Todo[],
  todayStr: string,
): GroupedTodos {
  const tomorrowStr = getLogicalTomorrow(todayStr);
  const endOfWeekStr = getLogicalEndOfWeek(todayStr);

  const groups: GroupedTodos = {
    overdue: [],
    today: [],
    tomorrow: [],
    thisWeek: [],
    later: [],
    noDate: [],
    completed: [],
  };

  for (const todo of todos) {
    if (todo.deletedAt) continue;
    const groupKey = getTodoGroupKey(todo, todayStr, tomorrowStr, endOfWeekStr);
    groups[groupKey].push(todo);
  }

  return groups;
}

/**
 * Priority weight helper: high (3) > medium (2) > low (1)
 */
function getPriorityWeight(priority: 'low' | 'medium' | 'high' | undefined): number {
  if (priority === 'high') return 3;
  if (priority === 'medium') return 2;
  return 1;
}

/**
 * Sort a list of todos based on selected criteria.
 */
export function sortTodos(
  todos: Todo[],
  sortBy: TodoSortBy,
): Todo[] {
  const result = [...todos];

  result.sort((a, b) => {
    if (sortBy === 'priority') {
      const pDiff = getPriorityWeight(b.priority) - getPriorityWeight(a.priority);
      if (pDiff !== 0) return pDiff;
      // Tie-break by due date ascending
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.title.localeCompare(b.title);
    }

    if (sortBy === 'created') {
      const aCreated = a.createdAt || '';
      const bCreated = b.createdAt || '';
      return bCreated.localeCompare(aCreated); // Newest first
    }

    // Default: 'dueDate'
    if (a.dueDate && b.dueDate) {
      const dateCmp = a.dueDate.localeCompare(b.dueDate);
      if (dateCmp !== 0) return dateCmp;
      const aTime = a.dueTime || '99:99';
      const bTime = b.dueTime || '99:99';
      return aTime.localeCompare(bTime);
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;

    return a.title.localeCompare(b.title);
  });

  return result;
}

/**
 * Filter todos based on SegmentedTabs filter and search query.
 */
export function filterTodosList(
  todos: Todo[],
  filter: TodoFilter,
  searchQuery: string,
  todayStr: string,
): Todo[] {
  const q = searchQuery.trim().toLowerCase();

  return todos.filter((t) => {
    if (t.deletedAt) return false;

    // Search query match
    if (q) {
      const titleMatch = t.title.toLowerCase().includes(q);
      const descMatch = (t.description || '').toLowerCase().includes(q);
      if (!titleMatch && !descMatch) return false;
    }

    // Tab filter match
    if (filter === 'completed') return t.completed;
    if (t.completed) return false; // Other tabs only show uncompleted

    if (filter === 'all') return true;

    const cat = categorizeTodo(t, todayStr);
    if (filter === 'overdue') return cat === 'overdue';
    if (filter === 'today') return cat === 'today';
    if (filter === 'upcoming') return cat === 'upcoming';

    return true;
  });
}

/**
 * Format relative due string for UI chips (e.g. "Today 5:00 PM", "Overdue 2d", "Tomorrow", "18 Nov").
 */
export function formatDueLabel(
  dueDate: string | null,
  dueTime: string | null,
  todayStr: string,
): { label: string; isOverdue: boolean } | null {
  if (!dueDate) return null;

  const tomorrowStr = getLogicalTomorrow(todayStr);
  const isOverdue = dueDate < todayStr;

  let timePart = '';
  if (dueTime) {
    const [hhStr, mmStr] = dueTime.split(':');
    const hh = parseInt(hhStr, 10);
    const mm = mmStr || '00';
    const ampm = hh >= 12 ? 'PM' : 'AM';
    const h12 = hh % 12 || 12;
    timePart = ` ${h12}:${mm} ${ampm}`;
  }

  if (isOverdue) {
    // Calculate days overdue
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const [dy, dm, dd] = dueDate.split('-').map(Number);
    const todayMs = new Date(ty, tm - 1, td).getTime();
    const dueMs = new Date(dy, dm - 1, dd).getTime();
    const diffDays = Math.max(1, Math.round((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
    return {
      label: `Overdue ${diffDays}d`,
      isOverdue: true,
    };
  }

  if (dueDate === todayStr) {
    return {
      label: timePart ? `Today${timePart}` : 'Today',
      isOverdue: false,
    };
  }

  if (dueDate === tomorrowStr) {
    return {
      label: timePart ? `Tomorrow${timePart}` : 'Tomorrow',
      isOverdue: false,
    };
  }

  // Other dates: e.g. "18 Nov"
  const parts = dueDate.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = parseInt(parts[1], 10) - 1;
  const dayNum = parseInt(parts[2], 10);
  const formatted = `${dayNum} ${months[mIdx] || ''}${timePart}`;

  return {
    label: formatted,
    isOverdue: false,
  };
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

export interface TodoStats {
  overdueCount: number;
  dueTodayCount: number;
  activeTotal: number;
  completedThisWeek: number;
  mostPostponed: { todo: Todo; count: number } | null;
}

/**
 * Compute summary statistics for header, StatRow, and aside.
 */
export function computeTodoStats(
  todos: Todo[],
  postponements: TodoPostponement[],
  todayStr: string,
): TodoStats {
  const activeTodos = todos.filter((t) => !t.deletedAt);
  const mondayStr = weekStart(new Date(todayStr + 'T12:00:00'));

  let overdueCount = 0;
  let dueTodayCount = 0;
  let activeTotal = 0;
  let completedThisWeek = 0;

  for (const t of activeTodos) {
    if (t.completed) {
      if (t.completedAt) {
        const completedDay = logicalDay(new Date(t.completedAt));
        if (completedDay >= mondayStr && completedDay <= todayStr) {
          completedThisWeek++;
        }
      }
    } else {
      activeTotal++;
      if (t.dueDate) {
        if (t.dueDate < todayStr) overdueCount++;
        else if (t.dueDate === todayStr) dueTodayCount++;
      }
    }
  }

  // Most postponed task
  const postCounts = new Map<string, number>();
  for (const p of postponements) {
    if (p.deletedAt) continue;
    postCounts.set(p.todoId, (postCounts.get(p.todoId) ?? 0) + 1);
  }

  let mostPostponed: { todo: Todo; count: number } | null = null;
  let maxCount = 0;

  for (const [todoId, count] of postCounts.entries()) {
    if (count > maxCount) {
      const match = activeTodos.find((t) => t.id === todoId);
      if (match) {
        maxCount = count;
        mostPostponed = { todo: match, count };
      }
    }
  }

  return {
    overdueCount,
    dueTodayCount,
    activeTotal,
    completedThisWeek,
    mostPostponed,
  };
}
