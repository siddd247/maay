import { useMemo, useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Search,
  Bell,
  SlidersHorizontal,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowUpDown,
  Plus,
  MoreHorizontal,
  Flame,
} from 'lucide-react';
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
import LazyMiniBarChart from '../components/charts/LazyMiniBarChart';
import styles from './Dashboard.module.css';

// ── Seeded Demo Datasets for dev only (VITE_DEMO=1) ──
const DEMO_EXPENSE_DATA = [
  { label: 'Jan', value: 42, formatted: '₹4,200.00' },
  { label: 'Feb', value: 58, formatted: '₹5,800.00' },
  { label: 'Mar', value: 48, formatted: '₹4,800.00' },
  { label: 'Apr', value: 88, formatted: '₹12,345.25' },
  { label: 'May', value: 62, formatted: '₹6,200.00' },
  { label: 'Jun', value: 72, formatted: '₹7,200.00' },
];

const DEMO_INCOME_DATA = [
  { label: 'Jan', value: 50, formatted: '₹5,000.00' },
  { label: 'Feb', value: 65, formatted: '₹6,500.00' },
  { label: 'Mar', value: 55, formatted: '₹5,500.00' },
  { label: 'Apr', value: 92, formatted: '₹16,345.25' },
  { label: 'May', value: 70, formatted: '₹7,000.00' },
  { label: 'Jun', value: 80, formatted: '₹8,000.00' },
];

const DEMO_TRANSACTIONS = [
  { id: 'd1', name: 'Segment LLC', sub: '22 July 2024, 16:43 · #42148930', status: 'Received', amount: formatPaise(20000), isIncome: true, initials: 'SG', colorBg: '#E6F0FA', colorFg: '#1A73E8' },
  { id: 'd2', name: 'Kari Rasmussen', sub: '21 July 2024, 12:22 · #42142455', status: 'Sent', amount: formatPaise(2000), isIncome: false, initials: 'KR', colorBg: '#F3E8FF', colorFg: '#7C3AED' },
  { id: 'd3', name: 'FocalPoint', sub: '21 July 2024, 11:38 · #22242442', status: 'Payment', amount: formatPaise(2500), isIncome: false, initials: 'FP', colorBg: '#FCE7F3', colorFg: '#DB2777' },
  { id: 'd4', name: 'Nataly Craig', sub: '21 July 2024, 10:22 · #55348123', status: 'Received', amount: formatPaise(20000), isIncome: true, initials: 'NC', colorBg: '#E8F5E9', colorFg: '#2E7D32' },
  { id: 'd5', name: 'Lucy Jones', sub: '20 July 2024, 16:43 · #21248532', status: 'Received', amount: formatPaise(10000), isIncome: true, initials: 'LJ', colorBg: '#FEF3C7', colorFg: '#D97706' },
  { id: 'd6', name: 'Alec Dawson', sub: '20 July 2024, 18:43 · #42148555', status: 'Sent', amount: formatPaise(6400), isIncome: false, initials: 'AD', colorBg: '#EDE9FE', colorFg: '#6D28D9' },
  { id: 'd7', name: 'Kelly Williams', sub: '19 July 2024, 20:22 · #41213130', status: 'Sent', amount: formatPaise(12000), isIncome: false, initials: 'KW', colorBg: '#FEE2E2', colorFg: '#DC2626' },
];

const DEMO_CONTACTS = [
  { id: 'c1', name: 'Sarah', initial: 'S', bg: '#FCE7F3' },
  { id: 'c2', name: 'Rahul', initial: 'R', bg: '#FEF3C7' },
  { id: 'c3', name: 'David', initial: 'D', bg: '#E0F2FE' },
  { id: 'c4', name: 'Maya', initial: 'M', bg: '#DCFCE7' },
  { id: 'c5', name: 'Alex', initial: 'A', bg: '#F3E8FF' },
];

export default function DashboardPage() {
  const todayStr = logicalDay();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [exchangeFrom, setExchangeFrom] = useState('10000');
  const [exchangeTo, setExchangeTo] = useState('10000');

  // Live DB Queries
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

  // Keyboard shortcut: Cmd+F or Ctrl+F focuses search input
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

  // Compute live balances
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

  // Daily Tasks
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

  // Sleep
  const sleepSummary = useMemo(() => {
    return computeDailySleepSummary(todayStr, rawSleep);
  }, [todayStr, rawSleep]);

  // Overdue Todos
  const overdueTodos = rawTodos.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr).length;

  // Check demo flag (flag: VITE_DEMO=1 or dev fallback when DB empty)
  const isDemo =
    import.meta.env.VITE_DEMO === '1' ||
    (import.meta.env.DEV && rawAccounts.length === 0 && rawTransactions.length === 0);

  const displayLiquidPaise = isDemo ? 1824844 : totals.liquid;
  const displayNwPaise = isDemo ? 24500000 : totals.netWorth;
  const displayHandPaise = isDemo ? 850000 : totals.cashInHand;
  const displayOnlinePaise = isDemo ? 974844 : totals.online;

  const liq = formatPaise(displayLiquidPaise);
  const nw = formatPaise(displayNwPaise);
  const hand = formatPaise(displayHandPaise);
  const online = formatPaise(displayOnlinePaise);

  const accountMap = useMemo(() => {
    return new Map(rawAccounts.map(a => [a.id, a.name]));
  }, [rawAccounts]);

  // Filtered transactions list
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
    if (!searchQuery) return DEMO_TRANSACTIONS;
    return DEMO_TRANSACTIONS.filter(t => t.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [rawTransactions, searchQuery, accountMap]);

  // Contacts
  const displayContacts = useMemo(() => {
    if (peopleAccounts.length > 0) {
      return peopleAccounts.slice(0, 5).map(p => ({
        id: p.id,
        name: p.name,
        initial: p.name.slice(0, 1).toUpperCase(),
        bg: '#EDE8DE',
      }));
    }
    return DEMO_CONTACTS;
  }, [peopleAccounts]);

  const handleSwapExchange = () => {
    const temp = exchangeFrom;
    setExchangeFrom(exchangeTo);
    setExchangeTo(temp);
  };

  return (
    <div className={styles.dashboard}>
      {/* ── Top Header Row with Search Pill & Action Icons ── */}
      <header className={styles.topNavRow}>
        <div className={styles.searchPill}>
          <Search size={16} strokeWidth={1.5} className={styles.searchIcon} />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search anything..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <span className={styles.kbdBadge}>⌘ F</span>
        </div>

        <div className={styles.actionIconsGroup}>
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          >
            <Link to="/todos" className={styles.iconButton} aria-label="Notifications">
              <Bell size={18} strokeWidth={1.5} />
              {overdueTodos > 0 && <span className={styles.badgeDot} />}
            </Link>
          </motion.div>
          <motion.div
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
          >
            <Link to="/settings" className={styles.iconButton} aria-label="Settings">
              <SlidersHorizontal size={18} strokeWidth={1.5} />
            </Link>
          </motion.div>
        </div>
      </header>

      {/* ── 3-Column Payflow Grid Layout ── */}
      <div className={styles.mainGrid}>
        {/* ── COLUMN 1: Hero, Contacts & Widgets ── */}
        <div className={styles.column}>
          {/* Hero Card: Warm Charcoal with faint top radial glow & 2px lighter outer border */}
          <motion.div
            className={styles.heroCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.heroTopRow}>
              <div>
                <div className={styles.heroLabel}>Total Balance</div>
                <div className={styles.heroSubLabel}>Available for use</div>
              </div>
              <div className={styles.currencyBadge}>
                <span>🇮🇳</span>
                <span>INR</span>
                <ChevronDown size={12} strokeWidth={1.5} />
              </div>
            </div>

            {/* Nested White Card with hairline divider & 2 action buttons */}
            <div className={styles.heroNestedCard}>
              <div className={styles.nestedFundsLabel}>Available Funds</div>

              {/* Big Newsreader number (weight 300-400) with dimmed decimals (35% opacity), tabular numerals */}
              <div className={styles.nestedFundsAmount}>
                <span className={styles.newsreaderMain}>{liq.whole}</span>
                <span className={styles.newsreaderDim}>{liq.decimal}</span>
              </div>

              {/* Hairline Divider & Two Action Buttons */}
              <div className={styles.heroActionsRow}>
                <motion.div whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}>
                  <Link to="/ledger" className={styles.heroPillBtn}>
                    <div className={styles.pillIconCircle}>
                      <ArrowUpRight size={13} strokeWidth={1.5} />
                    </div>
                    <span>Cash: {hand.formatted}</span>
                  </Link>
                </motion.div>

                <motion.div whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}>
                  <Link to="/ledger" className={styles.heroPillBtn}>
                    <div className={styles.pillIconCircle}>
                      <ArrowDownLeft size={13} strokeWidth={1.5} />
                    </div>
                    <span>Online: {online.formatted}</span>
                  </Link>
                </motion.div>
              </div>
            </div>

            {/* Total Net Worth Row */}
            <div className={styles.heroFooter}>
              <span>Total Net Worth</span>
              <span className={styles.heroNwVal}>{nw.formatted}</span>
            </div>
          </motion.div>

          {/* Recent Contacts Card */}
          <motion.div
            className={styles.whiteCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>Recent Contacts</h3>
                <p className={styles.cardSubtitle}>Send or Request from your contact list</p>
              </div>
              <Link to="/ledger" className={styles.cardActionLink} aria-label="View Contacts">
                <ChevronRight size={16} strokeWidth={1.5} />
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
              <motion.button
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                className={styles.addContactBtn}
                onClick={() => navigate('/ledger')}
              >
                <Plus size={14} strokeWidth={1.5} />
                <span>Add new</span>
              </motion.button>

              <motion.button
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                className={styles.manageContactBtn}
                onClick={() => navigate('/ledger')}
              >
                <span>Manage</span>
              </motion.button>
            </div>
          </motion.div>

          {/* Dashed "Add or Manage widgets" Button */}
          <motion.button
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            className={styles.manageWidgetsBtn}
            onClick={() => navigate('/settings')}
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>Add or Manage widgets</span>
          </motion.button>
        </div>

        {/* ── COLUMN 2: Transactions Table (Fills Column) ── */}
        <div className={styles.column}>
          <motion.div
            className={`${styles.whiteCard} ${styles.transactionsCard}`}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>Transactions</h3>
                <p className={styles.cardSubtitle}>You can view your transaction history</p>
              </div>
              <div className={styles.tableHeaderActions}>
                <button
                  className={styles.miniIconBtn}
                  onClick={() => searchInputRef.current?.focus()}
                  aria-label="Search"
                >
                  <Search size={14} strokeWidth={1.5} />
                </button>
                <Link to="/ledger" className={styles.miniIconBtn} aria-label="Filter">
                  <SlidersHorizontal size={14} strokeWidth={1.5} />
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

            {/* Table Rows */}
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
                    <MoreHorizontal size={15} strokeWidth={1.5} />
                  </div>
                </div>
              ))}
            </div>

            <Link to="/ledger" className={styles.viewAllTxnLink}>
              View all transactions
            </Link>
          </motion.div>
        </div>

        {/* ── COLUMN 3: Charts, Quick Actions & Routine (Fills Column) ── */}
        <div className={styles.column}>
          {/* Total Expenses Card with ECharts Bar Chart */}
          <motion.div
            className={styles.whiteCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Total Expences</h3>
              <MoreHorizontal size={15} strokeWidth={1.5} className={styles.cardMenuDots} />
            </div>

            <div className={styles.statRowWithBadge}>
              <div className={styles.statLargeVal}>₹72,421<span className={styles.dimCents}>.84</span></div>
              <span className={styles.badgeNegative}>-8% vs Prev year</span>
            </div>

            {/* ECharts Mini Bar Chart */}
            <LazyMiniBarChart
              data={DEMO_EXPENSE_DATA}
              peakIndex={3}
              peakTooltip="₹12,345.25"
              defaultBarColor="#F3E8C8"
              peakBarColor="#F5CE6C"
              height={90}
            />
          </motion.div>

          {/* Total Income Card with ECharts Bar Chart */}
          <motion.div
            className={styles.whiteCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Total Income</h3>
              <MoreHorizontal size={15} strokeWidth={1.5} className={styles.cardMenuDots} />
            </div>

            <div className={styles.statRowWithBadge}>
              <div className={styles.statLargeVal}>₹98,248<span className={styles.dimCents}>.44</span></div>
              <span className={styles.badgePositive}>+14% vs Prev year</span>
            </div>

            {/* ECharts Mini Bar Chart */}
            <LazyMiniBarChart
              data={DEMO_INCOME_DATA}
              peakIndex={3}
              peakTooltip="₹16,345.25"
              defaultBarColor="#EBE6DD"
              peakBarColor="#2A2724"
              height={90}
            />
          </motion.div>

          {/* Quick Actions / Currency & Account Transfer Card */}
          <motion.div
            className={styles.whiteCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>Exchange</h3>
                <p className={styles.cardSubtitle}>Quick currency & account transfer</p>
              </div>
              <MoreHorizontal size={15} strokeWidth={1.5} className={styles.cardMenuDots} />
            </div>

            <div className={styles.exchangeBox}>
              <div className={styles.exchangeInputRow}>
                <div className={styles.exchangeCurrencyChip}>
                  <span>🇮🇳</span>
                  <span>USD</span>
                  <ChevronDown size={12} strokeWidth={1.5} />
                </div>
                <input
                  type="text"
                  className={styles.exchangeInput}
                  value={exchangeFrom}
                  onChange={e => setExchangeFrom(e.target.value)}
                />
              </div>

              <div className={styles.exchangeSwapBtnWrapper}>
                <motion.button
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                  className={styles.exchangeSwapBtn}
                  onClick={handleSwapExchange}
                  title="Swap"
                  aria-label="Swap"
                >
                  <ArrowUpDown size={14} strokeWidth={1.5} />
                </motion.button>
              </div>

              <div className={styles.exchangeInputRow}>
                <div className={styles.exchangeCurrencyChip}>
                  <span>💶</span>
                  <span>EUR</span>
                  <ChevronDown size={12} strokeWidth={1.5} />
                </div>
                <input
                  type="text"
                  className={styles.exchangeInput}
                  value={exchangeTo}
                  onChange={e => setExchangeTo(e.target.value)}
                />
              </div>

              <div className={styles.exchangeFooterNotes}>
                <span>1.00 USD = 0.92 Euro</span>
                <span>Exchange Fee: $0.00</span>
              </div>

              <motion.button
                whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                className={styles.exchangeActionBtn}
                onClick={() => navigate('/ledger')}
              >
                Exchange
              </motion.button>
            </div>
          </motion.div>

          {/* Daily Routine & Recovery Status Card */}
          <motion.div
            className={styles.whiteCard}
            whileHover={shouldReduceMotion ? undefined : { y: -2 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
          >
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.cardTitle}>Daily Routine & Sleep</h3>
                <p className={styles.cardSubtitle}>
                  {isVacation ? 'Vacation Mode Active' : `${tasksCompleted} of ${tasksScheduled} tasks completed`}
                </p>
              </div>
              <Link to="/tasks" className={styles.cardActionLink}>
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>

            <div className={styles.routineStatRow}>
              <div className={styles.statLargeVal}>
                {tasksScheduled > 0 ? Math.round((tasksCompleted / tasksScheduled) * 100) : 100}%
              </div>
              <div className={styles.sleepStatSummary}>
                Sleep: <strong>{sleepSummary.totalDurationHours}h</strong> ({sleepSummary.totalCycles} cycles)
              </div>
            </div>

            {/* Spring Bar Fill (stiffness 300, damping 30) */}
            <div className={styles.springBarTrack}>
              <motion.div
                className={styles.springBarFill}
                initial={{ width: 0 }}
                animate={{
                  width: `${tasksScheduled > 0 ? Math.min(100, Math.round((tasksCompleted / tasksScheduled) * 100)) : 100}%`,
                }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.01 }
                    : { type: 'spring', stiffness: 300, damping: 30 }
                }
              />
            </div>

            <div className={styles.routineFooterRow}>
              <div className={styles.streakIndicator}>
                <Flame size={14} strokeWidth={1.5} color="#E05638" />
                <span>Streak: {topStreak} days</span>
              </div>
              <span className={sleepSummary.nightCoreMet ? styles.coreMetBadge : styles.coreUnderBadge}>
                {sleepSummary.nightCoreMet ? 'Core sleep met' : 'Target: 7.5h'}
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
