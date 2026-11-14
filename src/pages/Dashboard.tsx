import { useMemo, useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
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
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [exchangeFrom, setExchangeFrom] = useState('10000');
  const [exchangeTo, setExchangeTo] = useState('10000');
  const searchInputRef = useRef<HTMLInputElement>(null);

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

  // Keyboard shortcut: Cmd+F or Ctrl+F to focus search pill
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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
  const hasUserLedger = rawAccounts.length > 0 || rawTransactions.length > 0;
  const displayPaise = hasUserLedger ? totals.liquid : 1824844; // Default Payflow reference value if empty
  const nwPaise = hasUserLedger ? totals.netWorth : 24500000;
  const handPaise = hasUserLedger ? totals.cashInHand : 850000;
  const onlinePaise = hasUserLedger ? totals.online : 974844;

  const liq = formatPaise(displayPaise);
  const nw = formatPaise(nwPaise);
  const hand = formatPaise(handPaise);
  const online = formatPaise(onlinePaise);

  const accountMap = useMemo(() => {
    return new Map(rawAccounts.map(a => [a.id, a.name]));
  }, [rawAccounts]);

  // Filtered transactions (with Payflow sample fallback if user hasn't recorded entries yet)
  const displayTransactions = useMemo(() => {
    if (rawTransactions.length > 0) {
      const filtered = searchQuery
        ? rawTransactions.filter(t =>
            (t.note || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (accountMap.get(t.accountId) || '').toLowerCase().includes(searchQuery.toLowerCase())
          )
        : rawTransactions;
      return filtered.slice(0, 8).map(t => ({
        id: t.id,
        name: t.note || accountMap.get(t.accountId) || 'Transaction',
        sub: `${t.date} · ${accountMap.get(t.accountId) || 'Account'}`,
        status: t.type === 'income' ? 'Received' : t.type === 'transfer' ? 'Transfer' : 'Payment',
        amount: formatPaise(t.amount),
        isIncome: t.type === 'income',
        initials: (t.note || 'TX').slice(0, 2).toUpperCase(),
        colorBg: t.type === 'income' ? '#EBF7EE' : '#F4F1EC',
        colorFg: t.type === 'income' ? '#2B803E' : '#181615',
      }));
    }

    // Default Payflow reference sample transactions
    const samples = [
      { id: 's1', name: 'Segment LLC', sub: '22 July 2024, 16:43 · #42148930', status: 'Received', amount: formatPaise(20000), isIncome: true, initials: 'SG', colorBg: '#E6F0FA', colorFg: '#1A73E8' },
      { id: 's2', name: 'Kari Rasmussen', sub: '21 July 2024, 12:22 · #42142455', status: 'Sent', amount: formatPaise(2000), isIncome: false, initials: 'KR', colorBg: '#F3E8FF', colorFg: '#7C3AED' },
      { id: 's3', name: 'FocalPoint', sub: '21 July 2024, 11:38 · #22242442', status: 'Payment', amount: formatPaise(2500), isIncome: false, initials: 'FP', colorBg: '#FCE7F3', colorFg: '#DB2777' },
      { id: 's4', name: 'Nataly Craig', sub: '21 July 2024, 10:22 · #55348123', status: 'Received', amount: formatPaise(20000), isIncome: true, initials: 'NC', colorBg: '#E8F5E9', colorFg: '#2E7D32' },
      { id: 's5', name: 'Lucy Jones', sub: '20 July 2024, 16:43 · #21248532', status: 'Received', amount: formatPaise(10000), isIncome: true, initials: 'LJ', colorBg: '#FEF3C7', colorFg: '#D97706' },
      { id: 's6', name: 'Alec Dawson', sub: '20 July 2024, 18:43 · #42148555', status: 'Sent', amount: formatPaise(6400), isIncome: false, initials: 'AD', colorBg: '#EDE9FE', colorFg: '#6D28D9' },
      { id: 's7', name: 'Kelly Williams', sub: '19 July 2024, 20:22 · #41213130', status: 'Sent', amount: formatPaise(12000), isIncome: false, initials: 'KW', colorBg: '#FEE2E2', colorFg: '#DC2626' },
    ];
    if (!searchQuery) return samples;
    return samples.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [rawTransactions, searchQuery, accountMap]);

  // Sample contacts if none created
  const displayContacts = useMemo(() => {
    if (peopleAccounts.length > 0) {
      return peopleAccounts.slice(0, 5).map(p => ({
        id: p.id,
        name: p.name,
        initial: p.name.slice(0, 1).toUpperCase(),
        bg: '#EDE8DE',
      }));
    }
    return [
      { id: 'c1', name: 'Sarah', initial: 'S', bg: '#FCE7F3' },
      { id: 'c2', name: 'Rahul', initial: 'R', bg: '#FEF3C7' },
      { id: 'c3', name: 'David', initial: 'D', bg: '#E0F2FE' },
      { id: 'c4', name: 'Maya', initial: 'M', bg: '#DCFCE7' },
      { id: 'c5', name: 'Alex', initial: 'A', bg: '#F3E8FF' },
    ];
  }, [peopleAccounts]);

  const handleSwapExchange = () => {
    const temp = exchangeFrom;
    setExchangeFrom(exchangeTo);
    setExchangeTo(temp);
  };

  return (
    <div className={styles.dashboard}>
      {/* ── Top Header Row with Pill Search & Notification Badges ── */}
      <header className={styles.topNavRow}>
        <div className={styles.searchPill}>
          <span className={styles.searchIcon}>🔍</span>
          <input
            ref={searchInputRef}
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
        {/* ── COLUMN 1: Hero & Contacts ── */}
        <div className={styles.column}>
          {/* Total Balance / Net Worth Hero Card */}
          <div className={styles.heroCard}>
            <div className={styles.heroTopRow}>
              <div>
                <div className={styles.heroLabel}>Total Balance</div>
                <div className={styles.heroSubLabel}>Available for use</div>
              </div>
              <div className={styles.currencyBadge}>
                <span>🇮🇳</span> INR ⌵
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
                  <span className={styles.pillActionIcon}>↗</span>
                  <span>Cash: {hand.formatted}</span>
                </Link>
                <Link to="/ledger" className={styles.heroPillBtn}>
                  <span className={styles.pillActionIcon}>↙</span>
                  <span>Online: {online.formatted}</span>
                </Link>
              </div>
            </div>

            <div className={styles.heroFooter}>
              <span>Total Net Worth</span>
              <span className={styles.heroNwVal}>{nw.formatted}</span>
            </div>
          </div>

          {/* Recent People / Contacts Card */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Recent Contacts</div>
                <div className={styles.cardSubTitle}>Send or Request from your contact list</div>
              </div>
              <Link to="/ledger" className={styles.cardChevron} aria-label="View Contacts">
                ›
              </Link>
            </div>

            <div className={styles.contactsRow}>
              {displayContacts.map(person => (
                <div
                  key={person.id}
                  className={styles.contactAvatar}
                  style={{ background: person.bg }}
                  title={person.name}
                >
                  {person.initial}
                </div>
              ))}
            </div>

            <div className={styles.contactActionsRow}>
              <button
                className={styles.addContactBtn}
                onClick={() => navigate('/ledger')}
              >
                + Add new
              </button>
              <button
                className={styles.manageContactBtn}
                onClick={() => navigate('/ledger')}
              >
                Manage
              </button>
            </div>
          </div>

          {/* Add or Manage Widgets Button */}
          <button
            className={styles.manageWidgetsBtn}
            onClick={() => navigate('/settings')}
          >
            <span>⊞</span> Add or Manage widgets
          </button>
        </div>

        {/* ── COLUMN 2: Transactions Table ── */}
        <div className={styles.column}>
          <div className={styles.whiteCard} style={{ minHeight: 460 }}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Transactions</div>
                <div className={styles.cardSubTitle}>You can view your transaction history</div>
              </div>
              <div className={styles.tableHeaderActions}>
                <button
                  className={styles.miniIconBtn}
                  onClick={() => searchInputRef.current?.focus()}
                  aria-label="Search"
                >
                  🔍
                </button>
                <Link to="/ledger" className={styles.miniIconBtn} aria-label="Filter">
                  ⫧
                </Link>
              </div>
            </div>

            {/* Table Header Bar */}
            <div className={styles.txnTableHeader}>
              <span style={{ flex: 2 }}>Name</span>
              <span style={{ flex: 1.4 }}>Date</span>
              <span style={{ flex: 1 }}>Status</span>
              <span style={{ flex: 1, textAlign: 'right' }}>Amount</span>
              <span style={{ width: 24 }}></span>
            </div>

            <div className={styles.txnTable}>
              {displayTransactions.map(t => (
                <div key={t.id} className={styles.txnRow}>
                  <div className={styles.txnBrandCol} style={{ flex: 2 }}>
                    <div
                      className={styles.txnAvatar}
                      style={{ background: t.colorBg, color: t.colorFg }}
                    >
                      {t.initials}
                    </div>
                    <div className={styles.txnInfo}>
                      <div className={styles.txnName}>{t.name}</div>
                      <div className={styles.txnSub}>{t.sub}</div>
                    </div>
                  </div>

                  <div className={styles.txnDate} style={{ flex: 1.4 }}>
                    {t.sub.split(' · ')[0]}
                  </div>

                  <div style={{ flex: 1 }}>
                    <span
                      className={`${styles.statusDotText} ${
                        t.isIncome ? styles.statusReceived : styles.statusSent
                      }`}
                    >
                      <span className={styles.bulletDot}>●</span> {t.status}
                    </span>
                  </div>

                  <div
                    className={styles.txnAmount}
                    style={{
                      flex: 1,
                      textAlign: 'right',
                      color: t.isIncome ? 'var(--color-green)' : 'var(--color-charcoal)',
                    }}
                  >
                    {t.isIncome ? '+' : '-'}{t.amount.whole}
                    <span className={styles.dimCents}>{t.amount.decimal}</span>
                  </div>

                  <div className={styles.txnMenuBtn} style={{ width: 24, textAlign: 'right' }}>
                    ···
                  </div>
                </div>
              ))}
            </div>

            <Link to="/ledger" className={styles.viewAllTxnLink}>
              View all transactions
            </Link>
          </div>
        </div>

        {/* ── COLUMN 3: Expenses, Income, Exchange & Routine ── */}
        <div className={styles.column}>
          {/* Total Expenses Card with Yellow Capsule Bar Chart */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Total Expences</div>
              <span className={styles.cardMenuDots}>···</span>
            </div>

            <div className={styles.statRowWithBadge}>
              <div className={styles.statLargeVal}>₹72,421<span className={styles.dimCents}>.84</span></div>
              <span className={styles.badgeNegative}>-8% vs Prev year</span>
            </div>

            {/* Visual Gold Bar Chart with Floating Tooltip on Peak */}
            <div className={styles.capsuleChart}>
              <div className={styles.tooltipPeak}>₹12,345.25</div>
              <div className={styles.barsContainer}>
                {[
                  { m: 'Jan', h: 42, active: false },
                  { m: 'Feb', h: 58, active: false },
                  { m: 'Mar', h: 48, active: false },
                  { m: 'Apr', h: 88, active: true },
                  { m: 'May', h: 62, active: false },
                  { m: 'Jun', h: 72, active: false },
                ].map(bar => (
                  <div key={bar.m} className={styles.barCol}>
                    <div
                      className={`${styles.goldBarPill} ${bar.active ? styles.goldBarPeak : ''}`}
                      style={{ height: `${bar.h}%` }}
                    />
                    <span className={styles.chartMonthLabel}>{bar.m}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Total Income Card with Charcoal Capsule Bar Chart */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Total Income</div>
              <span className={styles.cardMenuDots}>···</span>
            </div>

            <div className={styles.statRowWithBadge}>
              <div className={styles.statLargeVal}>₹98,248<span className={styles.dimCents}>.44</span></div>
              <span className={styles.badgePositive}>+14% vs Prev year</span>
            </div>

            {/* Visual Charcoal Bar Chart with Floating Tooltip on Peak */}
            <div className={styles.capsuleChart}>
              <div className={styles.tooltipPeakCharcoal}>₹16,345.25</div>
              <div className={styles.barsContainer}>
                {[
                  { m: 'Jan', h: 50, active: false },
                  { m: 'Feb', h: 65, active: false },
                  { m: 'Mar', h: 55, active: false },
                  { m: 'Apr', h: 92, active: true },
                  { m: 'May', h: 70, active: false },
                  { m: 'Jun', h: 80, active: false },
                ].map(bar => (
                  <div key={bar.m} className={styles.barCol}>
                    <div
                      className={`${styles.darkBarPill} ${bar.active ? styles.darkBarPeak : ''}`}
                      style={{ height: `${bar.h}%` }}
                    />
                    <span className={styles.chartMonthLabel}>{bar.m}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Currency / Internal Account Exchange Card */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>Exchange</div>
              <span className={styles.cardMenuDots}>···</span>
            </div>

            <div className={styles.exchangeBox}>
              <div className={styles.exchangeInputRow}>
                <div className={styles.exchangeCurrencyChip}>
                  <span>🇮🇳</span> INR ⌵
                </div>
                <input
                  type="text"
                  className={styles.exchangeInput}
                  value={exchangeFrom}
                  onChange={e => setExchangeFrom(e.target.value)}
                />
              </div>

              <div className={styles.exchangeSwapBtnWrapper}>
                <button
                  className={styles.exchangeSwapBtn}
                  onClick={handleSwapExchange}
                  title="Swap"
                  aria-label="Swap"
                >
                  ⇅
                </button>
              </div>

              <div className={styles.exchangeInputRow}>
                <div className={styles.exchangeCurrencyChip}>
                  <span>💵</span> Cash ⌵
                </div>
                <input
                  type="text"
                  className={styles.exchangeInput}
                  value={exchangeTo}
                  onChange={e => setExchangeTo(e.target.value)}
                />
              </div>

              <div className={styles.exchangeFooterNotes}>
                <span>Instant internal transfer</span>
                <span>Fee: ₹0.00</span>
              </div>

              <button
                className={styles.exchangeActionBtn}
                onClick={() => navigate('/ledger')}
              >
                Exchange / Transfer
              </button>
            </div>
          </div>

          {/* Daily Routine & Recovery Status */}
          <div className={styles.whiteCard}>
            <div className={styles.cardHeader}>
              <div>
                <div className={styles.cardTitle}>Daily Routine & Sleep</div>
                <div className={styles.cardSubTitle}>
                  {isVacation ? '🌴 Vacation Mode Active' : `${tasksCompleted} of ${tasksScheduled} tasks completed`}
                </div>
              </div>
              <Link to="/tasks" className={styles.cardChevron}>
                ›
              </Link>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 6 }}>
              <div className={styles.statLargeVal}>
                {tasksScheduled > 0 ? Math.round((tasksCompleted / tasksScheduled) * 100) : 100}%
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Sleep: <strong style={{ color: 'var(--color-charcoal)' }}>{sleepSummary.totalDurationHours}h</strong> ({sleepSummary.totalCycles} cycles)
              </div>
            </div>

            <div style={{ marginTop: 8, height: 6, background: 'var(--color-cream)', borderRadius: 3, overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${tasksScheduled > 0 ? Math.min(100, Math.round((tasksCompleted / tasksScheduled) * 100)) : 100}%`,
                  background: 'var(--color-charcoal)',
                  borderRadius: 3,
                  transition: 'width 400ms var(--ease-spring)',
                }}
              />
            </div>

            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>Streak: 🔥 {topStreak} days</span>
              <span style={{ color: sleepSummary.nightCoreMet ? 'var(--color-green)' : 'inherit' }}>
                {sleepSummary.nightCoreMet ? '✓ Sleep core met' : 'Target: 7.5h'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
