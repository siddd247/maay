import { useState, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type SleepSession } from '../../db';
import { logicalDay } from '../../logic/dates';
import {
  validateSleepSession,
  buildSessionTimestamps,
  computeSessionDurationMinutes,
  formatDurationHuman,
} from '../../logic/sleep';
import { TextField, DateField, TimeField } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

interface SleepFormProps {
  session?: SleepSession | null;
  existingSessions: SleepSession[];
  onSave: () => void;
  onCancel: () => void;
}

export default function SleepForm({
  session,
  existingSessions,
  onSave,
  onCancel,
}: SleepFormProps) {
  const todayLogical = useMemo(() => logicalDay(), []);

  const [sessionType, setSessionType] = useState<'night' | 'nap'>(() =>
    session?.isNap ? 'nap' : 'night',
  );

  const [bedDate, setBedDate] = useState(() => {
    if (session?.bedtime) {
      return session.bedtime.slice(0, 10);
    }
    return todayLogical;
  });

  const [bedTime, setBedTime] = useState(() => {
    if (session?.bedtime) {
      const d = new Date(session.bedtime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return sessionType === 'nap' ? '14:00' : '23:00';
  });

  const [wakeDate, setWakeDate] = useState(() => {
    if (session?.wakeTime) {
      return session.wakeTime.slice(0, 10);
    }
    return '';
  });

  const [wakeTime, setWakeTime] = useState(() => {
    if (session?.wakeTime) {
      const d = new Date(session.wakeTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return sessionType === 'nap' ? '15:00' : '07:00';
  });

  const [quality, setQuality] = useState<number>(() => session?.quality ?? 4);
  const [notes, setNotes] = useState(() => session?.notes ?? '');
  const [error, setError] = useState('');

  // Live calculated duration & cycles
  const liveMetrics = useMemo(() => {
    if (!bedDate || !bedTime || !wakeTime) return null;
    const timestamps = buildSessionTimestamps(
      bedDate,
      bedTime,
      wakeDate || null,
      wakeTime,
    );
    const mins = computeSessionDurationMinutes(
      timestamps.bedtimeIso,
      timestamps.wakeTimeIso,
    );
    if (mins <= 0) return null;
    const hours = Math.round((mins / 60) * 10) / 10;
    const cycles = Math.round((mins / 90) * 10) / 10;
    return {
      minutes: mins,
      hours,
      cycles,
      formatted: formatDurationHuman(mins),
    };
  }, [bedDate, bedTime, wakeDate, wakeTime]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedDate || !bedTime || !wakeTime) {
      setError('Please provide bedtime and wake time');
      return;
    }

    const { bedtimeIso, wakeTimeIso } = buildSessionTimestamps(
      bedDate,
      bedTime,
      wakeDate || null,
      wakeTime,
    );

    // Validate using pure validation logic (Bug 4 fix)
    const validation = validateSleepSession(
      bedtimeIso,
      wakeTimeIso,
      existingSessions,
      session?.id,
    );

    if (!validation.valid) {
      setError(validation.error || 'Invalid session');
      return;
    }

    const targetLogicalDay = logicalDay(new Date(bedtimeIso));
    const now = new Date().toISOString();

    if (session) {
      await db.sleepSessions.update(session.id, {
        bedtime: bedtimeIso,
        wakeTime: wakeTimeIso,
        quality,
        isNap: sessionType === 'nap',
        logicalDay: targetLogicalDay,
        notes: notes.trim() || null,
        updatedAt: now,
      });
    } else {
      const newSession: SleepSession = {
        id: uuidv4(),
        bedtime: bedtimeIso,
        wakeTime: wakeTimeIso,
        quality,
        isNap: sessionType === 'nap',
        logicalDay: targetLogicalDay,
        notes: notes.trim() || null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.sleepSessions.add(newSession);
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
      {error && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 'var(--r-md)',
            background: 'rgba(186, 50, 40, 0.08)',
            color: '#BA3228',
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          {error}
        </div>
      )}

      {/* Session Type */}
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
          Sleep Type
        </label>
        <SegmentedTabs
          tabs={[
            { id: 'night', label: 'Night Sleep' },
            { id: 'nap', label: 'Daytime Nap' },
          ]}
          activeId={sessionType}
          onChange={(id) => {
            setSessionType(id as 'night' | 'nap');
            if (id === 'nap' && !session) {
              setBedTime('14:00');
              setWakeTime('15:00');
            } else if (id === 'night' && !session) {
              setBedTime('23:00');
              setWakeTime('07:00');
            }
          }}
        />
      </div>

      {/* Bedtime */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-12)' }}>
        <DateField
          label="Bed Date"
          value={bedDate}
          onChange={(e) => {
            setBedDate(e.target.value);
            if (error) setError('');
          }}
        />
        <TimeField
          label="Bedtime"
          value={bedTime}
          onChange={(e) => {
            setBedTime(e.target.value);
            if (error) setError('');
          }}
        />
      </div>

      {/* Wake time */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-12)' }}>
        <DateField
          label="Wake Date (optional)"
          value={wakeDate}
          placeholder="Auto if next day"
          onChange={(e) => {
            setWakeDate(e.target.value);
            if (error) setError('');
          }}
        />
        <TimeField
          label="Wake Time"
          value={wakeTime}
          onChange={(e) => {
            setWakeTime(e.target.value);
            if (error) setError('');
          }}
        />
      </div>

      {/* Live Computed Duration & Cycles Pill */}
      {liveMetrics && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            borderRadius: 'var(--r-lg)',
            background: 'rgba(233, 227, 216, 0.35)',
            border: '1px solid rgba(42, 39, 36, 0.08)',
          }}
        >
          <span style={{ fontSize: 13, color: 'var(--color-charcoal)', fontWeight: 500 }}>
            Duration: <strong>{liveMetrics.formatted}</strong>
          </span>
          <span
            style={{
              fontSize: 12,
              color: 'var(--color-text-muted)',
              fontFeatureSettings: "'tnum'",
            }}
          >
            {liveMetrics.cycles} sleep cycles (90m)
          </span>
        </div>
      )}

      {/* Quality Stars */}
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
          Sleep Quality
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setQuality(star)}
              style={{
                fontSize: 22,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: star <= quality ? '#FFB800' : 'rgba(42, 39, 36, 0.2)',
                padding: '2px 4px',
                transition: 'transform 120ms ease',
              }}
              aria-label={`${star} star quality`}
            >
              ★
            </button>
          ))}
        </div>
      </div>

      {/* Notes */}
      <TextField
        label="Notes (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="e.g. Woke up refreshed, no caffeine after 2 PM"
      />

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
          {session ? 'Save Changes' : 'Log Sleep'}
        </button>
      </div>
    </form>
  );
}
