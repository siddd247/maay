import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { logicalDay } from '../logic/dates';
import { formatPaise } from '../logic/money';
import { buildMonthCalendarGrid, computeMonthlyReport } from '../logic/reports';
import styles from './ledger/ledger.module.css';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function CalendarPage() {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth() + 1); // 1-12
  const [activeTab, setActiveTab] = useState<'calendar' | 'report'>('calendar');

  const todayStr = logicalDay();

  // DB queries
  const rawTodos = useLiveQuery(() => db.todos.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawTasks = useLiveQuery(() => db.dailyTasks.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawCompletions = useLiveQuery(() => db.taskCompletions.filter(c => !c.deletedAt).toArray(), []) ?? [];
  const rawTransactions = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawSleep = useLiveQuery(() => db.sleepSessions.filter(s => !s.deletedAt).toArray(), []) ?? [];
  const rawPersonEntries = useLiveQuery(() => db.personEntries.filter(e => !e.deletedAt && !!e.dueDate).toArray(), []) ?? [];

  const paymentDueDates = useMemo(() => {
    return rawPersonEntries.map(e => e.dueDate!).filter(Boolean);
  }, [rawPersonEntries]);

  // Calendar Grid
  const calendarGrid = useMemo(() => {
    return buildMonthCalendarGrid(
      selectedYear,
      selectedMonth,
      rawTodos,
      rawTasks,
      rawCompletions,
      paymentDueDates,
    );
  }, [selectedYear, selectedMonth, rawTodos, rawTasks, rawCompletions, paymentDueDates]);

  // Monthly Report
  const reportData = useMemo(() => {
    return computeMonthlyReport(
      selectedYear,
      selectedMonth,
      rawTransactions,
      rawTasks,
      rawCompletions,
      rawSleep,
    );
  }, [selectedYear, selectedMonth, rawTransactions, rawTasks, rawCompletions, rawSleep]);

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(y => y - 1);
    } else {
      setSelectedMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(y => y + 1);
    } else {
      setSelectedMonth(m => m + 1);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Calendar & Reports</h1>
          <div style={{ fontSize: 14, color: 'var(--color-text-muted)', marginTop: 2 }}>
            {MONTH_NAMES[selectedMonth - 1]} {selectedYear}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handlePrevMonth}>
            ←
          </button>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={handleNextMonth}>
            →
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'calendar' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          Calendar & Agenda
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'report' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('report')}
        >
          Monthly Report
        </button>
      </div>

      {/* CALENDAR VIEW */}
      {activeTab === 'calendar' && (
        <div>
          {/* Day Names */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              textAlign: 'center',
              fontWeight: 500,
              fontSize: 12,
              color: 'var(--color-text-muted)',
              marginBottom: 'var(--sp-2)',
            }}
          >
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
            <div>Sun</div>
          </div>

          {/* Days Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 4,
              marginBottom: 'var(--sp-5)',
            }}
          >
            {calendarGrid.map(day => {
              const isToday = day.dateStr === todayStr;
              return (
                <div
                  key={day.dateStr}
                  style={{
                    minHeight: 64,
                    background: isToday ? 'var(--color-charcoal)' : 'var(--color-card)',
                    color: isToday ? '#fff' : day.isCurrentMonth ? 'inherit' : 'var(--color-text-muted)',
                    borderRadius: 'var(--r-sm)',
                    padding: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: 'var(--shadow-card)',
                    opacity: day.isCurrentMonth ? 1 : 0.45,
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: isToday ? 600 : 400 }}>
                    {day.dayOfMonth}
                  </div>

                  {/* Indicator Dots */}
                  <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: 2 }}>
                    {day.taskCompletionsCount > 0 && (
                      <span
                        title={`${day.taskCompletionsCount} tasks done`}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: isToday ? '#fff' : 'var(--color-green)',
                        }}
                      />
                    )}
                    {day.todos.length > 0 && (
                      <span
                        title={`${day.todos.length} to-dos`}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: isToday ? '#fff' : 'var(--color-charcoal)',
                        }}
                      />
                    )}
                    {day.paymentDueCount > 0 && (
                      <span
                        title="Payment due"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--color-red)',
                        }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Agenda of Upcoming Items for Current View */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionTitle}>Agenda ({MONTH_NAMES[selectedMonth - 1]})</span>
            </div>
            {calendarGrid
              .filter(d => d.isCurrentMonth && (d.todos.length > 0 || d.paymentDueCount > 0))
              .map(d => (
                <div key={d.dateStr} className={styles.listItem}>
                  <div className={styles.listItemLeft}>
                    <div className={styles.listItemName}>
                      {d.todos.map(t => t.title).join(', ') || 'Payment Due Date'}
                    </div>
                    <div className={styles.listItemSub}>{d.dateStr}</div>
                  </div>
                  <div className={styles.listItemRight}>
                    {d.paymentDueCount > 0 && (
                      <span className={styles.chip} style={{ background: 'var(--color-red)', color: '#fff' }}>
                        Due Payment
                      </span>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* MONTHLY REPORT VIEW */}
      {activeTab === 'report' && (
        <div>
          <div className={styles.summaryRow}>
            <div className={`${styles.summaryCard} ${styles.summaryCardDark}`}>
              <div className={styles.summaryLabel}>Net Savings</div>
              <div
                className={styles.summaryValue}
                style={{
                  color: reportData.netSavingsPaise >= 0 ? undefined : 'var(--color-red)',
                }}
              >
                {formatPaise(reportData.netSavingsPaise).whole}
                <span className={styles.summaryDim}>{formatPaise(reportData.netSavingsPaise).decimal}</span>
              </div>
            </div>

            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Income / Expense</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                <span style={{ color: 'var(--color-green)' }}>{formatPaise(reportData.incomePaise).formatted}</span>
                <span style={{ color: 'var(--color-text-muted)', margin: '0 4px' }}>/</span>
                <span style={{ color: 'var(--color-red)' }}>{formatPaise(reportData.expensePaise).formatted}</span>
              </div>
            </div>

            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Task Completion</div>
              <div className={styles.summaryValue}>
                {reportData.taskCompletionRate}%
              </div>
            </div>

            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Avg Sleep / Night</div>
              <div className={styles.summaryValue}>
                {reportData.averageSleepHours}
                <span className={styles.summaryDim}>h</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 4 }}>
                Total: {reportData.totalSleepHours}h
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
