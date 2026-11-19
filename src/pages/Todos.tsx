import { useState, useMemo, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import {
  Plus,
  Check,
  Search,
  Calendar,
  Bell,
  X,
  Edit2,
  Trash2,
  RotateCw,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { db, type Todo, type TodoPostponement } from '../db';
import { logicalDay } from '../logic/dates';
import {
  groupTodos,
  sortTodos,
  filterTodosList,
  createPostponement,
  computeTodoStats,
  formatDueLabel,
  getLogicalTomorrow,
  type TodoFilter,
  type TodoSortBy,
  type TodoGroupKey,
} from '../logic/todos';
import {
  PageShell,
  PageHeader,
  StatRow,
  StatCard,
  SegmentedTabs,
  Sheet,
  EmptyState,
  PageSkeletonFallback,
} from '../components/ui';
import { listItemVariants, SPRINGS } from '../lib/motion';
import TodoForm from '../components/todos/TodoForm';
import styles from './todos/todos.module.css';

/* ── Demo Dataset for VITE_DEMO=1 ── */
function generateDemoData(todayStr: string): { todos: Todo[]; postponements: TodoPostponement[] } {
  const tomorrowStr = getLogicalTomorrow(todayStr);

  const [y, m, d] = todayStr.split('-').map(Number);
  const overdueDate = new Date(y, m - 1, d - 2, 12);
  const overdueStr = `${overdueDate.getFullYear()}-${String(overdueDate.getMonth() + 1).padStart(2, '0')}-${String(overdueDate.getDate()).padStart(2, '0')}`;

  const thisWeekDate = new Date(y, m - 1, d + 3, 12);
  const thisWeekStr = `${thisWeekDate.getFullYear()}-${String(thisWeekDate.getMonth() + 1).padStart(2, '0')}-${String(thisWeekDate.getDate()).padStart(2, '0')}`;

  const laterDate = new Date(y, m - 1, d + 12, 12);
  const laterStr = `${laterDate.getFullYear()}-${String(laterDate.getMonth() + 1).padStart(2, '0')}-${String(laterDate.getDate()).padStart(2, '0')}`;

  const todos: Todo[] = [
    {
      id: 'demo-td-1',
      title: 'Pay electricity bill',
      description: 'Monthly BESCOM utility bill before late fee',
      dueDate: todayStr,
      dueTime: '17:00',
      priority: 'high',
      reminder: '1h',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-10T09:00:00Z',
      updatedAt: '2026-11-10T09:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-2',
      title: 'Call dentist for routine checkup',
      description: 'Dr. Sharma clinic at Indiranagar',
      dueDate: todayStr,
      dueTime: '14:00',
      priority: 'medium',
      reminder: 'at_time',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-11T11:00:00Z',
      updatedAt: '2026-11-11T11:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-3',
      title: 'Pick up medical prescription',
      description: 'Apollo Pharmacy order #4492',
      dueDate: todayStr,
      dueTime: null,
      priority: 'low',
      reminder: 'none',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-12T14:00:00Z',
      updatedAt: '2026-11-12T14:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-4',
      title: 'Renew gym membership',
      description: 'Annual Cult fit pass renewal',
      dueDate: overdueStr,
      dueTime: '10:00',
      priority: 'high',
      reminder: '1d',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-01T10:00:00Z',
      updatedAt: '2026-11-12T10:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-5',
      title: 'Renew domain name',
      description: 'antigravity-app.dev on Cloudflare Registrar',
      dueDate: tomorrowStr,
      dueTime: '11:00',
      priority: 'medium',
      reminder: 'none',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-08T15:00:00Z',
      updatedAt: '2026-11-08T15:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-6',
      title: 'Prepare presentation outline',
      description: 'Quarterly review slides for team meeting',
      dueDate: tomorrowStr,
      dueTime: '16:00',
      priority: 'medium',
      reminder: '15m',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-09T08:00:00Z',
      updatedAt: '2026-11-09T08:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-7',
      title: 'Car service appointment',
      description: '30,000 km regular service at Hyundai HSR',
      dueDate: thisWeekStr,
      dueTime: '09:30',
      priority: 'medium',
      reminder: '1d',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-05T12:00:00Z',
      updatedAt: '2026-11-08T12:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-8',
      title: 'Plan year-end travel itinerary',
      description: 'Flight tickets and hotel bookings for Himachal',
      dueDate: laterStr,
      dueTime: null,
      priority: 'low',
      reminder: 'none',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-02T18:00:00Z',
      updatedAt: '2026-11-02T18:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-9',
      title: 'Read Clean Architecture chapter 4',
      description: 'Notes on dependency inversion principle',
      dueDate: null,
      dueTime: null,
      priority: 'low',
      reminder: 'none',
      completed: false,
      completedAt: null,
      createdAt: '2026-11-03T16:00:00Z',
      updatedAt: '2026-11-03T16:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-td-10',
      title: 'Order printer paper & toner',
      description: 'A4 75gsm ream',
      dueDate: todayStr,
      dueTime: null,
      priority: 'low',
      reminder: 'none',
      completed: true,
      completedAt: `${todayStr}T11:30:00Z`,
      createdAt: '2026-11-13T10:00:00Z',
      updatedAt: `${todayStr}T11:30:00Z`,
      deletedAt: null,
    },
    {
      id: 'demo-td-11',
      title: 'Send weekly project status',
      description: 'Recap of completed sprint items',
      dueDate: todayStr,
      dueTime: null,
      priority: 'medium',
      reminder: 'none',
      completed: true,
      completedAt: `${todayStr}T12:15:00Z`,
      createdAt: '2026-11-14T09:00:00Z',
      updatedAt: `${todayStr}T12:15:00Z`,
      deletedAt: null,
    },
  ];

  const postponements: TodoPostponement[] = [
    {
      id: 'demo-p-1',
      todoId: 'demo-td-4',
      oldDate: '2026-11-08',
      newDate: '2026-11-11',
      createdAt: '2026-11-08T18:30:00Z',
      updatedAt: '2026-11-08T18:30:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-p-2',
      todoId: 'demo-td-4',
      oldDate: '2026-11-11',
      newDate: overdueStr,
      createdAt: '2026-11-11T20:00:00Z',
      updatedAt: '2026-11-11T20:00:00Z',
      deletedAt: null,
    },
    {
      id: 'demo-p-3',
      todoId: 'demo-td-7',
      oldDate: '2026-11-07',
      newDate: thisWeekStr,
      createdAt: '2026-11-07T14:15:00Z',
      updatedAt: '2026-11-07T14:15:00Z',
      deletedAt: null,
    },
  ];

  return { todos, postponements };
}

export default function TodosPage() {
  const [searchParams] = useSearchParams();
  const todayStr = useMemo(() => logicalDay(), []);

  // Filter, Sort & Search States
  const [filter, setFilter] = useState<TodoFilter>('all');
  const [sortBy, setSortBy] = useState<TodoSortBy>('dueDate');
  const [searchQuery, setSearchQuery] = useState('');

  // Selection & Sheet States
  const [selectedTodoId, setSelectedTodoId] = useState<string | null>(null);
  const [showSheet, setShowSheet] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);

  // Quick-Add Bar States
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDateOption, setQuickDateOption] = useState<'none' | 'today' | 'tomorrow' | 'custom'>('none');
  const [quickCustomDate, setQuickCustomDate] = useState('');
  const [quickPriority, setQuickPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const datePickerInputRef = useRef<HTMLInputElement>(null);

  // Postpone Popover State
  const [postponeMenuTodoId, setPostponeMenuTodoId] = useState<string | null>(null);

  // Collapsible Groups State (Completed is collapsed by default)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<TodoGroupKey, boolean>>({
    overdue: false,
    today: false,
    tomorrow: false,
    thisWeek: false,
    later: false,
    noDate: false,
    completed: true,
  });

  // Undo Toast State
  const [deletedTodo, setDeletedTodo] = useState<Todo | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Live DB Queries
  const rawTodosQuery = useLiveQuery(() => db.todos.filter((t) => !t.deletedAt).toArray(), []);
  const rawPostponementsQuery = useLiveQuery(() => db.todoPostponements.filter((p) => !p.deletedAt).toArray(), []);

  const isLoaded = rawTodosQuery !== undefined;

  const rawTodos = rawTodosQuery ?? [];
  const rawPostponements = rawPostponementsQuery ?? [];

  // Demo mode check
  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') &&
    rawTodos.length === 0;

  const demoData = useMemo(() => generateDemoData(todayStr), [todayStr]);

  const todos: Todo[] = useMemo(() => {
    if (isDemoMode) return demoData.todos;
    return rawTodos;
  }, [isDemoMode, demoData.todos, rawTodos]);

  const postponements: TodoPostponement[] = useMemo(() => {
    if (isDemoMode) return demoData.postponements;
    return rawPostponements;
  }, [isDemoMode, demoData.postponements, rawPostponements]);

  // Postponements Map: todoId -> list of postponements
  const postponementMap = useMemo(() => {
    const map = new Map<string, TodoPostponement[]>();
    for (const p of postponements) {
      if (p.deletedAt) continue;
      const list = map.get(p.todoId) ?? [];
      list.push(p);
      map.set(p.todoId, list);
    }
    return map;
  }, [postponements]);

  // Overall Stats
  const stats = useMemo(() => {
    return computeTodoStats(todos, postponements, todayStr);
  }, [todos, postponements, todayStr]);

  // Derived Header Subtitle
  const headerSubtitle = useMemo(() => {
    if (stats.dueTodayCount > 0 && stats.overdueCount > 0) {
      return `${stats.dueTodayCount} due today · ${stats.overdueCount} overdue`;
    }
    if (stats.dueTodayCount > 0) {
      return `${stats.dueTodayCount} due today`;
    }
    if (stats.overdueCount > 0) {
      return `${stats.overdueCount} overdue`;
    }
    return stats.activeTotal > 0 ? `All caught up · ${stats.activeTotal} active` : 'No tasks due';
  }, [stats]);

  // Filtered Todos
  const filteredTodos = useMemo(() => {
    return filterTodosList(todos, filter, searchQuery, todayStr);
  }, [todos, filter, searchQuery, todayStr]);

  // Grouped and Sorted Todos
  const groupedTodos = useMemo(() => {
    const rawGroups = groupTodos(filteredTodos, todayStr);
    return {
      overdue: sortTodos(rawGroups.overdue, sortBy),
      today: sortTodos(rawGroups.today, sortBy),
      tomorrow: sortTodos(rawGroups.tomorrow, sortBy),
      thisWeek: sortTodos(rawGroups.thisWeek, sortBy),
      later: sortTodos(rawGroups.later, sortBy),
      noDate: sortTodos(rawGroups.noDate, sortBy),
      completed: sortTodos(rawGroups.completed, sortBy),
    };
  }, [filteredTodos, todayStr, sortBy]);

  // Selected Todo
  const selectedTodo = useMemo(() => {
    if (!selectedTodoId) return null;
    return todos.find((t) => t.id === selectedTodoId && !t.deletedAt) ?? null;
  }, [todos, selectedTodoId]);

  // Selected Todo Postponement History
  const selectedPostponements = useMemo(() => {
    if (!selectedTodo) return [];
    const list = postponementMap.get(selectedTodo.id) ?? [];
    return [...list].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [selectedTodo, postponementMap]);

  // Upcoming items for unselected aside view
  const upcomingAsideItems = useMemo(() => {
    const active = todos.filter((t) => !t.completed && !t.deletedAt && t.dueDate && t.dueDate >= todayStr);
    return sortTodos(active, 'dueDate').slice(0, 3);
  }, [todos, todayStr]);

  // Toggle Collapse Group
  const toggleGroup = (key: TodoGroupKey) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Actions
  const handleToggleComplete = async (todo: Todo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isDemoMode) return;

    const now = new Date().toISOString();
    const nextCompleted = !todo.completed;
    await db.todos.update(todo.id, {
      completed: nextCompleted,
      completedAt: nextCompleted ? now : null,
      updatedAt: now,
    });
  };

  const handleDelete = async (todo: Todo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isDemoMode) return;

    const now = new Date().toISOString();
    await db.todos.update(todo.id, { deletedAt: now, updatedAt: now });

    if (selectedTodoId === todo.id) {
      setSelectedTodoId(null);
    }

    // Set up undo toast
    setDeletedTodo(todo);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedTodo(null);
    }, 5000);
  };

  const handleUndoDelete = async () => {
    if (!deletedTodo || isDemoMode) return;
    const now = new Date().toISOString();
    await db.todos.update(deletedTodo.id, { deletedAt: null, updatedAt: now });
    setDeletedTodo(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  // Quick Postpone
  const handlePostpone = async (todo: Todo, daysAhead: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPostponeMenuTodoId(null);
    if (isDemoMode) return;

    const [y, m, d] = todayStr.split('-').map(Number);
    const target = new Date(y, m - 1, d + daysAhead, 12);
    const newDueDate = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;

    const now = new Date().toISOString();
    const postRecord = createPostponement(todo.id, todo.dueDate, newDueDate);

    await db.todoPostponements.add({
      id: uuidv4(),
      ...postRecord,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    await db.todos.update(todo.id, {
      dueDate: newDueDate,
      updatedAt: now,
    });
  };

  // Quick Add submit
  const handleQuickAdd = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || isDemoMode) return;

    let finalDueDate: string | null = null;
    if (quickDateOption === 'today') {
      finalDueDate = todayStr;
    } else if (quickDateOption === 'tomorrow') {
      finalDueDate = getLogicalTomorrow(todayStr);
    } else if (quickDateOption === 'custom' && quickCustomDate) {
      finalDueDate = quickCustomDate;
    }

    const now = new Date().toISOString();
    const newTodo: Todo = {
      id: uuidv4(),
      title: trimmed,
      description: null,
      dueDate: finalDueDate,
      dueTime: null,
      priority: quickPriority,
      reminder: null,
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await db.todos.add(newTodo);

    // Reset quick input
    setQuickTitle('');
    setQuickDateOption('none');
    setQuickCustomDate('');
  };

  // Close postpone menu on outside click
  useEffect(() => {
    const handleDocumentClick = () => {
      setPostponeMenuTodoId(null);
    };
    if (postponeMenuTodoId) {
      window.addEventListener('click', handleDocumentClick);
      return () => window.removeEventListener('click', handleDocumentClick);
    }
  }, [postponeMenuTodoId]);

  // Clean up undo timer
  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  /* ── Contextual Aside (4 Cols) ── */
  const asideContent = selectedTodo ? (
    <div className={styles.asideCard}>
      <div className={styles.asideHeader}>
        <h3 className={styles.asideTitle}>To-do Details</h3>
        <button
          type="button"
          className={styles.asideCloseBtn}
          onClick={() => setSelectedTodoId(null)}
          aria-label="Close details"
        >
          <X size={16} />
        </button>
      </div>

      {/* Inline Editable Title */}
      <div className={styles.asideFieldRow}>
        <span className={styles.asideFieldLabel}>Title</span>
        <input
          className={styles.asideInlineTitle}
          value={selectedTodo.title}
          onChange={async (e) => {
            const nextTitle = e.target.value;
            if (!isDemoMode) {
              await db.todos.update(selectedTodo.id, {
                title: nextTitle,
                updatedAt: new Date().toISOString(),
              });
            }
          }}
          placeholder="To-do title"
        />
      </div>

      {/* Inline Editable Notes */}
      <div className={styles.asideFieldRow}>
        <span className={styles.asideFieldLabel}>Notes</span>
        <textarea
          className={styles.asideInlineNotes}
          value={selectedTodo.description ?? ''}
          onChange={async (e) => {
            const nextDesc = e.target.value;
            if (!isDemoMode) {
              await db.todos.update(selectedTodo.id, {
                description: nextDesc || null,
                updatedAt: new Date().toISOString(),
              });
            }
          }}
          placeholder="Add notes or details..."
        />
      </div>

      {/* Metadata Chips */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div className={styles.unselectedStatBox}>
          <span className={styles.unselectedStatLabel}>Due Date</span>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>
            {selectedTodo.dueDate ? selectedTodo.dueDate : 'No date'}
          </span>
        </div>

        <div className={styles.unselectedStatBox}>
          <span className={styles.unselectedStatLabel}>Priority</span>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)', textTransform: 'capitalize' }}>
            {selectedTodo.priority}
          </span>
        </div>
      </div>

      {selectedTodo.dueTime && (
        <div className={styles.unselectedStatBox}>
          <span className={styles.unselectedStatLabel}>Time</span>
          <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>
            {selectedTodo.dueTime}
          </span>
        </div>
      )}

      {/* Postponement History */}
      <div className={styles.postponeHistoryWrap}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-charcoal)' }}>
            Postponement History
          </span>
          <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
            {selectedPostponements.length} {selectedPostponements.length === 1 ? 'time' : 'times'}
          </span>
        </div>

        {selectedPostponements.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', fontStyle: 'italic', padding: '4px 0' }}>
            Never postponed
          </div>
        ) : (
          <div className={styles.postponeHistoryList}>
            {selectedPostponements.map((p) => (
              <div key={p.id} className={styles.postponeHistoryItem}>
                <div>
                  <span>{p.oldDate || 'No date'}</span>
                  <span className={styles.postponeArrow}>→</span>
                  <strong>{p.newDate || 'No date'}</strong>
                </div>
                <span style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                  {p.createdAt ? p.createdAt.slice(0, 10) : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
        <button
          type="button"
          onClick={(e) => handleToggleComplete(selectedTodo, e)}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: 'var(--r-md)',
            background: selectedTodo.completed ? 'var(--color-cream)' : 'var(--color-charcoal)',
            color: selectedTodo.completed ? 'var(--color-charcoal)' : '#ffffff',
            border: 'none',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          {selectedTodo.completed ? 'Mark Incomplete' : 'Complete'}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditingTodo(selectedTodo);
            setShowSheet(true);
          }}
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--r-md)',
            background: 'var(--color-cream)',
            color: 'var(--color-charcoal)',
            border: 'none',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={(e) => handleDelete(selectedTodo, e)}
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--r-md)',
            background: 'rgba(186, 50, 40, 0.08)',
            color: '#BA3228',
            border: 'none',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Delete
        </button>
      </div>
    </div>
  ) : (
    /* Fallback Aside: This Week Mini Stats & Upcoming */
    <div className={styles.asideCard}>
      <h3 className={styles.asideTitle}>This Week</h3>

      <div className={styles.unselectedStatsGrid}>
        <div className={styles.unselectedStatBox}>
          <span className={styles.unselectedStatLabel}>Completed</span>
          <span className={styles.unselectedStatVal}>{stats.completedThisWeek}</span>
        </div>
        <div className={styles.unselectedStatBox}>
          <span className={styles.unselectedStatLabel}>Most Postponed</span>
          <span
            className={styles.unselectedStatVal}
            style={{ fontSize: 13, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}
            title={stats.mostPostponed ? `${stats.mostPostponed.todo.title} (${stats.mostPostponed.count}x)` : undefined}
          >
            {stats.mostPostponed ? `${stats.mostPostponed.count}x` : '-'}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-charcoal)' }}>
          Next Upcoming
        </span>

        {upcomingAsideItems.length === 0 ? (
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
            No upcoming tasks scheduled
          </div>
        ) : (
          <div className={styles.miniUpcomingList}>
            {upcomingAsideItems.map((item) => {
              const dueInfo = formatDueLabel(item.dueDate, item.dueTime, todayStr);
              return (
                <div
                  key={item.id}
                  className={styles.miniUpcomingItem}
                  onClick={() => setSelectedTodoId(item.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <div
                      className={`${styles.priorityDot} ${
                        item.priority === 'high'
                          ? styles.priorityDotHigh
                          : item.priority === 'medium'
                          ? styles.priorityDotMedium
                          : styles.priorityDotLow
                      }`}
                    />
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 500,
                        color: 'var(--color-charcoal)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.title}
                    </span>
                  </div>

                  {dueInfo && (
                    <span style={{ fontSize: 10, color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>
                      {dueInfo.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  /* ── Helper to render a group of todos ── */
  const renderGroup = (
    key: TodoGroupKey,
    title: string,
    items: Todo[],
    isOverdueGroup: boolean = false,
  ) => {
    if (items.length === 0) return null;
    const isCollapsed = collapsedGroups[key];

    return (
      <div key={key} className={styles.groupSection}>
        <button
          type="button"
          className={styles.groupHeader}
          onClick={() => toggleGroup(key)}
        >
          <div className={styles.groupHeaderLeft}>
            <h3
              className={`${styles.groupTitle} ${
                isOverdueGroup ? styles.groupTitleOverdue : ''
              }`}
            >
              {title}
            </h3>
            <span
              className={`${styles.groupBadge} ${
                isOverdueGroup ? styles.groupBadgeOverdue : ''
              }`}
            >
              {items.length}
            </span>
          </div>
          {isCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>

        {!isCollapsed && (
          <div className={styles.groupRowsList}>
            <AnimatePresence initial={false}>
              {items.map((todo) => {
                const dueInfo = formatDueLabel(todo.dueDate, todo.dueTime, todayStr);
                const postCount = (postponementMap.get(todo.id) ?? []).length;
                const isSelected = selectedTodoId === todo.id;
                const isPostponeMenuOpen = postponeMenuTodoId === todo.id;

                return (
                  <motion.div
                    key={todo.id}
                    layout
                    variants={listItemVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className={`${styles.todoRow} ${
                      isSelected ? styles.todoRowSelected : ''
                    } ${todo.completed ? styles.todoRowCompleted : ''}`}
                    onClick={() => setSelectedTodoId(todo.id)}
                  >
                    <div className={styles.todoRowLeft}>
                      {/* Check Circle */}
                      <motion.button
                        type="button"
                        className={`${styles.checkCircle} ${
                          todo.completed ? styles.checkCircleActive : ''
                        }`}
                        onClick={(e) => handleToggleComplete(todo, e)}
                        aria-label={todo.completed ? 'Mark incomplete' : 'Mark done'}
                        whileTap={{ scale: 0.85 }}
                        transition={SPRINGS.badge}
                      >
                        {todo.completed && (
                          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRINGS.badge}>
                            <Check size={14} strokeWidth={2.8} />
                          </motion.span>
                        )}
                      </motion.button>

                    {/* Todo Details Line */}
                    <div className={styles.todoInfo}>
                      <div className={styles.todoTitleLine}>
                        <span
                          className={`${styles.todoTitle} ${
                            todo.completed ? styles.todoTitleDone : ''
                          }`}
                        >
                          {todo.title}
                        </span>

                        {/* Priority Dot */}
                        <div
                          className={`${styles.priorityDot} ${
                            todo.priority === 'high'
                              ? styles.priorityDotHigh
                              : todo.priority === 'medium'
                              ? styles.priorityDotMedium
                              : styles.priorityDotLow
                          }`}
                          title={`Priority: ${todo.priority}`}
                        />

                        {/* Due Chip */}
                        {dueInfo && (
                          <span
                            className={`${styles.dueChip} ${
                              dueInfo.isOverdue ? styles.dueChipOverdue : ''
                            }`}
                          >
                            {dueInfo.label}
                          </span>
                        )}

                        {/* Reminder Bell */}
                        {todo.reminder && todo.reminder !== 'none' && (
                          <Bell size={13} className={styles.reminderIcon} />
                        )}

                        {/* Postponed Badge */}
                        {postCount > 0 && (
                          <span className={styles.postponedBadge}>
                            Postponed {postCount}x
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions (Hover / Focus) */}
                  <div className={styles.todoRowRight}>
                    <div className={styles.rowActions}>
                      {/* Postpone button */}
                      {!todo.completed && (
                        <div style={{ position: 'relative' }}>
                          <button
                            type="button"
                            className={styles.actionIconBtn}
                            onClick={(e) => {
                              e.stopPropagation();
                              setPostponeMenuTodoId(isPostponeMenuOpen ? null : todo.id);
                            }}
                            title="Postpone"
                            aria-label="Postpone to-do"
                          >
                            <RotateCw size={13} strokeWidth={2} />
                          </button>

                          {/* Postpone Dropdown Popover */}
                          {isPostponeMenuOpen && (
                            <div
                              className={styles.postponeMenu}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className={styles.postponeMenuItem}
                                onClick={(e) => handlePostpone(todo, 1, e)}
                              >
                                Tomorrow
                              </button>
                              <button
                                type="button"
                                className={styles.postponeMenuItem}
                                onClick={(e) => handlePostpone(todo, 7, e)}
                              >
                                Next week (+7d)
                              </button>
                              <button
                                type="button"
                                className={styles.postponeMenuItem}
                                onClick={() => {
                                  setPostponeMenuTodoId(null);
                                  setEditingTodo(todo);
                                  setShowSheet(true);
                                }}
                              >
                                Pick date & time...
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Edit Button */}
                      <button
                        type="button"
                        className={styles.actionIconBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingTodo(todo);
                          setShowSheet(true);
                        }}
                        title="Edit"
                        aria-label="Edit to-do"
                      >
                        <Edit2 size={13} strokeWidth={2} />
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        className={`${styles.actionIconBtn} ${styles.actionIconBtnDanger}`}
                        onClick={(e) => handleDelete(todo, e)}
                        title="Delete"
                        aria-label="Delete to-do"
                      >
                        <Trash2 size={13} strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        )}
      </div>
    );
  };

  if (!isLoaded) {
    return <PageSkeletonFallback title="To-do" />;
  }

  return (
    <PageShell
      header={
        <PageHeader
          title="To-do"
          subtitle={headerSubtitle}
          actions={
            <button
              type="button"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 'var(--r-lg)',
                background: 'var(--color-charcoal)',
                color: '#ffffff',
                fontSize: 13,
                fontWeight: 500,
                border: 'none',
                cursor: 'pointer',
                transition: 'opacity 150ms ease, transform 150ms ease',
              }}
              onClick={() => {
                setEditingTodo(null);
                setShowSheet(true);
              }}
            >
              <Plus size={15} strokeWidth={2.2} />
              <span>+ Add to-do</span>
            </button>
          }
        />
      }
      top={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)', marginBottom: 'var(--space-20)' }}>
          {/* StatRow of 3 Equal Cards */}
          <StatRow>
            <StatCard
              label="Overdue"
              value={stats.overdueCount}
              variant={stats.overdueCount > 0 ? 'dark' : 'light'}
              subLine={stats.overdueCount > 0 ? 'Requires attention' : 'None overdue'}
            />
            <StatCard
              label="Due today"
              value={stats.dueTodayCount}
              subLine={stats.dueTodayCount > 0 ? 'Scheduled for today' : 'All clear'}
            />
            <StatCard
              label="Active total"
              value={stats.activeTotal}
              subLine={`${stats.completedThisWeek} completed this week`}
            />
          </StatRow>

          {/* Quick-Add Bar */}
          <form className={styles.quickAddCard} onSubmit={handleQuickAdd}>
            <div className={styles.quickAddInputRow}>
              <Plus size={16} className={styles.quickAddIcon} />
              <input
                className={styles.quickAddInput}
                placeholder="Add a to-do and press Enter"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
              />
              {quickTitle.trim() && (
                <button type="submit" className={styles.quickAddSubmitBtn}>
                  <span>Add</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>

            <div className={styles.quickAddControlsRow}>
              <div className={styles.quickAddChipsLeft}>
                <button
                  type="button"
                  className={`${styles.chipButton} ${
                    quickDateOption === 'today' ? styles.chipButtonActive : ''
                  }`}
                  onClick={() =>
                    setQuickDateOption(quickDateOption === 'today' ? 'none' : 'today')
                  }
                >
                  <Calendar size={11} />
                  <span>Today</span>
                </button>

                <button
                  type="button"
                  className={`${styles.chipButton} ${
                    quickDateOption === 'tomorrow' ? styles.chipButtonActive : ''
                  }`}
                  onClick={() =>
                    setQuickDateOption(quickDateOption === 'tomorrow' ? 'none' : 'tomorrow')
                  }
                >
                  <Calendar size={11} />
                  <span>Tomorrow</span>
                </button>

                <button
                  type="button"
                  className={`${styles.chipButton} ${
                    quickDateOption === 'custom' ? styles.chipButtonActive : ''
                  }`}
                  onClick={() => datePickerInputRef.current?.showPicker()}
                >
                  <Calendar size={11} />
                  <span>{quickCustomDate ? quickCustomDate : 'Pick date'}</span>
                </button>

                {/* Hidden date picker input for quick-add */}
                <input
                  ref={datePickerInputRef}
                  type="date"
                  style={{ opacity: 0, position: 'absolute', pointerEvents: 'none', width: 0, height: 0 }}
                  value={quickCustomDate}
                  onChange={(e) => {
                    if (e.target.value) {
                      setQuickCustomDate(e.target.value);
                      setQuickDateOption('custom');
                    } else {
                      setQuickDateOption('none');
                    }
                  }}
                />

                {/* Priority toggle chip */}
                <button
                  type="button"
                  className={styles.chipButton}
                  onClick={() => {
                    if (quickPriority === 'low') setQuickPriority('medium');
                    else if (quickPriority === 'medium') setQuickPriority('high');
                    else setQuickPriority('low');
                  }}
                  title="Toggle priority"
                >
                  <div
                    className={`${styles.priorityDot} ${
                      quickPriority === 'high'
                        ? styles.priorityDotHigh
                        : quickPriority === 'medium'
                        ? styles.priorityDotMedium
                        : styles.priorityDotLow
                    }`}
                  />
                  <span style={{ textTransform: 'capitalize' }}>{quickPriority}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Filters, Sort & Search Bar */}
          <div className={styles.controlsBar}>
            <SegmentedTabs
              tabs={[
                { id: 'all', label: 'All', count: stats.activeTotal || undefined },
                { id: 'today', label: 'Today', count: stats.dueTodayCount || undefined },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'overdue', label: 'Overdue', count: stats.overdueCount || undefined },
                { id: 'completed', label: 'Completed' },
              ]}
              activeId={filter}
              onChange={(id) => setFilter(id as TodoFilter)}
            />

            <div className={styles.controlsRight}>
              <select
                className={styles.sortSelect}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as TodoSortBy)}
                aria-label="Sort by"
              >
                <option value="dueDate">Due date</option>
                <option value="priority">Priority</option>
                <option value="created">Created</option>
              </select>

              <div className={styles.searchWrap}>
                <Search size={14} className={styles.searchIcon} />
                <input
                  className={styles.searchInput}
                  placeholder="Search to-dos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      }
      aside={asideContent}
    >
      <div className={styles.pageContainer}>
        {/* Main List: Grouped Collapsible Sections */}
        {filteredTodos.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 size={24} />}
            title="No to-dos found"
            text={
              searchQuery
                ? `No tasks matching "${searchQuery}"`
                : filter === 'completed'
                ? 'No completed tasks yet.'
                : 'All caught up! Add a new to-do to stay organized.'
            }
            action={{
              label: '+ Add to-do',
              onClick: () => {
                setEditingTodo(null);
                setShowSheet(true);
              },
            }}
          />
        ) : (
          <div className={styles.groupsContainer}>
            {renderGroup('overdue', 'Overdue', groupedTodos.overdue, true)}
            {renderGroup('today', 'Today', groupedTodos.today)}
            {renderGroup('tomorrow', 'Tomorrow', groupedTodos.tomorrow)}
            {renderGroup('thisWeek', 'This week', groupedTodos.thisWeek)}
            {renderGroup('later', 'Later', groupedTodos.later)}
            {renderGroup('noDate', 'No date', groupedTodos.noDate)}
            {renderGroup('completed', 'Completed', groupedTodos.completed)}
          </div>
        )}
      </div>

      {/* Add / Edit Sheet */}
      <Sheet
        open={showSheet}
        onOpenChange={(open) => {
          setShowSheet(open);
          if (!open) setEditingTodo(null);
        }}
        title={editingTodo ? 'Edit To-do' : 'Add To-do'}
        description={
          editingTodo
            ? 'Adjust schedule, time, or priority level.'
            : 'Capture a task with optional reminder.'
        }
      >
        <TodoForm
          todo={editingTodo}
          onSave={() => {
            setShowSheet(false);
            setEditingTodo(null);
          }}
          onCancel={() => {
            setShowSheet(false);
            setEditingTodo(null);
          }}
        />
      </Sheet>

      {/* Undo Toast */}
      {deletedTodo && (
        <div className={styles.undoToast}>
          <span>To-do deleted</span>
          <button type="button" className={styles.undoBtn} onClick={handleUndoDelete}>
            Undo
          </button>
        </div>
      )}
    </PageShell>
  );
}
