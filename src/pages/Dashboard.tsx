import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { db } from '../db';
import { logicalDay } from '../logic/dates';
import { formatPaise } from '../logic/money';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  computeTotals,
  type AccountWithBalance,
} from '../logic/ledger';
import { getDailyTasksStatus, computeTaskStreak } from '../logic/tasks';
import { computeDailySleepSummary } from '../logic/sleep';
import styles from './Dashboard.module.css';

export default function DashboardPage() {
  const todayStr = logicalDay();
  const [searchQuery, setSearchQuery] = useState('');

  // Live queries across DB
  const rawAccounts = useLiveQuery(() => db.accounts.filter(a => !a.deletedAt).toArray(), []) ?? [];
  const rawTransactions = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).reverse().sortBy('date'), []) ?? [];
  const rawPersonEntries = useLiveQuery(() => db.personEntries.filter(e => !e.deletedAt).toArray(), []) ?? [];
  const rawTasks = useLiveQuery(() => db.dailyTasks.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawCompletions = useLiveQuery(() => db.taskCompletions.filter(c => !c.deletedAt).toArray(), []) ?? [];
  const rawTodos = useLiveQuery(() => db.todos.filter(t => !t.deletedAt).toArray(), []) ?? [];
  const rawSleep = useLiveQuery(() => db.sleepSessions.filter(s => !s.deletedAt).toArray(), []) ?? [];
  const rawVacation = useLiveQuery(() => db.vacationDays.toArray(), []) ?? [];

  const vacationSet = useMemo(() => new Set(rawVacation.map(v => v.logicalDay)), [rawVacation]);
  const isVacation = vacationSet.has(todayStr);

  // 1. Live Ledger Totals
  const totals = useMemo(() => {
    const accsWithBalance: AccountWithBalance[] = rawAccounts.map(acc => {
      let balance = 0;
      if (acc.type === 'receivable') {
        balance = computeReceivableBalance(acc, rawPersonEntries.filter(e => e.personAccountId === acc.id));
      } else if (acc.type === 'payable') {
        balance = computePayableBalance(acc, rawPersonEntries.filter(e => e.personAccountId === acc.id));
      } else {
        balance = computeAccountBalance(acc, rawTransactions);
      }
      return {
        id: acc.id,
        type: acc.type,
        liquid: acc.liquid,
        inHand: acc.inHand,
        goalTarget: acc.goalTarget,
        balance,
      };
    });
    return computeTotals(accsWithBalance);
  }, [rawAccounts, rawTransactions, rawPersonEntries]);

  // People / Contacts
  const peopleAccounts = useMemo(() => {
    return rawAccounts.filter(a => a.type === 'receivable' || a.type === 'payable');
  }, [rawAccounts]);

  // 2. Tasks
  const taskStatus = useMemo(() => {
    return getDailyTasksStatus(rawTasks, rawCompletions, todayStr, isVacation);
  }, [rawTasks, rawCompletions, todayStr, isVacation]);

  const tasksScheduled = taskStatus.filter(t => t.scheduled).length;
  const tasksCompleted = taskStatus.filter(t => t.completed).length;

  const topStreak = useMemo(() => {
    let max = 0;
    for (const t of rawTasks) {
      const s = computeTaskStreak(t, rawCompletions, todayStr, vacationSet);
      if (s > max) max = s;
    }
    return max;
  }, [rawTasks, rawCompletions, todayStr, vacationSet]);

  // 3. Sleep
  const sleepSummary = useMemo(() => {
    return computeDailySleepSummary(todayStr, rawSleep);
  }, [todayStr, rawSleep]);

  // 4. Overdue Todos
  const overdueTodos = rawTodos.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr).length;

  // Formatting values
  const nw = formatPaise(totals.netWorth);
  const liq = formatPaise(totals.liquid);
  const hand = formatPaise(totals.cashInHand);
  const online = formatPaise(totals.online);

  // Recent 6 transactions
  const recentTransactions = useMemo(() => {
    return rawTransactions.slice(0, 6);
  }, [rawTransactions]);

  const accountMap = useMemo(() => {
    return new Map(rawAccounts.map(a => [a.id, a.name]));
  }, [rawAccounts]);

  return (
    <div className={styles.dashboard}>
      {/* ── Top Header Row with Pill Search & Notification Badges ── */}
      <header className={styles.topNavRow}>
        <div className={styles.searchPill}>
          <span style={{ fontSize: 13, opacity: 0.6 }}>🔍</span>
          <input
            type="text"
            placeholder="Search anything..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <span className={styles.kbdBadge}>⌘F</span>
        </div>

        <div className={styles.actionIconsGroup}>
          <Link to="/todos" className={styles.iconButton} aria-label="Notifications">
            <span>🔔</span>
            {overdueTodos > 0 && <span className={styles.badgeDot} />}
          </Link>
          <Link to="/settings" className={styles.iconButton} aria-label="Settings">
            <span>⚙</span>
          </Link>
        </div>
      </header>

      {/* ── 3-Column Payflow Grid Layout ── */}
      <div className={styles.mainGrid}>
        {/* ── LEFT COLUMN ── */}
        <div className={styles.column}>
          {/* Total Balance / Net Worth Hero Card */}
          <div className={styles.heroCard}>
            <div className={styles.heroTopRow}>
              <div>
                <div className={styles.heroLabel}>Total Balance</div>
                <div className={styles.heroSubLabel}>Available for use</div>
              </div>
              <div className={styles.currencyBadge}>
                <span>🇮🇳</span> INR
              </div>
            </div>

            {/* Nested Pure White Card for Liquid Cash */}
            <div className={styles.heroNestedCard}>
              <div className={styles.nestedFundsLabel}>Available Funds</div>
              <div className={styles.nestedFundsAmount}>
                {liq.whole}
                <span className={styles.nestedFundsDim}>{liq.decimal}</span>
              </div>

              <div className={styles.heroActionsRow}>
                <Link to="/ledger" className={styles.heroPillBtn}>
                  <span>↗</span> Cash: {hand.formatted}
                </Link>
                <Link to="/ledger" className={styles.heroPillBtn}>
                  <span>💳</span> Online: {online.formatted}
                </Link>
              </div>
            </div>

            <div style={{ padding: '10px 8px 0 8px', fontSize: 11, opacity: 0.6, display: 'flex', justifyContent: 'space-between' }}>
              <span>Total Net Worth</span>
              <span style={{ fontWeight: 600 }}>{nw.formatted}</span>
            </div>
          </div>

          {/* Recent People / Contacts Card */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>People & Debts</div>
                <div className={styles.cardSubTitle}>Send or request from list</div>
              </div>
              <Link to="/ledger" style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                ›
              </Link>
            </div>

            <div className={styles.contactsRow}>
              {peopleAccounts.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '6px 0' }}>
                  No contacts yet
                </div>
              ) : (
                peopleAccounts.slice(0, 5).map(person => (
                  <div
                    key={person.id}
                    className={styles.contactAvatar}
                    title={person.name}
                  >
                    {person.name.slice(0, 1).toUpperCase()}
                  </div>
                ))
              )}
            </div>

            <Link to="/ledger" className={styles.addContactBtn} style={{ display: 'block' }}>
              + Add new
            </Link>
          </div>
        </div>

        {/* ── MIDDLE COLUMN: Recent Transactions Table ── */}
        <div className={styles.column}>
          <div className={styles.whiteCard} style={{ minHeight: 380 }}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Transactions</div>
                <div className={styles.cardSubTitle}>View your recent activity</div>
              </div>
              <Link to="/ledger" style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-muted)' }}>
                View all
              </Link>
            </div>

            <div className={styles.txnTable}>
              {recentTransactions.length === 0 ? (
                <div style={{ padding: 'var(--sp-6)', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 13 }}>
                  No transactions logged yet.<br />Record your first entry in the Ledger.
                </div>
              ) : (
                recentTransactions.map(t => {
                  const amt = formatPaise(t.amount);
                  const isIncome = t.type === 'income';
                  const isTransfer = t.type === 'transfer';
                  const accName = accountMap.get(t.accountId) ?? 'Account';

                  return (
                    <div key={t.id} className={styles.txnRow}>
                      <div className={styles.txnIcon}>
                        {isIncome ? '↓' : isTransfer ? '⇄' : '↑'}
                      </div>
                      <div className={styles.txnInfo}>
                        <div className={styles.txnName}>{t.note || accName}</div>
                        <div className={styles.txnSub}>{t.date} · {accName}</div>
                      </div>
                      <div
                        className={`${styles.txnBadge} ${
                          isIncome ? styles.badgeReceived : styles.badgeSent
                        }`}
                      >
                        {isIncome ? 'Received' : isTransfer ? 'Transfer' : 'Payment'}
                      </div>
                      <div
                        className={styles.txnAmount}
                        style={{ color: isIncome ? 'var(--color-green)' : 'inherit' }}
                      >
                        {isIncome ? '+' : '-'}{amt.whole}
                        <span style={{ opacity: 0.5 }}>{amt.decimal}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Quick Stats & Quiet Charts ── */}
        <div className={styles.column}>
          {/* Daily Tasks Card */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Daily Routine</div>
                <div className={styles.cardSubTitle}>
                  {isVacation ? '🌴 Vacation Mode Active' : `${tasksCompleted} of ${tasksScheduled} completed`}
                </div>
              </div>
              <Link to="/tasks" style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                ›
              </Link>
            </div>

            <div className={styles.statBigNumber}>
              {tasksScheduled > 0 ? Math.round((tasksCompleted / tasksScheduled) * 100) : 0}%
            </div>

            {/* Visual 7-Day quiet chart bars */}
            <div className={styles.chartBarsRow}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => {
                const isTodayBar = idx === 4; // Visual highlight for today
                const barHeight = isTodayBar ? '85%' : `${40 + (idx * 9) % 50}%`;
                return (
                  <div key={idx} className={styles.chartBarCol}>
                    <div
                      className={`${styles.barPill} ${isTodayBar ? styles.barPillActive : ''}`}
                      style={{ height: barHeight }}
                    />
                    <span className={styles.barLabel}>{day}</span>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: varSp2(), fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Current Streak</span>
              <span style={{ fontWeight: 600, color: 'var(--color-charcoal)' }}>🔥 {topStreak} days</span>
            </div>
          </div>

          {/* Sleep & Recovery Card */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Sleep & Recovery</div>
                <div className={styles.cardSubTitle}>Last night's total</div>
              </div>
              <Link to="/sleep" style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                ›
              </Link>
            </div>

            <div className={styles.statBigNumber}>
              {sleepSummary.totalDurationHours}
              <span style={{ fontSize: 18, color: 'var(--color-text-muted)' }}>h</span>
            </div>

            {/* Sleep cycles indicator bar */}
            <div style={{ height: 6, background: 'var(--color-cream)', borderRadius: 3, display: 'flex', gap: 2, overflow: 'hidden' }}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    borderRadius: 2,
                    background: i < Math.floor(sleepSummary.totalCycles)
                      ? 'var(--color-charcoal)'
                      : 'transparent',
                  }}
                />
              ))}
            </div>

            <div style={{ marginTop: 10, fontSize: 12, display: 'flex', justifyContent: 'space-between', color: 'var(--color-text-muted)' }}>
              <span>{sleepSummary.totalCycles} cycles</span>
              <span style={{ color: sleepSummary.nightCoreMet ? 'var(--color-green)' : 'inherit', fontWeight: 500 }}>
                {sleepSummary.nightCoreMet ? '✓ Core met' : 'Below 6h target'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function varSp2() {
  return 8;
}
