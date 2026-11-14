import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { db, type DailyTask } from '../db';
import { logicalDay } from '../logic/dates';
import {
  getDailyTasksStatus,
  computeTaskStreak,
  type DayTaskStatus,
} from '../logic/tasks';
import TaskForm from '../components/tasks/TaskForm';
import BottomSheet from '../components/sheet/BottomSheet';
import styles from './ledger/ledger.module.css';

export default function TasksPage() {
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);

  const todayStr = logicalDay();

  // DB queries
  const rawTasks = useLiveQuery(() => db.dailyTasks.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawCompletions = useLiveQuery(() => db.taskCompletions.filter(c => !c.deletedAt).toArray(), []) ?? [];
  const rawVacationDays = useLiveQuery(() => db.vacationDays.toArray(), []) ?? [];

  const vacationDaysSet = useMemo(() => {
    return new Set(rawVacationDays.map(v => v.logicalDay));
  }, [rawVacationDays]);

  const isTodayVacation = vacationDaysSet.has(todayStr);

  const toggleVacationMode = async () => {
    if (isTodayVacation) {
      const match = rawVacationDays.find(v => v.logicalDay === todayStr);
      if (match) {
        await db.vacationDays.delete(match.id);
      }
    } else {
      await db.vacationDays.add({
        id: uuidv4(),
        logicalDay: todayStr,
      });
    }
  };

  const tasksStatus: DayTaskStatus[] = useMemo(() => {
    return getDailyTasksStatus(rawTasks, rawCompletions, todayStr, isTodayVacation);
  }, [rawTasks, rawCompletions, todayStr, isTodayVacation]);

  const streaks = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of rawTasks) {
      map.set(t.id, computeTaskStreak(t, rawCompletions, todayStr, vacationDaysSet));
    }
    return map;
  }, [rawTasks, rawCompletions, todayStr, vacationDaysSet]);

  const completedCount = tasksStatus.filter(s => s.completed).length;
  const totalScheduled = tasksStatus.filter(s => s.scheduled).length;
  const progressPct = totalScheduled > 0 ? Math.round((completedCount / totalScheduled) * 100) : 0;

  // Toggle or progress action
  const handleToggleDone = async (status: DayTaskStatus) => {
    const existing = rawCompletions.find(
      c => c.taskId === status.task.id && c.logicalDay === todayStr,
    );

    const now = new Date().toISOString();

    if (existing) {
      await db.taskCompletions.update(existing.id, {
        completed: !existing.completed,
        value: !existing.completed ? status.targetValue : 0,
        updatedAt: now,
      });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId: status.task.id,
        logicalDay: todayStr,
        value: status.targetValue,
        completed: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  };

  const handleUpdateAmount = async (status: DayTaskStatus, delta: number) => {
    const existing = rawCompletions.find(
      c => c.taskId === status.task.id && c.logicalDay === todayStr,
    );

    const now = new Date().toISOString();
    const nextVal = Math.max(0, status.currentValue + delta);
    const completed = nextVal >= status.targetValue;

    if (existing) {
      await db.taskCompletions.update(existing.id, {
        value: nextVal,
        completed,
        updatedAt: now,
      });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId: status.task.id,
        logicalDay: todayStr,
        value: nextVal,
        completed,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Daily Tasks</h1>
          <div style={{ fontSize: 13, color: 'var(--color-text-muted)', marginTop: 4 }}>
            Today: {todayStr}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <button
            className={`${styles.btn} ${isTodayVacation ? styles.btnPrimary : styles.btnSecondary}`}
            onClick={toggleVacationMode}
            title="When active, non-important tasks are paused without hurting streaks"
          >
            {isTodayVacation ? '🌴 Vacation On' : 'Vacation Off'}
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => {
              setEditingTask(null);
              setShowTaskForm(true);
            }}
          >
            + Add Task
          </button>
        </div>
      </div>

      {/* Overview Cards */}
      <div className={styles.summaryRow}>
        <div className={`${styles.summaryCard} ${styles.summaryCardDark}`}>
          <div className={styles.summaryLabel}>Completion Rate</div>
          <div className={styles.summaryValue}>
            {progressPct}%
            <span className={styles.summaryDim}> ({completedCount}/{totalScheduled})</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Active Tasks</div>
          <div className={styles.summaryValue}>{rawTasks.length}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Mode</div>
          <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>
            {isTodayVacation ? '🌴 Vacation Mode' : 'Standard Routine'}
          </div>
        </div>
      </div>

      {/* iOS Bottom Sheet Modal for Task Form */}
      <BottomSheet
        open={showTaskForm}
        onOpenChange={(open) => {
          setShowTaskForm(open);
          if (!open) setEditingTask(null);
        }}
        title={editingTask ? 'Edit Daily Task' : 'New Daily Task'}
      >
        <TaskForm
          task={editingTask}
          onSave={() => {
            setShowTaskForm(false);
            setEditingTask(null);
          }}
          onCancel={() => {
            setShowTaskForm(false);
            setEditingTask(null);
          }}
        />
      </BottomSheet>

      {/* Tasks List - iOS Grouped Inset List */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>
            {isTodayVacation ? 'Important Tasks for Vacation' : "Today's Schedule"}
          </span>
        </div>

        {tasksStatus.length === 0 ? (
          <div className={styles.empty}>
            {rawTasks.length === 0
              ? 'No tasks configured yet. Tap "+ Add Task" to begin your daily system.'
              : 'No tasks scheduled for today.'}
          </div>
        ) : (
          tasksStatus.map(status => {
            const streak = streaks.get(status.task.id) ?? 0;

            return (
              <div key={status.task.id} className={styles.listItem}>
                <div
                  className={styles.listItemLeft}
                  onClick={() => {
                    setEditingTask(status.task);
                    setShowTaskForm(true);
                  }}
                  style={{ flex: 1 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                    <span
                      className={styles.listItemName}
                      style={{
                        textDecoration: status.completed ? 'line-through' : 'none',
                        color: status.completed ? 'var(--color-text-muted)' : 'inherit',
                      }}
                    >
                      {status.task.name}
                    </span>
                    {status.task.important && <span className={styles.chip}>important</span>}
                    {streak > 0 && (
                      <span className={styles.chip} style={{ background: 'var(--color-charcoal)', color: '#fff' }}>
                        🔥 {streak}
                      </span>
                    )}
                  </div>

                  <div className={styles.listItemSub}>
                    {status.task.type === 'amount'
                      ? `${status.currentValue} / ${status.targetValue} ${status.task.unit ?? ''}`
                      : status.completed
                      ? 'Completed for today'
                      : 'Pending'}
                  </div>

                  {status.task.type === 'amount' && (
                    <div className={styles.goalBar} style={{ width: 140 }}>
                      <div
                        className={styles.goalFill}
                        style={{
                          width: `${Math.min(100, Math.round((status.currentValue / status.targetValue) * 100))}%`,
                          background: status.completed ? 'var(--color-green)' : 'var(--color-charcoal)',
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className={styles.listItemRight} style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                  {status.task.type === 'amount' && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                        onClick={() => handleUpdateAmount(status, -5)}
                      >
                        -5
                      </button>
                      <button
                        className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                        onClick={() => handleUpdateAmount(status, 5)}
                      >
                        +5
                      </button>
                    </div>
                  )}

                  <button
                    className={`${styles.btn} ${styles.btnSmall} ${
                      status.completed ? styles.btnPrimary : styles.btnSecondary
                    }`}
                    style={{
                      background: status.completed ? 'var(--color-green)' : undefined,
                      color: status.completed ? '#fff' : undefined,
                    }}
                    onClick={() => handleToggleDone(status)}
                  >
                    {status.completed ? '✓ Done' : 'Mark Done'}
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
