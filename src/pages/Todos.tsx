import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Todo } from '../db';
import { logicalDay } from '../logic/dates';
import {
  filterTodos,
  categorizeTodo,
  type TodoFilter,
} from '../logic/tasks';
import TodoForm from '../components/todos/TodoForm';
import BottomSheet from '../components/sheet/BottomSheet';
import styles from './ledger/ledger.module.css';

export default function TodosPage() {
  const [filter, setFilter] = useState<TodoFilter>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);

  const todayStr = logicalDay();

  const rawTodos = useLiveQuery(() => db.todos.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawPostponements = useLiveQuery(() => db.todoPostponements.filter(p => !p.deletedAt).toArray(), []) ?? [];

  const postponementCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of rawPostponements) {
      map.set(p.todoId, (map.get(p.todoId) ?? 0) + 1);
    }
    return map;
  }, [rawPostponements]);

  const filteredTodos = useMemo(() => {
    return filterTodos(rawTodos, filter, todayStr);
  }, [rawTodos, filter, todayStr]);

  const overdueCount = rawTodos.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr).length;
  const todayCount = rawTodos.filter(t => !t.completed && t.dueDate === todayStr).length;

  const handleToggleComplete = async (todo: Todo) => {
    const now = new Date().toISOString();
    await db.todos.update(todo.id, {
      completed: !todo.completed,
      completedAt: !todo.completed ? now : null,
      updatedAt: now,
    });
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>To-do</h1>
        <button
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => {
            setEditingTodo(null);
            setShowForm(true);
          }}
        >
          + Add To-do
        </button>
      </div>

      {/* Overview Cards */}
      <div className={styles.summaryRow}>
        <div className={`${styles.summaryCard} ${overdueCount > 0 ? styles.summaryCardDark : ''}`}>
          <div className={styles.summaryLabel}>Overdue</div>
          <div
            className={styles.summaryValue}
            style={{ color: overdueCount > 0 ? 'var(--color-red)' : undefined }}
          >
            {overdueCount}
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Due Today</div>
          <div className={styles.summaryValue}>{todayCount}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Active Total</div>
          <div className={styles.summaryValue}>
            {rawTodos.filter(t => !t.completed).length}
          </div>
        </div>
      </div>

      {/* iOS Segmented Control */}
      <div className={styles.tabs}>
        {(['all', 'today', 'upcoming', 'overdue', 'completed'] as const).map(tabKey => (
          <button
            key={tabKey}
            className={`${styles.tab} ${filter === tabKey ? styles.tabActive : ''}`}
            onClick={() => setFilter(tabKey)}
          >
            {tabKey.charAt(0).toUpperCase() + tabKey.slice(1)}
          </button>
        ))}
      </div>

      {/* iOS Bottom Sheet Modal */}
      <BottomSheet
        open={showForm}
        onOpenChange={(open) => {
          setShowForm(open);
          if (!open) setEditingTodo(null);
        }}
        title={editingTodo ? 'Edit To-do' : 'New To-do'}
      >
        <TodoForm
          todo={editingTodo}
          onSave={() => {
            setShowForm(false);
            setEditingTodo(null);
          }}
          onCancel={() => {
            setShowForm(false);
            setEditingTodo(null);
          }}
        />
      </BottomSheet>

      {/* Grouped Inset List */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>
            {filter.charAt(0).toUpperCase() + filter.slice(1)} Tasks ({filteredTodos.length})
          </span>
        </div>

        {filteredTodos.length === 0 ? (
          <div className={styles.empty}>
            No tasks found for this view.
          </div>
        ) : (
          filteredTodos.map(todo => {
            const cat = categorizeTodo(todo, todayStr);
            const postCount = postponementCounts.get(todo.id) ?? 0;

            return (
              <div key={todo.id} className={styles.listItem}>
                <div
                  className={styles.listItemLeft}
                  onClick={() => {
                    setEditingTodo(todo);
                    setShowForm(true);
                  }}
                  style={{ flex: 1 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                    <span
                      className={styles.listItemName}
                      style={{
                        textDecoration: todo.completed ? 'line-through' : 'none',
                        color: todo.completed ? 'var(--color-text-muted)' : 'inherit',
                      }}
                    >
                      {todo.title}
                    </span>
                    {todo.priority === 'high' && (
                      <span className={styles.chip} style={{ background: 'var(--color-red)', color: '#fff' }}>
                        high
                      </span>
                    )}
                    {cat === 'overdue' && (
                      <span className={styles.chip} style={{ background: 'var(--color-red)', color: '#fff' }}>
                        overdue
                      </span>
                    )}
                    {postCount > 0 && (
                      <span className={styles.chip} title={`Postponed ${postCount} time(s)`}>
                        ↻ {postCount}
                      </span>
                    )}
                  </div>

                  <div className={styles.listItemSub}>
                    {todo.dueDate ? `Due: ${todo.dueDate}` : 'No due date'}
                    {todo.dueTime ? ` at ${todo.dueTime}` : ''}
                    {todo.description ? ` · ${todo.description}` : ''}
                  </div>
                </div>

                <div className={styles.listItemRight}>
                  <button
                    className={`${styles.btn} ${styles.btnSmall} ${
                      todo.completed ? styles.btnPrimary : styles.btnSecondary
                    }`}
                    style={{
                      background: todo.completed ? 'var(--color-green)' : undefined,
                      color: todo.completed ? '#fff' : undefined,
                    }}
                    onClick={() => handleToggleComplete(todo)}
                  >
                    {todo.completed ? '✓ Done' : 'Complete'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
