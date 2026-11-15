import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type DailyTask } from '../../db';
import { TextField, Switch } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

interface TaskFormProps {
  task?: DailyTask | null;
  onSave: () => void;
  onCancel: () => void;
}

const WEEKDAYS = [
  { val: 1, label: 'M', name: 'Mon' },
  { val: 2, label: 'T', name: 'Tue' },
  { val: 3, label: 'W', name: 'Wed' },
  { val: 4, label: 'T', name: 'Thu' },
  { val: 5, label: 'F', name: 'Fri' },
  { val: 6, label: 'S', name: 'Sat' },
  { val: 7, label: 'S', name: 'Sun' },
];

export default function TaskForm({ task, onSave, onCancel }: TaskFormProps) {
  const [name, setName] = useState(() => task?.name ?? '');
  const [type, setType] = useState<'boolean' | 'amount'>(() => task?.type ?? 'boolean');
  const [targetAmount, setTargetAmount] = useState(() => (task?.targetAmount ? String(task.targetAmount) : ''));
  const [unit, setUnit] = useState(() => task?.unit ?? '');
  const [selectedDays, setSelectedDays] = useState<number[]>(() => {
    if (task?.weekdays && task.weekdays.length > 0) {
      return task.weekdays;
    }
    return [1, 2, 3, 4, 5, 6, 7];
  });
  const [important, setImportant] = useState(() => task?.important ?? false);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const toggleDay = (day: number) => {
    if (selectedDays.includes(day)) {
      if (selectedDays.length === 1) {
        setError('At least one day must be scheduled');
        return;
      }
      setError('');
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setError('');
      setSelectedDays([...selectedDays, day].sort());
    }
  };

  const handleSelectAll = () => setSelectedDays([1, 2, 3, 4, 5, 6, 7]);
  const handleSelectWeekdays = () => setSelectedDays([1, 2, 3, 4, 5]);
  const handleSelectWeekends = () => setSelectedDays([6, 7]);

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
        setError('Please provide a valid target amount (greater than 0)');
        return;
      }
    }

    const weekdays = selectedDays.length === 7 ? null : selectedDays;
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
        sortOrder: Date.now(),
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.dailyTasks.add(newTask);
    }

    onSave();
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)' }}>
      {error && (
        <div
          style={{
            padding: '8px 12px',
            background: 'rgba(186, 50, 40, 0.08)',
            border: '1px solid rgba(186, 50, 40, 0.2)',
            borderRadius: 'var(--r-md)',
            color: 'var(--color-red)',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          {error}
        </div>
      )}

      {/* Task Name */}
      <TextField
        label="Task Name"
        placeholder="e.g. Exercise, Read 20 pages, Deep work"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />

      {/* Type Selector */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-charcoal)' }}>Task Type</label>
        <SegmentedTabs
          tabs={[
            { id: 'boolean', label: 'Done / Not done' },
            { id: 'amount', label: 'Amount-based' },
          ]}
          activeId={type}
          onChange={(id) => setType(id as 'boolean' | 'amount')}
        />
      </div>

      {/* Amount-based Inputs */}
      {type === 'amount' && (
        <div style={{ display: 'flex', gap: 'var(--space-12)' }}>
          <div style={{ flex: 1 }}>
            <TextField
              label="Target Goal"
              placeholder="e.g. 45"
              type="number"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <TextField
              label="Unit of Measurement"
              placeholder="e.g. min, pages, km"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* Weekday Schedule Chips */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-charcoal)' }}>
            Schedule
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 11,
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
              onClick={handleSelectAll}
            >
              Everyday
            </button>
            <span style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>·</span>
            <button
              type="button"
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 11,
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
              onClick={handleSelectWeekdays}
            >
              Weekdays
            </button>
            <span style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>·</span>
            <button
              type="button"
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 11,
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
              }}
              onClick={handleSelectWeekends}
            >
              Weekends
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
          {WEEKDAYS.map((day) => {
            const isSelected = selectedDays.includes(day.val);
            return (
              <button
                key={day.val}
                type="button"
                onClick={() => toggleDay(day.val)}
                title={day.name}
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 'var(--r-lg)',
                  border: isSelected ? '1px solid var(--color-charcoal)' : '1px solid rgba(42, 39, 36, 0.1)',
                  background: isSelected ? 'var(--color-charcoal)' : '#ffffff',
                  color: isSelected ? '#ffffff' : 'var(--color-charcoal)',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                {day.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Important Switch */}
      <div
        style={{
          padding: 'var(--space-16)',
          background: 'rgba(233, 227, 216, 0.25)',
          borderRadius: 'var(--r-lg)',
          border: '1px solid rgba(42, 39, 36, 0.06)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>Important Task</div>
          <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
            Only important tasks count during vacation mode
          </div>
        </div>
        <Switch checked={important} onChange={setImportant} />
      </div>

      {/* Notes */}
      <TextField
        label="Notes (optional)"
        placeholder="e.g. Best done before breakfast"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {/* Action Buttons */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-8)',
          marginTop: 'var(--space-8)',
          paddingTop: 'var(--space-16)',
          borderTop: '1px solid rgba(42, 39, 36, 0.08)',
        }}
      >
        <button
          type="submit"
          style={{
            flex: 1,
            padding: '10px 16px',
            background: 'var(--color-charcoal)',
            color: '#ffffff',
            borderRadius: 'var(--r-lg)',
            fontSize: 13,
            fontWeight: 500,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {task ? 'Save Changes' : 'Create Task'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '10px 16px',
            background: 'transparent',
            color: 'var(--color-text-muted)',
            borderRadius: 'var(--r-lg)',
            fontSize: 13,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
