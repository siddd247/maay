import { useMemo } from 'react';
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

function ProgressRing({ done, total }: { done: number; total: number }) {
  const pct = total === 0 ? 0 : Math.min(1, done / total);
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  return (
    <svg className={styles.progressRing} viewBox="0 0 56 56">
      <circle
        cx="28" cy="28" r={r}
        fill="none" stroke="var(--color-cream)" strokeWidth="4"
      />
      <circle
        cx="28" cy="28" r={r}
        fill="none" stroke="var(--color-charcoal)" strokeWidth="4"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: 'stroke-dashoffset 0.4s ease' }}
      />
      <text
        x="28" y="31"
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-body)"
        fill="var(--color-charcoal)"
      >
        {done}/{total}
      </text>
    </svg>
  );
}

export default function DashboardPage() {
  const todayStr = logicalDay();

  // Live queries across DB
  const rawAccounts = useLiveQuery(() => db.accounts.filter(a => !a.deletedAt).toArray(), []) ?? [];
  const rawTransactions = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).toArray(), []) ?? [];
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

  // 2. Live Tasks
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

  // 3. Live Sleep
  const sleepSummary = useMemo(() => {
    return computeDailySleepSummary(todayStr, rawSleep);
  }, [todayStr, rawSleep]);

  // 4. Live To-dos
  const overdueTodos = rawTodos.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr).length;
  const upcomingTodos = rawTodos.filter(t => !t.completed && (!t.dueDate || t.dueDate >= todayStr)).length;

  // Formatting values
  const nw = formatPaise(totals.netWorth);
  const liq = formatPaise(totals.liquid);
  const hand = formatPaise(totals.cashInHand);
  const online = formatPaise(totals.online);
  const owed = formatPaise(totals.owedToMe);
  const iowe = formatPaise(totals.iOwe);

  return (
    <div className={styles.dashboard}>
      <h1 className={styles.pageTitle}>Dashboard</h1>

      {/* Hero: Net Worth Card */}
      <Link to="/ledger" style={{ gridColumn: '1 / -1' }}>
        <div className={styles.heroCard}>
          <div className={styles.heroLabel}>Net Worth</div>
          <div className={styles.heroAmount}>
            {nw.whole}
            <span className={styles.heroDim}>{nw.decimal}</span>
          </div>

          <div className={styles.heroInner}>
            <div className={styles.heroSplit}>
              <div className={styles.heroSplitLabel}>Cash in Hand</div>
              <div className={styles.heroSplitAmount}>
                {hand.whole}
                <span className={styles.heroSplitDim}>{hand.decimal}</span>
              </div>
            </div>
            <div className={styles.heroSplit}>
              <div className={styles.heroSplitLabel}>Online (Bank & Wallets)</div>
              <div className={styles.heroSplitAmount}>
                {online.whole}
                <span className={styles.heroSplitDim}>{online.decimal}</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 'var(--sp-3)', fontSize: 13, opacity: 0.65 }}>
            Liquid Total: {liq.formatted}
          </div>
        </div>
      </Link>

      {/* Today's Tasks Card */}
      <Link to="/tasks" className={styles.widget}>
        <div className={styles.widgetTitle}>Today's Tasks</div>
        <div className={styles.taskRow}>
          <ProgressRing done={tasksCompleted} total={tasksScheduled} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 500 }}>
              {tasksCompleted} of {tasksScheduled} done
            </div>
            <div className={styles.widgetSub}>
              {topStreak > 0 ? `🔥 ${topStreak} day streak` : isVacation ? '🌴 Vacation Mode' : 'Keep the routine'}
            </div>
          </div>
        </div>
      </Link>

      {/* Last Night's Sleep Card */}
      <Link to="/sleep" className={styles.widget}>
        <div className={styles.widgetTitle}>Last Night's Sleep</div>
        <div className={styles.widgetBig}>
          {sleepSummary.totalDurationHours}
          <span className={styles.widgetBigDim}>h</span>
        </div>
        <div className={styles.widgetSub}>
          {sleepSummary.totalCycles} cycles {sleepSummary.nightCoreMet ? '· Night target met' : ''}
        </div>
      </Link>

      {/* To-dos Card */}
      <Link to="/todos" className={styles.widget}>
        <div className={styles.widgetTitle}>To-do</div>
        <div style={{ fontSize: 15 }}>
          {overdueTodos > 0 ? (
            <span style={{ color: 'var(--color-red)', fontWeight: 500 }}>
              {overdueTodos} overdue
            </span>
          ) : (
            <span style={{ color: 'var(--color-green)' }}>No overdue</span>
          )}
          {' · '}
          <span style={{ color: 'var(--color-text-muted)' }}>
            {upcomingTodos} upcoming
          </span>
        </div>
        <div className={styles.widgetSub}>
          Tap to view schedule & due dates
        </div>
      </Link>

      {/* Owed To Me / I Owe Card */}
      <Link to="/ledger" className={styles.widget}>
        <div className={styles.widgetTitle}>People & Debts</div>
        <div style={{ fontSize: 14 }}>
          <span style={{ color: 'var(--color-green)' }}>
            Owed to me: {owed.formatted}
          </span>
        </div>
        <div style={{ fontSize: 14, marginTop: 'var(--sp-1)' }}>
          <span style={{ color: 'var(--color-red)' }}>
            I owe: {iowe.formatted}
          </span>
        </div>
      </Link>
    </div>
  );
}
