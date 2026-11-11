import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Todo } from '../../db';
import { createPostponement } from '../../logic/tasks';
import { logicalDay } from '../../logic/dates';
import styles from '../../pages/ledger/ledger.module.css';

interface TodoFormProps {
  todo?: Todo | null;
  onSave: () => void;
  onCancel: () => void;
}

export default function TodoForm({ todo, onSave, onCancel }: TodoFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(logicalDay());
  const [dueTime, setDueTime] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [error, setError] = useState('');

  useEffect(() => {
    if (todo) {
      setTitle(todo.title);
      setDescription(todo.description ?? '');
      setDueDate(todo.dueDate ?? '');
      setDueTime(todo.dueTime ?? '');
      setPriority(todo.priority);
    }
  }, [todo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    const now = new Date().toISOString();
    const finalDueDate = dueDate ? dueDate : null;
    const finalDueTime = dueTime ? dueTime : null;

    if (todo) {
      // If due date was changed, record a postponement
      if (todo.dueDate !== finalDueDate) {
        const postponement = createPostponement(todo.id, todo.dueDate, finalDueDate);
        await db.todoPostponements.add({
          id: uuidv4(),
          ...postponement,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      await db.todos.update(todo.id, {
        title: title.trim(),
        description: description.trim() || null,
        dueDate: finalDueDate,
        dueTime: finalDueTime,
        priority,
        updatedAt: now,
      });
    } else {
      const newTodo: Todo = {
        id: uuidv4(),
        title: title.trim(),
        description: description.trim() || null,
        dueDate: finalDueDate,
        dueTime: finalDueTime,
        priority,
        completed: false,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.todos.add(newTodo);
    }

    onSave();
  };

  const handleDelete = async () => {
    if (!todo) return;
    const now = new Date().toISOString();
    await db.todos.update(todo.id, { deletedAt: now, updatedAt: now });
    onSave();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {todo ? 'Edit To-do' : 'New To-do'}
      </h3>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

      <div className={styles.field}>
        <label className={styles.label}>Title</label>
        <input
          className={styles.input}
          placeholder="e.g. Renew car insurance, Send draft"
          value={title}
          onChange={e => setTitle(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Description (optional)</label>
        <textarea
          className={styles.input}
          rows={3}
          placeholder="Extra details, links, or sub-tasks"
          value={description}
          onChange={e => setDescription(e.target.value)}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
        <div>
          <label className={styles.label}>Due Date</label>
          <input
            type="date"
            className={styles.input}
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
          />
        </div>
        <div>
          <label className={styles.label}>Time (optional)</label>
          <input
            type="time"
            className={styles.input}
            value={dueTime}
            onChange={e => setDueTime(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Priority</label>
        <div className={styles.tabs}>
          {(['low', 'medium', 'high'] as const).map(p => (
            <button
              key={p}
              type="button"
              className={`${styles.tab} ${priority === p ? styles.tabActive : ''}`}
              onClick={() => setPriority(p)}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {todo ? 'Save Changes' : 'Create To-do'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
        {todo && (
          <button
            type="button"
            className={`${styles.btn} ${styles.btnDanger}`}
            style={{ marginLeft: 'auto' }}
            onClick={handleDelete}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

