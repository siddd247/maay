import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Todo } from '../../db';
import { createPostponement } from '../../logic/todos';
import { TextField, DateField, TimeField, Select } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

interface TodoFormProps {
  todo?: Todo | null;
  initialDueDate?: string;
  onSave: () => void;
  onCancel: () => void;
}

const REMINDER_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'at_time', label: 'At time' },
  { value: '15m', label: '15 min before' },
  { value: '1h', label: '1 hour before' },
  { value: '1d', label: '1 day before' },
];

export default function TodoForm({ todo, initialDueDate, onSave, onCancel }: TodoFormProps) {
  const [title, setTitle] = useState(() => todo?.title ?? '');
  const [description, setDescription] = useState(() => todo?.description ?? '');
  const [dueDate, setDueDate] = useState(() => todo?.dueDate ?? initialDueDate ?? '');
  const [dueTime, setDueTime] = useState(() => todo?.dueTime ?? '');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>(() => todo?.priority ?? 'medium');
  const [reminder, setReminder] = useState(() => todo?.reminder ?? 'none');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    const now = new Date().toISOString();
    const finalDueDate = dueDate ? dueDate : null;
    const finalDueTime = dueTime ? dueTime : null;
    const finalReminder = reminder !== 'none' ? reminder : null;

    if (todo) {
      // If due date was changed, record a postponement log entry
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
        reminder: finalReminder,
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
        reminder: finalReminder,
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

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-16)',
      }}
    >
      <TextField
        label="Title"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (error) setError('');
        }}
        placeholder="e.g. Renew car insurance"
        error={error}
        autoFocus
      />

      <TextField
        label="Notes (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Add context or instructions"
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-12)' }}>
        <DateField
          label="Due Date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <TimeField
          label="Due Time"
          value={dueTime}
          onChange={(e) => setDueTime(e.target.value)}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-12)' }}>
        <Select
          label="Reminder"
          value={reminder}
          onChange={(e) => setReminder(e.target.value)}
          options={REMINDER_OPTIONS}
        />

        <div>
          <label
            style={{
              display: 'block',
              fontSize: 12,
              fontWeight: 500,
              color: 'var(--color-charcoal)',
              marginBottom: 6,
            }}
          >
            Priority
          </label>
          <SegmentedTabs
            tabs={[
              { id: 'low', label: 'Low' },
              { id: 'medium', label: 'Medium' },
              { id: 'high', label: 'High' },
            ]}
            activeId={priority}
            onChange={(id) => setPriority(id as 'low' | 'medium' | 'high')}
          />
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 'var(--space-12)',
          marginTop: 'var(--space-16)',
          paddingTop: 'var(--space-16)',
          borderTop: '1px solid rgba(42, 39, 36, 0.08)',
        }}
      >
        <button
          type="button"
          onClick={onCancel}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--color-text-muted)',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
            padding: '8px 16px',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          style={{
            background: 'var(--color-charcoal)',
            color: '#ffffff',
            border: 'none',
            borderRadius: 'var(--r-lg)',
            padding: '10px 20px',
            fontSize: 13,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'transform 150ms ease, opacity 150ms ease',
          }}
        >
          {todo ? 'Save Changes' : 'Create To-do'}
        </button>
      </div>
    </form>
  );
}
