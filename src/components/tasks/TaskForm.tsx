import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type DailyTask } from '../../db';
import styles from '../../pages/ledger/ledger.module.css';

interface TaskFormProps {
  task?: DailyTask | null;
  onSave: () => void;
  onCancel: () => void;
}

const WEEKDAYS = [
  { val: 1, label: 'M' },
  { val: 2, label: 'T' },
  { val: 3, label: 'W' },
  { val: 4, label: 'T' },
  { val: 5, label: 'F' },
  { val: 6, label: 'S' },
  { val: 7, label: 'S' },
];

export default function TaskForm({ task, onSave, onCancel }: TaskFormProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<'boolean' | 'amount'>('boolean');
  const [targetAmount, setTargetAmount] = useState('');
  const [unit, setUnit] = useState('');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [everyday, setEveryday] = useState(true);
  const [important, setImportant] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (task) {
      setName(task.name);
      setType(task.type);
      setTargetAmount(task.targetAmount ? String(task.targetAmount) : '');
      setUnit(task.unit ?? '');
      setImportant(task.important);
      if (task.weekdays && task.weekdays.length > 0) {
        setSelectedDays(task.weekdays);
        setEveryday(false);
      } else {
        setEveryday(true);
        setSelectedDays([]);
      }
    }
  }, [task]);

  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter(d => d !== day));
    } else {
      setSelectedDays([...selectedDays, day].sort());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Task name is required');
      return;
    }

    let parsedTarget: number | null = null;
    if (type === 'amount') {
      parsedTarget = parseFloat(targetAmount);
      if (isNaN(parsedTarget) || parsedTarget <= 0) {
        setError('Please provide a valid target amount');
        return;
      }
    }

    const weekdays = everyday ? null : (selectedDays.length > 0 ? selectedDays : null);
    const now = new Date().toISOString();

    if (task) {
      await db.dailyTasks.update(task.id, {
        name: name.trim(),
        type,
        targetAmount: parsedTarget,
        unit: type === 'amount' ? unit.trim() || null : null,
        weekdays,
        important,
        updatedAt: now,
      });
    } else {
      const newTask: DailyTask = {
        id: uuidv4(),
        name: name.trim(),
        type,
        targetAmount: parsedTarget,
        unit: type === 'amount' ? unit.trim() || null : null,
        weekdays,
        important,
        sortOrder: 0,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.dailyTasks.add(newTask);
    }

    onSave();
  };

  const handleDelete = async () => {
    if (!task) return;
    const now = new Date().toISOString();
    await db.dailyTasks.update(task.id, { deletedAt: now, updatedAt: now });
    onSave();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {task ? 'Edit Daily Task' : 'New Daily Task'}
      </h3>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

      <div className={styles.field}>
        <label className={styles.label}>Task Name</label>
        <input
          className={styles.input}
          placeholder="e.g. Read books, Morning jog, Code"
          value={name}
          onChange={e => setName(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.tabs} style={{ marginBottom: 'var(--sp-4)' }}>
        <button
          type="button"
          className={`${styles.tab} ${type === 'boolean' ? styles.tabActive : ''}`}
          onClick={() => setType('boolean')}
        >
          Done / Not Done
        </button>
        <button
          type="button"
          className={`${styles.tab} ${type === 'amount' ? styles.tabActive : ''}`}
          onClick={() => setType('amount')}
        >
          Target Amount
        </button>
      </div>

      {type === 'amount' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
          <div>
            <label className={styles.label}>Target Amount</label>
            <input
              className={styles.input}
              placeholder="e.g. 30"
              value={targetAmount}
              onChange={e => setTargetAmount(e.target.value)}
              inputMode="numeric"
            />
          </div>
          <div>
            <label className={styles.label}>Unit</label>
            <input
              className={styles.input}
              placeholder="e.g. min, pages, km"
              value={unit}
              onChange={e => setUnit(e.target.value)}
            />
          </div>
        </div>
      )}

      <div className={styles.field}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-2)' }}>
          <label className={styles.label} style={{ margin: 0 }}>Schedule</label>
          <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnSmall} ${everyday ? styles.btnPrimary : styles.btnSecondary}`}
              onClick={() => {
                setEveryday(true);
                setSelectedDays([]);
              }}
            >
              Everyday
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnSmall} ${!everyday ? styles.btnPrimary : styles.btnSecondary}`}
              onClick={() => setEveryday(false)}
            >
              Pick days
            </button>
          </div>
        </div>

        {!everyday && (
          <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' }}>
            {WEEKDAYS.map(day => {
              const active = selectedDays.includes(day.val);
              return (
                <button
                  key={day.val}
                  type="button"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: active ? 'var(--color-charcoal)' : 'var(--color-cream)',
                    color: active ? '#fff' : 'var(--color-text)',
                    fontWeight: 600,
                    fontSize: 12,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onClick={() => toggleDay(day.val)}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.checkRow} style={{ marginTop: 'var(--sp-4)' }}>
        <input
          type="checkbox"
          id="important"
          checked={important}
          onChange={e => setImportant(e.target.checked)}
        />
        <label htmlFor="important" className={styles.checkLabel}>
          Important task (counted during Vacation mode)
        </label>
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {task ? 'Save Changes' : 'Create Task'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
        {task && (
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

