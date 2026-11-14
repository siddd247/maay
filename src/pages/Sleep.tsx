import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { db, type SleepSession } from '../db';
import { logicalDay } from '../logic/dates';
import {
  computeDailySleepSummary,
  computeSleepConsistencyScore,
  computeSessionMetrics,
} from '../logic/sleep';
import SleepForm from '../components/sleep/SleepForm';
import BottomSheet from '../components/sheet/BottomSheet';
import styles from './ledger/ledger.module.css';

export default function SleepPage() {
  const [showForm, setShowForm] = useState(false);
  const [editingSession, setEditingSession] = useState<SleepSession | null>(null);

  const todayStr = logicalDay();

  const rawSessions = useLiveQuery(() => db.sleepSessions.filter(s => !s.deletedAt).reverse().toArray(), []) ?? [];

  // Active in-progress session (going to sleep without wake time yet)
  const activeSleepingSession = useMemo(() => {
    return rawSessions.find(s => !s.wakeTime);
  }, [rawSessions]);

  const todaySummary = useMemo(() => {
    return computeDailySleepSummary(todayStr, rawSessions);
  }, [todayStr, rawSessions]);

  const consistencyScore = useMemo(() => {
    return computeSleepConsistencyScore(rawSessions);
  }, [rawSessions]);

  // One-tap Going to sleep / Wake up handler
  const handleSleepToggle = async () => {
    const now = new Date().toISOString();
    if (activeSleepingSession) {
      // Waking up
      await db.sleepSessions.update(activeSleepingSession.id, {
        wakeTime: now,
        quality: 4,
        updatedAt: now,
      });
    } else {
      // Going to sleep
      const newSession: SleepSession = {
        id: uuidv4(),
        bedtime: now,
        wakeTime: null,
        quality: null,
        isNap: false,
        logicalDay: todayStr,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.sleepSessions.add(newSession);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Sleep</h1>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <button
            className={`${styles.btn} ${activeSleepingSession ? styles.btnDanger : styles.btnPrimary}`}
            onClick={handleSleepToggle}
          >
            {activeSleepingSession ? '☀️ Wake up' : '🌙 Going to sleep'}
          </button>
          <button
            className={`${styles.btn} ${styles.btnSecondary}`}
            onClick={() => {
              setEditingSession(null);
              setShowForm(true);
            }}
          >
            + Log Manually
          </button>
        </div>
      </div>

      {/* Sleep Status Hero / Active banner */}
      {activeSleepingSession && (
        <div
          style={{
            background: 'var(--color-charcoal)',
            color: '#fff',
            borderRadius: 'var(--r-xl)',
            padding: '18px 22px',
            marginBottom: 'var(--sp-4)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: 'var(--shadow-raised)',
          }}
        >
          <div>
            <div style={{ fontSize: 12, opacity: 0.6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Current Session</div>
            <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
              Asleep since {new Date(activeSleepingSession.bedtime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleSleepToggle}>
            End Session
          </button>
        </div>
      )}

      {/* Metrics Row */}
      <div className={styles.summaryRow}>
        <div className={`${styles.summaryCard} ${styles.summaryCardDark}`}>
          <div className={styles.summaryLabel}>Last Night's Sleep</div>
          <div className={styles.summaryValue}>
            {todaySummary.totalDurationHours}
            <span className={styles.summaryDim}>h</span>
          </div>
          <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4 }}>
            {todaySummary.totalCycles} cycles {todaySummary.targetMet ? '· Target met' : ''}
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Night Core (≥6h)</div>
          <div className={styles.summaryValue} style={{ color: todaySummary.nightCoreMet ? 'var(--color-green)' : undefined }}>
            {todaySummary.nightDurationHours}h
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
            {todaySummary.nightCoreMet ? 'Met' : 'Below 6h target'}
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Consistency Score</div>
          <div className={styles.summaryValue}>
            {consistencyScore}%
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
            Bedtime stability
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Sleep Debt (vs 7.5h)</div>
          <div
            className={styles.summaryValue}
            style={{
              color: todaySummary.sleepDebtMinutes > 0 ? 'var(--color-red)' : 'var(--color-green)',
            }}
          >
            {todaySummary.sleepDebtHours > 0 ? `-${todaySummary.sleepDebtHours}h` : `+${Math.abs(todaySummary.sleepDebtHours)}h`}
          </div>
        </div>
      </div>

      {/* iOS Bottom Sheet Modal for Sleep Form */}
      <BottomSheet
        open={showForm}
        onOpenChange={(open) => {
          setShowForm(open);
          if (!open) setEditingSession(null);
        }}
        title={editingSession ? 'Edit Sleep Record' : 'Log Sleep Session'}
      >
        <SleepForm
          session={editingSession}
          onSave={() => {
            setShowForm(false);
            setEditingSession(null);
          }}
          onCancel={() => {
            setShowForm(false);
            setEditingSession(null);
          }}
        />
      </BottomSheet>

      {/* Session History List - iOS Grouped Inset List */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Sleep History</span>
        </div>

        {rawSessions.length === 0 ? (
          <div className={styles.empty}>
            No sleep records yet. Tap "Going to sleep" when you head to bed, or log manually.
          </div>
        ) : (
          rawSessions.map(session => {
            const metrics = computeSessionMetrics(session);
            const bedDate = new Date(session.bedtime);
            const wakeDate = session.wakeTime ? new Date(session.wakeTime) : null;

            return (
              <div
                key={session.id}
                className={styles.listItem}
                onClick={() => {
                  setEditingSession(session);
                  setShowForm(true);
                }}
              >
                <div className={styles.listItemLeft}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                    <span className={styles.listItemName}>
                      {session.isNap ? 'Daytime Nap' : 'Night Sleep'}
                    </span>
                    {session.quality && (
                      <span className={styles.chip}>
                        {'★'.repeat(session.quality)}
                      </span>
                    )}
                    {!session.wakeTime && (
                      <span className={styles.chip} style={{ background: 'var(--color-charcoal)', color: '#fff' }}>
                        In Progress
                      </span>
                    )}
                  </div>
                  <div className={styles.listItemSub}>
                    {session.logicalDay} · {bedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {wakeDate ? ` → ${wakeDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ' (ongoing)'}
                  </div>
                </div>

                <div className={styles.listItemRight}>
                  <div className={styles.listItemAmount}>
                    {metrics.durationHours}
                    <span className={styles.listItemAmountDim}>h</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                    {metrics.cycles} cycles
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
