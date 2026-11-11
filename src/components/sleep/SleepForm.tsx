import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type SleepSession } from '../../db';
import { logicalDay } from '../../logic/dates';
import styles from '../../pages/ledger/ledger.module.css';

interface SleepFormProps {
  session?: SleepSession | null;
  onSave: () => void;
  onCancel: () => void;
}

export default function SleepForm({ session, onSave, onCancel }: SleepFormProps) {
  const [bedtimeDate, setBedtimeDate] = useState(logicalDay());
  const [bedtimeTime, setBedtimeTime] = useState('23:00');
  const [wakeDate, setWakeDate] = useState(logicalDay());
  const [wakeTime, setWakeTime] = useState('07:00');
  const [quality, setQuality] = useState<number>(4);
  const [isNap, setIsNap] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (session) {
      const b = new Date(session.bedtime);
      setBedtimeDate(b.toISOString().slice(0, 10));
      setBedtimeTime(b.toTimeString().slice(0, 5));

      if (session.wakeTime) {
        const w = new Date(session.wakeTime);
        setWakeDate(w.toISOString().slice(0, 10));
        setWakeTime(w.toTimeString().slice(0, 5));
      }
      setQuality(session.quality ?? 4);
      setIsNap(session.isNap);
    }
  }, [session]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bedISO = new Date(`${bedtimeDate}T${bedtimeTime}:00`).toISOString();
    const wakeISO = new Date(`${wakeDate}T${wakeTime}:00`).toISOString();

    if (new Date(wakeISO).getTime() <= new Date(bedISO).getTime()) {
      setError('Wake time must be after bedtime');
      return;
    }

    const targetLogicalDay = logicalDay(new Date(bedISO));
    const now = new Date().toISOString();

    if (session) {
      await db.sleepSessions.update(session.id, {
        bedtime: bedISO,
        wakeTime: wakeISO,
        quality,
        isNap,
        logicalDay: targetLogicalDay,
        updatedAt: now,
      });
    } else {
      const newSession: SleepSession = {
        id: uuidv4(),
        bedtime: bedISO,
        wakeTime: wakeISO,
        quality,
        isNap,
        logicalDay: targetLogicalDay,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.sleepSessions.add(newSession);
    }

    onSave();
  };

  const handleDelete = async () => {
    if (!session) return;
    const now = new Date().toISOString();
    await db.sleepSessions.update(session.id, { deletedAt: now, updatedAt: now });
    onSave();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {session ? 'Edit Sleep Record' : 'Log Sleep Session'}
      </h3>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

      <div className={styles.checkRow} style={{ marginBottom: 'var(--sp-4)' }}>
        <input
          type="checkbox"
          id="isNap"
          checked={isNap}
          onChange={e => setIsNap(e.target.checked)}
        />
        <label htmlFor="isNap" className={styles.checkLabel}>
          This is a nap
        </label>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
        <div>
          <label className={styles.label}>Bedtime Date</label>
          <input
            type="date"
            className={styles.input}
            value={bedtimeDate}
            onChange={e => setBedtimeDate(e.target.value)}
          />
        </div>
        <div>
          <label className={styles.label}>Bedtime Time</label>
          <input
            type="time"
            className={styles.input}
            value={bedtimeTime}
            onChange={e => setBedtimeTime(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
        <div>
          <label className={styles.label}>Wake Date</label>
          <input
            type="date"
            className={styles.input}
            value={wakeDate}
            onChange={e => setWakeDate(e.target.value)}
          />
        </div>
        <div>
          <label className={styles.label}>Wake Time</label>
          <input
            type="time"
            className={styles.input}
            value={wakeTime}
            onChange={e => setWakeTime(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Sleep Quality (1 - 5)</label>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          {[1, 2, 3, 4, 5].map(q => (
            <button
              key={q}
              type="button"
              className={`${styles.btn} ${quality === q ? styles.btnPrimary : styles.btnSecondary}`}
              style={{ flex: 1, padding: 'var(--sp-2) 0', textAlign: 'center' }}
              onClick={() => setQuality(q)}
            >
              {q}★
            </button>
          ))}
        </div>
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {session ? 'Save Changes' : 'Save Session'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
        {session && (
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

