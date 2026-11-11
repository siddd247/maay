import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { v4 as uuidv4 } from 'uuid';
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
  const [searchQuery, setSearchQuery] = useState('');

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

  const toggleVacation = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isVacation) {
      const match = rawVacation.find(v => v.logicalDay === todayStr);
      if (match) await db.vacationDays.delete(match.id);
    } else {
      await db.vacationDays.add({ id: uuidv4(), logicalDay: todayStr });
    }
  };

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

  // 5. Week Strip (Monday to Sunday)
  const weekDays = useMemo(() => {
    const today = new Date(todayStr + 'T12:00:00');
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const monOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + monOffset);

    const days = [];
    const compMap = new Set(rawCompletions.filter(c => c.completed && !c.deletedAt).map(c => c.logicalDay));

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const dStr = `${y}-${m}-${day}`;
      const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

      days.push({
        dateStr: dStr,
        dayNum: d.getDate(),
        label: dayLabels[i],
        isToday: dStr === todayStr,
        hasActivity: compMap.has(dStr),
      });
    }
    return days;
  }, [todayStr, rawCompletions]);

  // 6. Global Search Filter
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.toLowerCase();
    const matchedAccs = rawAccounts.filter(a => a.name.toLowerCase().includes(q));
    const matchedTodos = rawTodos.filter(t => t.title.toLowerCase().includes(q));
    const matchedTasks = rawTasks.filter(t => t.name.toLowerCase().includes(q));
    const matchedTxns = rawTransactions.filter(t => (t.note && t.note.toLowerCase().includes(q)));
    return {
      accounts: matchedAccs,
      todos: matchedTodos,
      tasks: matchedTasks,
      transactions: matchedTxns,
    };
  }, [searchQuery, rawAccounts, rawTodos, rawTasks, rawTransactions]);

  // Formatting values
  const nw = formatPaise(totals.netWorth);
  const liq = formatPaise(totals.liquid);
  const hand = formatPaise(totals.cashInHand);
  const online = formatPaise(totals.online);
  const owed = formatPaise(totals.owedToMe);
  const iowe = formatPaise(totals.iOwe);

  return (
    <div className={styles.dashboard}>
      {/* Top Header with Title, Search, and Alert Bell */}
      <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--sp-3)', marginBottom: 'var(--sp-2)' }}>
        <h1 className={styles.pageTitle} style={{ margin: 0 }}>Dashboard</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
          {/* Global search */}
          <input
            type="search"
            placeholder="Search accounts, tasks, notes..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--r-md)',
              border: '1px solid var(--color-cream)',
              background: 'var(--color-card)',
              fontSize: 13,
              width: 220,
            }}
          />

          {/* Alert Bell */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: 18, cursor: 'default' }}>🔔</span>
            {overdueTodos > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -6,
                  background: 'var(--color-red)',
                  color: '#fff',
                  borderRadius: '50%',
                  fontSize: 10,
                  fontWeight: 600,
                  width: 16,
                  height: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {overdueTodos}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Global Search Results overlay */}
      {searchResults && (
        <div style={{ gridColumn: '1 / -1', background: 'var(--color-card)', borderRadius: 'var(--r-lg)', padding: 'var(--sp-4)', boxShadow: 'var(--shadow-raised)', marginBottom: 'var(--sp-3)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--sp-2)' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-muted)' }}>Search Results</span>
            <button style={{ fontSize: 12, color: 'var(--color-text-muted)' }} onClick={() => setSearchQuery('')}>Clear</button>
          </div>
          {searchResults.accounts.length === 0 && searchResults.todos.length === 0 && searchResults.tasks.length === 0 && searchResults.transactions.length === 0 && (
            <div style={{ fontSize: 13, color: 'var(--color-text-muted)', padding: '8px 0' }}>No matching items found.</div>
          )}
          {searchResults.accounts.map(a => (
            <Link key={a.id} to="/ledger" style={{ display: 'block', padding: '4px 0', fontSize: 14 }}>
              💳 <strong>{a.name}</strong> ({a.type})
            </Link>
          ))}
          {searchResults.tasks.map(t => (
            <Link key={t.id} to="/tasks" style={{ display: 'block', padding: '4px 0', fontSize: 14 }}>
              ✓ <strong>{t.name}</strong> (Daily Task)
            </Link>
          ))}
          {searchResults.todos.map(td => (
            <Link key={td.id} to="/todos" style={{ display: 'block', padding: '4px 0', fontSize: 14 }}>
              ☐ <strong>{td.title}</strong> (To-do)
            </Link>
          ))}
          {searchResults.transactions.map(tx => (
            <Link key={tx.id} to="/ledger" style={{ display: 'block', padding: '4px 0', fontSize: 14 }}>
              ₹ {tx.note} — {formatPaise(tx.amount).formatted}
            </Link>
          ))}
        </div>
      )}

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

      {/* Week Strip */}
      <div style={{ gridColumn: '1 / -1', background: 'var(--color-card)', borderRadius: 'var(--r-lg)', padding: 'var(--sp-3) var(--sp-4)', boxShadow: 'var(--shadow-card)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)' }}>This Week</span>
        <div style={{ display: 'flex', gap: 'var(--sp-3)' }}>
          {weekDays.map(w => (
            <div
              key={w.dateStr}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                padding: '4px 8px',
                borderRadius: 'var(--r-sm)',
                background: w.isToday ? 'var(--color-charcoal)' : 'transparent',
                color: w.isToday ? '#fff' : 'inherit',
              }}
            >
              <span style={{ fontSize: 10, opacity: 0.6 }}>{w.label}</span>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{w.dayNum}</span>
              <span
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: '50%',
                  background: w.hasActivity ? (w.isToday ? '#fff' : 'var(--color-green)') : 'transparent',
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Today's Tasks Card with Vacation Toggle */}
      <Link to="/tasks" className={styles.widget}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-3)' }}>
          <div className={styles.widgetTitle} style={{ margin: 0 }}>Today's Tasks</div>
          <button
            type="button"
            onClick={toggleVacation}
            style={{
              fontSize: 11,
              padding: '2px 8px',
              borderRadius: 'var(--r-sm)',
              background: isVacation ? 'var(--color-charcoal)' : 'var(--color-cream)',
              color: isVacation ? '#fff' : 'var(--color-text)',
              fontWeight: 500,
            }}
          >
            {isVacation ? '🌴 Vacation On' : 'Vacation'}
          </button>
        </div>

        <div className={styles.taskRow}>
          <ProgressRing done={tasksCompleted} total={tasksScheduled} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 500 }}>
              {tasksCompleted} of {tasksScheduled} done
            </div>
            <div className={styles.widgetSub}>
              {topStreak > 0 ? `🔥 ${topStreak} day streak` : isVacation ? '🌴 Paused for vacation' : 'Keep the routine'}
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

        {/* Visual Cycle Bar */}
        <div style={{ height: 6, background: 'var(--color-cream)', borderRadius: 3, marginTop: 'var(--sp-3)', overflow: 'hidden', display: 'flex', gap: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                borderRadius: 2,
                background: i < Math.floor(sleepSummary.totalCycles)
                  ? 'var(--color-charcoal)'
                  : i < sleepSummary.totalCycles
                  ? 'var(--color-text-muted)'
                  : 'transparent',
              }}
            />
          ))}
        </div>

        <div className={styles.widgetSub} style={{ marginTop: 'var(--sp-2)' }}>
          {sleepSummary.totalCycles} cycles {sleepSummary.nightCoreMet ? '· Night core met' : ''}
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
