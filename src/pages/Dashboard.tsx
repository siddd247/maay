import { useMemo, useState, useEffect, useRef, useCallback, useContext } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { motion, AnimatePresence, useScroll, useTransform, useSpring, animate } from 'framer-motion';
import {
  Search,
  Bell,
  ChevronRight,
  ChevronDown,
  ArrowUpRight,
  ArrowDownLeft,
  Flame,
  Palmtree,
  Check,
  CheckCircle2,
  Circle,
  Plus,
  Building2,
  Moon,
  Sun,
  Zap,
  Sparkles,
  BookOpen,
  Laptop,
  Activity,
  CircleDot,
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Transaction, type TxnType } from '../db';
import { logicalDay } from '../logic/dates';
import { formatPaise, formatPaiseCompact } from '../logic/money';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  computeTotals,
  getPersonSummary,
  getOpenDues,
  type AccountWithBalance,
} from '../logic/ledger';
import { getDailyTasksStatus, computeTaskStreak } from '../logic/tasks';
import { computeDailySleepSummary } from '../logic/sleep';
import NotificationsPopover, { type NotificationItem } from '../components/notifications/NotificationsPopover';
import { PageSkeletonFallback } from '../components/ui';
import Sheet from '../components/ui/Sheet';
import TransactionForm from '../components/ledger/TransactionForm';
import {
  useReducedMotionSafe,
  ScrollContainerContext,
  fadeUpVariants,
  badgePopVariants,
  listItemVariants,
  staggerContainerVariants,
  SPRINGS,
} from '../lib/motion';
import { AnimatedMoney, AnimatedNumber } from '../components/ui/AnimatedNumber';
import { usePointerShift } from '../components/ui/Parallax';
import styles from './Dashboard.module.css';

// Session-level flag to animate preview cards on first mount only
let hasDashboardEverMountedInSession = false;

// ── Generic Maay Demo Datasets (VITE_DEMO=1 only) ──
const DEMO_TASKS = [
  { id: 'd-t-1', name: 'Morning run 5km', completed: true },
  { id: 'd-t-2', name: 'Read 20 pages', completed: true },
  { id: 'd-t-3', name: 'Project work', completed: false },
];

const DEMO_TODOS = [
  { id: 'd-td-1', title: 'Pay electricity bill', due: 'Today', isOverdue: false, priority: 'high' },
  { id: 'd-td-2', title: 'Renew domain name', due: 'Tomorrow', isOverdue: false, priority: 'med' },
  { id: 'd-td-3', title: 'Car service appointment', due: '18 Nov', isOverdue: false, priority: 'low' },
];

const DEMO_PEOPLE = [
  { id: 'd-p-1', name: 'Rahul Sharma', balance: 2500000, latestDate: '2026-11-15' },
  { id: 'd-p-2', name: 'Aman Deep', balance: -2098500, latestDate: '2026-11-14' },
  { id: 'd-p-3', name: 'Priya Patel', balance: 150000, latestDate: '2026-11-13' },
  { id: 'd-p-8', name: 'Vikram Mehta', balance: 450000, latestDate: '2026-11-12' },
  { id: 'd-p-6', name: 'Kavita Menon', balance: 320000, latestDate: '2026-11-10' },
  { id: 'd-p-10', name: 'Arjun Nair', balance: 210000, latestDate: '2026-11-08' },
  { id: 'd-p-5', name: 'Rohan Gupta', balance: -75000, latestDate: '2026-11-05' },
  { id: 'd-p-7', name: 'Ananya Roy', balance: -120000, latestDate: '2026-11-02' },
  { id: 'd-p-11', name: 'Tanvi Kapoor', balance: -90000, latestDate: '2026-10-28' },
  { id: 'd-p-9', name: 'Sneha Rao', balance: -50000, latestDate: '2026-10-20' },
  { id: 'd-p-12', name: 'Devendra Joshi', balance: 0, latestDate: null },
  { id: 'd-p-4', name: 'Siddharth V.', balance: 0, latestDate: null },
];

const DEMO_PEOPLE_LARGE = [
  { id: 'd-pl-1', name: 'Dr. Vikramaditya Singhania', balance: 999999900, latestDate: '2026-11-15' },
  { id: 'd-pl-2', name: 'Aman Deep Sharma', balance: -25000000, latestDate: '2026-11-14' },
  { id: 'd-pl-3', name: 'Priya Lakshmi Patel', balance: 12500000, latestDate: '2026-11-13' },
  { id: 'd-pl-8', name: 'Vikramaditya Rao Mehta', balance: 45000000, latestDate: '2026-11-12' },
  { id: 'd-pl-6', name: 'Kavita Narayanan Menon', balance: 32000000, latestDate: '2026-11-10' },
  { id: 'd-pl-10', name: 'Arjun Somasekhar Nair', balance: 21000000, latestDate: '2026-11-08' },
  { id: 'd-pl-5', name: 'Rohan Chandrashekhar Gupta', balance: -7500000, latestDate: '2026-11-05' },
  { id: 'd-pl-7', name: 'Ananya Shrikant Roy', balance: -12000000, latestDate: '2026-11-02' },
  { id: 'd-pl-11', name: 'Tanvi Rajesh Kapoor', balance: -9000000, latestDate: '2026-10-28' },
  { id: 'd-pl-9', name: 'Sneha Muralidhar Rao', balance: -5000000, latestDate: '2026-10-20' },
  { id: 'd-pl-12', name: 'Devendra Joshi', balance: 0, latestDate: null },
  { id: 'd-pl-4', name: 'Siddharth Venkatesh', balance: 0, latestDate: null },
];

function formatIndianCompactPaise(paise: number): { display: string; full: string } {
  return {
    display: formatPaiseCompact(paise),
    full: formatPaise(paise).formatted,
  };
}

function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '';
  const today = logicalDay();
  if (dateStr === today) return 'Today';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return `${day} ${months[mIdx] ?? ''}`;
  }
  return dateStr;
}

function sanitizeTaskName(name: string): string {
  return name.replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
}

function getCleanRoutineIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('meditat') || n.includes('breath') || n.includes('zen') || n.includes('mindful') || n.includes('yoga')) {
    return <Sparkles size={13} strokeWidth={1.5} className={styles.taskIconClean} />;
  }
  if (n.includes('read') || n.includes('book') || n.includes('study') || n.includes('learn')) {
    return <BookOpen size={13} strokeWidth={1.5} className={styles.taskIconClean} />;
  }
  if (n.includes('work') || n.includes('code') || n.includes('proj') || n.includes('deep')) {
    return <Laptop size={13} strokeWidth={1.5} className={styles.taskIconClean} />;
  }
  if (n.includes('run') || n.includes('walk') || n.includes('gym') || n.includes('exercise') || n.includes('workout')) {
    return <Activity size={13} strokeWidth={1.5} className={styles.taskIconClean} />;
  }
  return <CircleDot size={12} strokeWidth={1.5} className={styles.taskIconClean} />;
}

function IndiaFlagIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}>
      <clipPath id="in-flag-clip">
        <circle cx="16" cy="16" r="16" />
      </clipPath>
      <g clipPath="url(#in-flag-clip)">
        <rect y="0" width="32" height="10.67" fill="#FF9933" />
        <rect y="10.67" width="32" height="10.67" fill="#FFFFFF" />
        <rect y="21.34" width="32" height="10.67" fill="#138808" />
        <circle cx="16" cy="16" r="3.6" fill="none" stroke="#000080" strokeWidth="0.8" />
        <circle cx="16" cy="16" r="1" fill="#000080" />
        <line x1="16" y1="12.4" x2="16" y2="19.6" stroke="#000080" strokeWidth="0.5" />
        <line x1="12.4" y1="16" x2="19.6" y2="16" stroke="#000080" strokeWidth="0.5" />
        <line x1="13.45" y1="13.45" x2="18.55" y2="18.55" stroke="#000080" strokeWidth="0.5" />
        <line x1="13.45" y1="18.55" x2="18.55" y2="13.45" stroke="#000080" strokeWidth="0.5" />
      </g>
    </svg>
  );
}

function USFlagIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ borderRadius: '50%', flexShrink: 0, display: 'block' }}>
      <clipPath id="us-flag-clip">
        <circle cx="16" cy="16" r="16" />
      </clipPath>
      <g clipPath="url(#us-flag-clip)">
        <rect width="32" height="32" fill="#FFFFFF" />
        <rect y="0" width="32" height="2.46" fill="#B22234" />
        <rect y="4.92" width="32" height="2.46" fill="#B22234" />
        <rect y="9.85" width="32" height="2.46" fill="#B22234" />
        <rect y="14.77" width="32" height="2.46" fill="#B22234" />
        <rect y="19.69" width="32" height="2.46" fill="#B22234" />
        <rect y="24.62" width="32" height="2.46" fill="#B22234" />
        <rect y="29.54" width="32" height="2.46" fill="#B22234" />
        <rect width="14" height="17.23" fill="#3C3B6E" />
        <circle cx="3.5" cy="3.5" r="0.9" fill="#FFFFFF" />
        <circle cx="7" cy="3.5" r="0.9" fill="#FFFFFF" />
        <circle cx="10.5" cy="3.5" r="0.9" fill="#FFFFFF" />
        <circle cx="5.25" cy="6.5" r="0.9" fill="#FFFFFF" />
        <circle cx="8.75" cy="6.5" r="0.9" fill="#FFFFFF" />
        <circle cx="3.5" cy="9.5" r="0.9" fill="#FFFFFF" />
        <circle cx="7" cy="9.5" r="0.9" fill="#FFFFFF" />
        <circle cx="10.5" cy="9.5" r="0.9" fill="#FFFFFF" />
        <circle cx="5.25" cy="12.5" r="0.9" fill="#FFFFFF" />
        <circle cx="8.75" cy="12.5" r="0.9" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

function AnimatedFunds({
  paise,
  currency,
  decimalClassName = '',
}: {
  paise: number;
  currency: 'INR' | 'USD';
  decimalClassName?: string;
}) {
  const shouldReduce = useReducedMotionSafe();
  const [currentPaise, setCurrentPaise] = useState(paise);
  const prevPaiseRef = useRef(paise);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (shouldReduce) {
      setCurrentPaise(paise);
      prevPaiseRef.current = paise;
      return;
    }

    const prev = isFirstRender.current ? 0 : prevPaiseRef.current;
    isFirstRender.current = false;
    prevPaiseRef.current = paise;

    if (prev === paise) {
      setCurrentPaise(paise);
      return;
    }

    const controls = animate(prev, paise, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setCurrentPaise(Math.round(latest)),
    });

    return () => controls.stop();
  }, [paise, shouldReduce]);

  const { whole, decimal } = formatPaise(currentPaise);
  const symbol = currency === 'USD' ? '$' : '₹';
  const displayWhole = whole.replace('₹', symbol);

  return (
    <span
      style={{
        fontVariantNumeric: 'tabular-nums',
        fontFeatureSettings: '"tnum"',
      }}
    >
      <span>{displayWhole}</span>
      <span className={decimalClassName}>{decimal}</span>
    </span>
  );
}

export default function DashboardPage() {
  const todayStr = logicalDay();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotionSafe();
  const shouldAnimateEntrance = useRef(!hasDashboardEverMountedInSession).current;
  useEffect(() => {
    hasDashboardEverMountedInSession = true;
  }, []);

  const heroPointer = usePointerShift();
  const scrollContainerRef = useContext(ScrollContainerContext);
  const { scrollY } = useScroll({ container: scrollContainerRef });

  // Spring-smoothed scroll parallax for butter-like physical motion on scroll
  const rawHeroContentY = useTransform(scrollY, [0, 260], [0, shouldReduceMotion ? 0 : 12]);
  const rawHeroBgY = useTransform(scrollY, [0, 260], [0, shouldReduceMotion ? 0 : 20]);
  const heroContentY = useSpring(rawHeroContentY, { stiffness: 260, damping: 28, mass: 0.5 });
  const heroBgY = useSpring(rawHeroBgY, { stiffness: 220, damping: 28, mass: 0.6 });

  // Combine pointer depth and scroll transforms for authentic 3D spatial parallax
  const heroCombinedContentY = useTransform(
    [heroContentY, heroPointer.contentY],
    ([sY, pY]: number[]) => sY + pY
  );
  const heroCombinedBgY = useTransform(
    [heroBgY, heroPointer.bgY],
    ([sY, pY]: number[]) => sY + pY
  );

  const rawHeaderY = useTransform(scrollY, [0, 90], [0, shouldReduceMotion ? 0 : -4]);
  const rawHeaderOpacity = useTransform(scrollY, [0, 140], [1, shouldReduceMotion ? 1 : 0.94]);
  const headerY = useSpring(rawHeaderY, { stiffness: 300, damping: 30 });

  const [isConfirmingSleep, setIsConfirmingSleep] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Currency Selector State for Total Balance Card
  const [currency, setCurrency] = useState<'INR' | 'USD'>('INR');
  const [showCurrencyMenu, setShowCurrencyMenu] = useState(false);
  const currencyDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showCurrencyMenu) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (currencyDropdownRef.current && !currencyDropdownRef.current.contains(e.target as Node)) {
        setShowCurrencyMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showCurrencyMenu]);

  // Live DB Queries
  const rawAccountsQuery = useLiveQuery(() => db.accounts.filter(a => !a.deletedAt).toArray(), []);
  const rawTransactionsQuery = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).reverse().sortBy('date'), []);
  const rawCategoriesQuery = useLiveQuery(() => db.categories.filter(c => !c.deletedAt).toArray(), []);
  const rawPersonEntriesQuery = useLiveQuery(() => db.personEntries.filter(e => !e.deletedAt).toArray(), []);
  const rawTasksQuery = useLiveQuery(() => db.dailyTasks.filter(t => !t.deletedAt).toArray(), []);
  const rawCompletionsQuery = useLiveQuery(() => db.taskCompletions.filter(c => !c.deletedAt).toArray(), []);
  const rawTodosQuery = useLiveQuery(() => db.todos.filter(t => !t.deletedAt).toArray(), []);
  const rawSleepQuery = useLiveQuery(() => db.sleepSessions.filter(s => !s.deletedAt).toArray(), []);
  const rawVacationQuery = useLiveQuery(() => db.vacationDays.toArray(), []);
  const rawSettingsQuery = useLiveQuery(() => db.appSettings.toArray(), []);

  const isLoaded =
    rawAccountsQuery !== undefined &&
    rawTransactionsQuery !== undefined &&
    rawTasksQuery !== undefined &&
    rawTodosQuery !== undefined;

  const rawAccounts = rawAccountsQuery ?? [];
  const rawTransactions = rawTransactionsQuery ?? [];
  const rawCategories = rawCategoriesQuery ?? [];
  const rawPersonEntries = rawPersonEntriesQuery ?? [];
  const rawTasks = rawTasksQuery ?? [];
  const rawCompletions = rawCompletionsQuery ?? [];
  const rawTodos = rawTodosQuery ?? [];
  const rawSleep = rawSleepQuery ?? [];
  const rawVacation = rawVacationQuery ?? [];
  const rawSettings = rawSettingsQuery ?? [];

  // Compact Preview & Quick Entry States
  const [previewTxn, setPreviewTxn] = useState<Transaction | null>(null);
  const [showQuickEntrySheet, setShowQuickEntrySheet] = useState(false);
  const [editingDashboardTxn, setEditingDashboardTxn] = useState<Transaction | null>(null);
  const [formDefaultType, setFormDefaultType] = useState<TxnType>('expense');

  const vacationSet = useMemo(() => new Set(rawVacation.map(v => v.logicalDay)), [rawVacation]);
  const isVacation = vacationSet.has(todayStr);

  // Keyboard shortcut: Cmd+F or Ctrl+F focuses search input
  // Keyboard shortcut: G toggles dev-only 8px grid & card padding box overlay
  // Keyboard shortcut: O toggles dev-only overflow inspection overlay
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  const [showOverflowOverlay, setShowOverflowOverlay] = useState(false);
  const [overflowCount, setOverflowCount] = useState(0);

  const peopleCardRef = useRef<HTMLDivElement>(null);
  const peopleListRef = useRef<HTMLDivElement>(null);
  const [hasMoreBelow, setHasMoreBelow] = useState(false);

  const checkPeopleScroll = useCallback(() => {
    const el = peopleListRef.current;
    if (!el) return;
    const canScroll = el.scrollHeight > el.clientHeight + 1;
    const isAtBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
    setHasMoreBelow(canScroll && !isAtBottom);
  }, []);

  useEffect(() => {
    const el = peopleListRef.current;
    if (!el) return;
    checkPeopleScroll();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        checkPeopleScroll();
      });
      ro.observe(el);
    }

    el.addEventListener('scroll', checkPeopleScroll, { passive: true });
    window.addEventListener('resize', checkPeopleScroll);
    return () => {
      el.removeEventListener('scroll', checkPeopleScroll);
      window.removeEventListener('resize', checkPeopleScroll);
      if (ro) ro.disconnect();
    };
  }, [checkPeopleScroll]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (
        (e.key === 'g' || e.key === 'G') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setShowGridOverlay(prev => !prev);
      }
      if (
        (e.key === 'o' || e.key === 'O') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setShowOverflowOverlay(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Dev-only Overflow Scanner (Requirement 5)
  useEffect(() => {
    if (!showOverflowOverlay) {
      document.querySelectorAll(`.${styles.overflowHighlight}`).forEach(el => {
        el.classList.remove(styles.overflowHighlight);
      });
      setOverflowCount(0);
      return;
    }

    const checkOverflow = () => {
      let count = 0;
      const allEls = document.querySelectorAll(`.${styles.dashboardContainer} *`);
      allEls.forEach(el => {
        const htmlEl = el as HTMLElement;
        const style = window.getComputedStyle(htmlEl);
        const isIntentionalEllipsis =
          style.textOverflow === 'ellipsis' &&
          (style.overflow === 'hidden' || style.overflowX === 'hidden');
        if (
          htmlEl.scrollWidth > htmlEl.clientWidth + 1 &&
          htmlEl.clientWidth > 0 &&
          !isIntentionalEllipsis &&
          !htmlEl.classList.contains(styles.gridOverlay) &&
          !htmlEl.classList.contains(styles.overflowBadge)
        ) {
          htmlEl.classList.add(styles.overflowHighlight);
          console.warn('[Overflow Detected]', htmlEl, {
            scrollWidth: htmlEl.scrollWidth,
            clientWidth: htmlEl.clientWidth,
            className: htmlEl.className,
          });
          count++;
        } else {
          htmlEl.classList.remove(styles.overflowHighlight);
        }
      });
      setOverflowCount(count);
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [showOverflowOverlay]);

  // Demo Seed Flag (VITE_DEMO=1 only, or override via ?demo=0 / ?demo=1 / ?large=1)
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isLargeAmounts = searchParams?.get('large') === '1';
  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1' || isLargeAmounts) &&
    searchParams?.get('demo') !== '0' &&
    rawAccounts.length === 0 &&
    rawTransactions.length === 0;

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

  // People & Debts list: combines person accounts and bank accounts with loan/goal debt
  const peopleWithBalances = useMemo(() => {
    // 1. People Accounts
    const pAccs = rawAccounts.filter(a => a.type === 'receivable' || a.type === 'payable');
    const mappedPeople = pAccs.map(p => {
      const entries = rawPersonEntries.filter(e => e.personAccountId === p.id && !e.deletedAt);
      const summary = getPersonSummary(p, entries, todayStr);
      const isReceivable = p.type === 'receivable';

      return {
        id: p.id,
        name: p.name,
        type: p.type as 'receivable' | 'payable',
        isBankLoan: false,
        balance: summary.remaining, // positive = they owe / I owe
        status: summary.status, // 'settled' | 'pending' | 'overdue'
        isOverpaid: Boolean(summary.overpaid),
        nextDueDate: summary.nextDueDate,
        subtitle: isReceivable
          ? (summary.status === 'settled' ? 'settled' : 'owes you')
          : (summary.status === 'settled' ? 'settled' : 'you owe'),
      };
    });

    // 2. Bank Accounts with unfilled loan/goal debt
    const bankLoans = rawAccounts
      .filter(a => a.type === 'bank' && a.goalTarget != null && a.goalTarget > 0)
      .map(b => {
        const bal = computeAccountBalance(b, rawTransactions);
        const remainingDebt = Math.max((b.goalTarget ?? 0) - bal, 0);
        return {
          id: b.id,
          name: b.name,
          type: 'payable' as const,
          isBankLoan: true,
          balance: remainingDebt,
          status: remainingDebt === 0 ? ('settled' as const) : ('pending' as const),
          isOverpaid: false,
          nextDueDate: null,
          subtitle: remainingDebt === 0 ? 'Goal reached' : 'Bank loan deficit',
        };
      })
      .filter(b => b.balance > 0);

    const allDebts = [...mappedPeople, ...bankLoans];

    allDebts.sort((a, b) => {
      const rankA = a.status === 'overdue' ? 0 : a.status === 'pending' ? 1 : 2;
      const rankB = b.status === 'overdue' ? 0 : b.status === 'pending' ? 1 : 2;
      if (rankA !== rankB) return rankA - rankB;
      if (b.balance !== a.balance) return b.balance - a.balance;
      return a.name.localeCompare(b.name);
    });

    return allDebts;
  }, [rawAccounts, rawPersonEntries, rawTransactions, todayStr]);

  // 2. Tasks & Streak (Bug 1 fix: with 0 tasks, percentage is 0%, never 100%)
  const hasTasks = rawTasks.length > 0 || isDemoMode;
  const taskStatus = useMemo(() => {
    return getDailyTasksStatus(rawTasks, rawCompletions, todayStr, isVacation);
  }, [rawTasks, rawCompletions, todayStr, isVacation]);

  const tasksScheduled = isDemoMode && rawTasks.length === 0 ? 3 : taskStatus.filter(t => t.scheduled).length;
  const tasksCompleted = isDemoMode && rawTasks.length === 0 ? 2 : taskStatus.filter(t => t.completed).length;
  // If no tasks scheduled or created, pct is 0 (never 100%!)
  const taskPct = tasksScheduled > 0 ? Math.round((tasksCompleted / tasksScheduled) * 100) : 0;

  const topStreak = useMemo(() => {
    let max = 0;
    for (const t of rawTasks) {
      const s = computeTaskStreak(t, rawCompletions, todayStr, vacationSet);
      if (s > max) max = s;
    }
    return isDemoMode && max === 0 ? 5 : max;
  }, [rawTasks, rawCompletions, todayStr, vacationSet, isDemoMode]);

  // 3. Sleep Summary (Bug 2 fix: with no logs, show empty state, debt only when logs exist)
  const hasSleepLogs = rawSleep.length > 0 || isDemoMode;
  const sleepSummary = useMemo(() => {
    const summary = computeDailySleepSummary(todayStr, rawSleep);
    if (isDemoMode && rawSleep.length === 0) {
      return {
        ...summary,
        totalDurationHours: 7.5,
        totalCycles: 5,
        sleepDebtHours: 0,
        nightCoreMet: true,
      };
    }
    return summary;
  }, [todayStr, rawSleep, isDemoMode]);

  // Active sleep session and live elapsed duration
  const activeSleepSession = useMemo(() => {
    return rawSleep.find(s => !s.deletedAt && !s.wakeTime) || null;
  }, [rawSleep]);

  const [activeSleepElapsed, setActiveSleepElapsed] = useState('');
  useEffect(() => {
    if (!activeSleepSession) {
      setActiveSleepElapsed('');
      return;
    }
    const update = () => {
      const start = new Date(activeSleepSession.bedtime).getTime();
      const diff = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const hrs = Math.floor(diff / 3600);
      const mins = Math.floor((diff % 3600) / 60);
      setActiveSleepElapsed(`${hrs}h ${mins}m`);
    };
    update();
    const interval = setInterval(update, 30000);
    return () => clearInterval(interval);
  }, [activeSleepSession]);

  const handleStartSleep = async () => {
    setIsConfirmingSleep(true);
    setTimeout(async () => {
      try {
        const now = new Date().toISOString();
        await db.sleepSessions.add({
          id: uuidv4(),
          bedtime: now,
          wakeTime: '' as unknown as string,
          quality: 4,
          notes: null,
          isNap: false,
          logicalDay: todayStr,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      } catch (err) {
        console.error('Failed to start sleep tracking:', err);
      } finally {
        setIsConfirmingSleep(false);
      }
    }, shouldReduceMotion ? 0 : 350);
  };

  const handleWakeUp = async () => {
    if (!activeSleepSession) return;
    const nowIso = new Date().toISOString();
    await db.sleepSessions.update(activeSleepSession.id, {
      wakeTime: nowIso,
      quality: 4,
      updatedAt: nowIso,
    });
  };

  const handleQuickNap = async () => {
    const wakeDate = new Date();
    const bedDate = new Date(wakeDate.getTime() - 30 * 60 * 1000);
    await db.sleepSessions.add({
      id: uuidv4(),
      bedtime: bedDate.toISOString(),
      wakeTime: wakeDate.toISOString(),
      quality: 4,
      notes: 'Quick power nap (30m)',
      isNap: true,
      logicalDay: todayStr,
      createdAt: wakeDate.toISOString(),
      updatedAt: wakeDate.toISOString(),
      deletedAt: null,
    });
  };

  // 4. Todos
  const overdueTodos = rawTodos.filter(t => !t.completed && t.dueDate && t.dueDate < todayStr);
  const dueTodayTodos = rawTodos.filter(t => !t.completed && t.dueDate === todayStr);
  const upcomingTodos = rawTodos.filter(t => !t.completed && (!t.dueDate || t.dueDate > todayStr));
  const dashboardTodos = [...overdueTodos, ...dueTodayTodos, ...upcomingTodos].slice(0, 3);

  // Notifications State & Derivation (Strictly from real Dexie data)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [lastSeenAt, setLastSeenAt] = useState<number>(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem('maay_last_seen_notifications') : null;
    return stored ? parseInt(stored, 10) : 0;
  });
  const bellButtonRef = useRef<HTMLButtonElement>(null);

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    const now = new Date();
    const currentHour = now.getHours();

    // 1. Overdue to-dos
    for (const t of rawTodos) {
      if (!t.completed && t.dueDate && t.dueDate < todayStr) {
        items.push({
          id: `todo-overdue-${t.id}`,
          title: t.title,
          subtitle: `Overdue · due ${formatShortDate(t.dueDate)}`,
          time: 'Overdue',
          type: 'todo',
          link: '/todos',
          timestamp: t.createdAt || now.toISOString(),
        });
      }
    }

    // 2. To-dos due today
    for (const t of rawTodos) {
      if (!t.completed && t.dueDate === todayStr) {
        items.push({
          id: `todo-today-${t.id}`,
          title: t.title,
          subtitle: t.dueTime ? `Due today at ${t.dueTime}` : 'Due today',
          time: 'Today',
          type: 'todo',
          link: '/todos',
          timestamp: t.createdAt || now.toISOString(),
        });
      }
    }

    // 3. Payments due within 3 days or overdue (using getOpenDues)
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 3);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    const threeDaysStr = `${y}-${m}-${d}`;

    const nonDeletedPeople = rawAccounts.filter(
      a => !a.deletedAt && (a.type === 'receivable' || a.type === 'payable'),
    );

    for (const personAcc of nonDeletedPeople) {
      const pEntries = rawPersonEntries.filter(
        e => e.personAccountId === personAcc.id && !e.deletedAt,
      );
      const openDues = getOpenDues(personAcc, pEntries);

      for (const due of openDues) {
        if (due.dueDate <= threeDaysStr) {
          const origEntry = pEntries.find(e => e.id === due.entryId);
          const personName = personAcc.name || 'Contact';
          const formattedAmt = `₹${Math.round(due.outstanding / 100).toLocaleString('en-IN')}`;
          const isOverdue = due.dueDate < todayStr;
          const isDueToday = due.dueDate === todayStr;
          const timeLabel = isOverdue
            ? 'Overdue'
            : isDueToday
              ? 'Today'
              : formatShortDate(due.dueDate);
          const typeLabel = personAcc.type === 'receivable' ? 'Receivable' : 'Payable';

          items.push({
            id: `payment-${due.entryId}`,
            title: `Payment: ${personName}`,
            subtitle: `${typeLabel} ${formattedAmt}`,
            time: timeLabel,
            type: 'payment',
            link: '/ledger',
            timestamp: origEntry?.createdAt || now.toISOString(),
          });
        }
      }
    }

    // 4. Daily tasks not done after 8 PM (20:00)
    if (currentHour >= 20) {
      const incompleteTasks = taskStatus.filter(t => t.scheduled && !t.completed);
      if (incompleteTasks.length > 0) {
        items.push({
          id: `tasks-${todayStr}`,
          title: `${incompleteTasks.length} task${incompleteTasks.length > 1 ? 's' : ''} not completed`,
          subtitle: `Complete today's routine`,
          time: '8 PM',
          type: 'task',
          link: '/tasks',
          timestamp: `${todayStr}T20:00:00.000Z`,
        });
      }
    }

    // 5. No sleep logged for the last logical day after 10 AM (10:00)
    if (currentHour >= 10) {
      const todaySleep = rawSleep.filter(s => s.logicalDay === todayStr && !s.deletedAt);
      if (todaySleep.length === 0) {
        items.push({
          id: `sleep-${todayStr}`,
          title: 'No sleep logged',
          subtitle: `Record last night's sleep session`,
          time: '10 AM',
          type: 'sleep',
          link: '/sleep',
          timestamp: `${todayStr}T10:00:00.000Z`,
        });
      }
    }

    // 6. "Export your backup" if the last export was 7 or more days ago
    const backupSetting = rawSettings.find(s => s.key === 'lastBackupExport');
    const lastBackupStr = backupSetting?.value;
    const isBackupStale = !lastBackupStr || (now.getTime() - new Date(lastBackupStr).getTime() >= 7 * 24 * 60 * 60 * 1000);
    if (isBackupStale) {
      items.push({
        id: `backup-${todayStr}`,
        title: 'Export your backup',
        subtitle: lastBackupStr ? 'Last backup was over 7 days ago' : 'No backup exported yet',
        time: 'Reminder',
        type: 'backup',
        link: '/settings',
        timestamp: now.toISOString(),
      });
    }

    return items;
  }, [rawTodos, todayStr, rawPersonEntries, rawAccounts, taskStatus, rawSleep, rawSettings]);

  const unseenNotificationsCount = useMemo(() => {
    return notifications.filter(item => {
      const itemTime = new Date(item.timestamp).getTime();
      return itemTime > lastSeenAt;
    }).length;
  }, [notifications, lastSeenAt]);

  const handleOpenNotifications = () => {
    setIsNotificationsOpen(prev => {
      const next = !prev;
      if (next) {
        const now = Date.now();
        setLastSeenAt(now);
        localStorage.setItem('maay_last_seen_notifications', String(now));
      }
      return next;
    });
  };

  const handleMarkAllAsRead = () => {
    const now = Date.now();
    setLastSeenAt(now);
    localStorage.setItem('maay_last_seen_notifications', String(now));
  };

  // Formatting Money Values
  const liqPaise = isLargeAmounts ? 68500000 : isDemoMode ? 14465000 : totals.liquid;
  const iOwnPaise = isLargeAmounts ? 1259567800 : isDemoMode ? 34120100 : totals.iOwn;
  const iOwePaise = isLargeAmounts ? 25000000 : isDemoMode ? 2098500 : totals.iOwe;
  const netDebtPaise = isLargeAmounts ? 1234567800 : isDemoMode ? 32021600 : totals.netWorth;

  const iOwnCompact = formatIndianCompactPaise(iOwnPaise);
  const iOweCompact = formatIndianCompactPaise(iOwePaise);
  const netDebtCompact = formatIndianCompactPaise(netDebtPaise);

  const accountMap = useMemo(() => {
    return new Map(rawAccounts.map(a => [a.id, a.name]));
  }, [rawAccounts]);

  const categoryMap = useMemo(() => {
    const map = new Map(rawCategories.map(c => [c.id, c.name]));
    if (isDemoMode) {
      map.set('salary', 'Salary');
      map.set('groceries', 'Groceries');
      map.set('dining', 'Dining & Food');
      map.set('shopping', 'Shopping & Books');
      map.set('freelance', 'Freelance');
    }
    return map;
  }, [rawCategories, isDemoMode]);

  // Actions
  const handleToggleVacation = async () => {
    if (isVacation) {
      await db.vacationDays.where('logicalDay').equals(todayStr).delete();
    } else {
      await db.vacationDays.add({
        id: uuidv4(),
        logicalDay: todayStr,
      });
    }
  };

  const handleToggleTodo = async (todoId: string, currentStatus: boolean) => {
    await db.todos.update(todoId, {
      completed: !currentStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleTask = async (taskId: string, isCompleted: boolean) => {
    if (isCompleted) {
      await db.taskCompletions
        .filter(c => c.taskId === taskId && c.logicalDay === todayStr && !c.deletedAt)
        .modify({ deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    } else {
      await db.taskCompletions.add({
        id: uuidv4(),
        taskId,
        logicalDay: todayStr,
        completed: true,
        value: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      });
    }
  };

  if (!isLoaded) {
    return <PageSkeletonFallback hasHero />;
  }

  return (
    <div className={`${styles.dashboardContainer} ${showGridOverlay ? styles.gridOverlayActive : ''}`}>
      {showGridOverlay && (
        <>
          <div className={styles.gridOverlay} />
          <div className={styles.gridBadge}>
            <span className={styles.gridDot} />
            <span>8px Grid & Padding Box [G]</span>
          </div>
        </>
      )}

      {showOverflowOverlay && (
        <div className={styles.overflowBadge}>
          <span className={overflowCount > 0 ? styles.overflowDot : styles.overflowDotOk} />
          <span>
            {overflowCount > 0
              ? `Overflow Check [O]: ${overflowCount} element${overflowCount > 1 ? 's' : ''} overflowing`
              : 'Overflow Check [O]: No overflow detected'}
          </span>
        </div>
      )}

      {/* ── Top Header Row with Search Pill & Action Icons (Smooth Scroll Parallax) ── */}
      <motion.header
        className={styles.topHeader}
        style={{ y: headerY, opacity: rawHeaderOpacity }}
      >
        <div className={styles.searchBar}>
          <Search size={15} strokeWidth={1.5} className={styles.searchIcon} />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search transactions..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
          <span className={styles.kbdShortcut}>⌘F</span>
        </div>

        <div className={styles.headerRight}>
          <motion.button
            ref={bellButtonRef}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
            className={styles.headerIconBtn}
            onClick={handleOpenNotifications}
            aria-label="Notifications"
            aria-expanded={isNotificationsOpen}
          >
            <Bell size={16} strokeWidth={1.5} />
            {unseenNotificationsCount > 0 && <span className={styles.alertDot} />}
          </motion.button>

          <NotificationsPopover
            isOpen={isNotificationsOpen}
            onClose={() => setIsNotificationsOpen(false)}
            items={notifications}
            onMarkAllAsRead={handleMarkAllAsRead}
            triggerRef={bellButtonRef}
          />
        </div>
      </motion.header>

      {/* ── 3 Balanced Columns (Hero + People; Today + Sleep; Recent + Todos + Week) ── */}
      <motion.div
        className={styles.columnsGrid}
        variants={shouldAnimateEntrance ? staggerContainerVariants : undefined}
        initial={shouldAnimateEntrance ? "initial" : false}
        animate="animate"
      >
        {/* ── COLUMN 1: Hero (content height) & Sleep & Recovery (fills the rest) ── */}
        <div className={`${styles.column} ${styles.column1}`}>
          {/* Card 1: Total Balance Hero Card with Parallax & Pointer Shift */}
          <motion.div
            className={`${styles.heroCard} ${styles.colHero}`}
            variants={shouldAnimateEntrance ? fadeUpVariants : undefined}
            onPointerMove={heroPointer.onPointerMove}
            onPointerLeave={heroPointer.onPointerLeave}
          >
            <motion.div
              className={styles.heroParallaxBg}
              style={{ x: heroPointer.bgX, y: heroCombinedBgY }}
            />
            <motion.div
              className={styles.heroInnerContent}
              style={{ x: heroPointer.contentX, y: heroCombinedContentY }}
            >
              {/* Header: Title "Total Balance", Subtitle "Available for use", Currency Selector Pill on right */}
              <div className={styles.heroTopRow}>
                <div className={styles.heroHeaderLeft}>
                  <h2 className={styles.heroPreLabel}>Total Balance</h2>
                  <span className={styles.heroSubText}>Available for use</span>
                </div>

                <div className={styles.currencySelectorWrapper} ref={currencyDropdownRef}>
                  <button
                    type="button"
                    className={styles.currencyBadge}
                    onClick={() => setShowCurrencyMenu((prev) => !prev)}
                    aria-label="Select currency"
                    aria-expanded={showCurrencyMenu}
                  >
                    {currency === 'USD' ? <USFlagIcon size={16} /> : <IndiaFlagIcon size={16} />}
                    <span className={styles.currencyCodeText}>{currency}</span>
                    <ChevronDown
                      size={13}
                      strokeWidth={2.2}
                      className={`${styles.currencyChevron} ${showCurrencyMenu ? styles.currencyChevronOpen : ''}`}
                    />
                  </button>

                  <AnimatePresence>
                    {showCurrencyMenu && (
                      <motion.div
                        className={styles.currencyDropdownMenu}
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                        transition={{ duration: 0.15 }}
                      >
                        <button
                          type="button"
                          className={`${styles.currencyOption} ${currency === 'INR' ? styles.currencyOptionActive : ''}`}
                          onClick={() => {
                            setCurrency('INR');
                            setShowCurrencyMenu(false);
                          }}
                        >
                          <IndiaFlagIcon size={16} />
                          <span className={styles.currencyOptionCode}>INR</span>
                          <span className={styles.currencyOptionSymbol}>₹</span>
                        </button>
                        <button
                          type="button"
                          className={`${styles.currencyOption} ${currency === 'USD' ? styles.currencyOptionActive : ''}`}
                          onClick={() => {
                            setCurrency('USD');
                            setShowCurrencyMenu(false);
                          }}
                        >
                          <USFlagIcon size={16} />
                          <span className={styles.currencyOptionCode}>USD</span>
                          <span className={styles.currencyOptionSymbol}>$</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Inner White Card: Available Funds + Big Amount + Equal Action Buttons */}
              <div className={styles.heroNestedWhite}>
                <div className={styles.fundsTopSection}>
                  <span className={styles.fundsLabel}>Available Funds</span>
                  <div className={styles.fundsAmount}>
                    <AnimatedFunds
                      paise={liqPaise}
                      currency={currency}
                      decimalClassName={styles.fundsDecimals}
                    />
                  </div>
                </div>

                {/* Bottom Row: Left: Expense (Send icon ↗), Right: Income (Request icon ↙) */}
                <div className={styles.heroActionButtonsRow}>
                  <motion.button
                    type="button"
                    className={styles.heroActionBtn}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate('/ledger?tab=transactions&type=expense&new=1')}
                  >
                    <div className={styles.heroBtnIconCircle}>
                      <ArrowUpRight size={10} strokeWidth={2.2} />
                    </div>
                    <span className={styles.heroBtnText}>Expense</span>
                  </motion.button>
                  <div className={styles.heroActionDivider} />
                  <motion.button
                    type="button"
                    className={styles.heroActionBtn}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate('/ledger?tab=transactions&type=income&new=1')}
                  >
                    <div className={styles.heroBtnIconCircle}>
                      <ArrowDownLeft size={10} strokeWidth={2.2} />
                    </div>
                    <span className={styles.heroBtnText}>Income</span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>

          {/* Card 2: Sleep & Recovery */}
          <motion.div
            className={`${styles.whiteCard} ${styles.colSleep}`}
            variants={shouldAnimateEntrance ? fadeUpVariants : undefined}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderLeft}>
                <h2 className={styles.cardTitle}>Sleep & Recovery</h2>
                <p className={styles.cardSub}>
                  {activeSleepSession
                    ? 'Session in progress'
                    : hasSleepLogs && sleepSummary.totalDurationHours > 0
                    ? "Last night's total"
                    : 'Track your sleep'}
                </p>
              </div>
              <Link to="/sleep" className={styles.cardActionIcon} aria-label="Sleep">
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>

            {/* Active sleep session notification box */}
            {activeSleepSession ? (
              <div className={styles.activeSleepCardBox}>
                <div className={styles.activeSleepHeader}>
                  <span className={styles.activeSleepBadge}>
                    <span className={styles.activeSleepPulse} />
                    Active Sleep Tracking
                  </span>
                  <span className={styles.activeSleepTimer}>{activeSleepElapsed || 'Tracking...'}</span>
                </div>
                <button
                  type="button"
                  className={`${styles.sleepPrimaryBtn} ${styles.sleepPrimaryBtnWake}`}
                  onClick={handleWakeUp}
                >
                  <Sun size={15} strokeWidth={2} />
                  <span>Wake Up & Log Sleep</span>
                </button>
              </div>
            ) : (
              <>
                <div className={styles.sleepHeroRow}>
                  <div className={styles.sleepBigNumber}>
                    <AnimatedNumber
                      value={sleepSummary.totalDurationHours > 0 ? sleepSummary.totalDurationHours : (isDemoMode ? 7.5 : 0)}
                      decimals={1}
                    />
                    <span className={styles.sleepUnit}>h</span>
                  </div>
                  <motion.div
                    className={styles.sleepBadgeGroup}
                    variants={badgePopVariants}
                    initial={shouldAnimateEntrance ? 'initial' : false}
                    animate="animate"
                  >
                    {sleepSummary.totalDurationHours === 0 && !isDemoMode ? (
                      <span className={styles.badgeNeutral}>Not logged</span>
                    ) : sleepSummary.totalDurationHours >= 7.5 || isDemoMode ? (
                      <span className={styles.badgeGood}>✓ Target Met</span>
                    ) : sleepSummary.nightCoreMet ? (
                      <span className={styles.badgeGood}>✓ Core Met</span>
                    ) : (
                      <span className={styles.badgeWarn}>Under 6h</span>
                    )}
                    <span className={styles.sleepDebtText}>
                      {sleepSummary.totalDurationHours === 0 && !isDemoMode
                        ? '7.5h daily target'
                        : sleepSummary.totalDurationHours >= 7.5 || isDemoMode
                        ? 'Optimal recovery'
                        : (sleepSummary.sleepDebtHours ?? 0) > 0
                        ? `+${sleepSummary.sleepDebtHours}h debt`
                        : '7.5h target'}
                    </span>
                  </motion.div>
                </div>

                {/* 90-min Cycle Bar */}
                <div className={styles.cycleBarWrapper}>
                  <div className={styles.cycleBarLabelRow}>
                    <span>90-min Sleep Cycles</span>
                    <span className={styles.cycleCountText}>
                      {sleepSummary.totalCycles > 0 ? `${sleepSummary.totalCycles} cycles` : isDemoMode ? '5 cycles' : '0 cycles'}
                    </span>
                  </div>
                  <div className={styles.cycleSegments}>
                    {Array.from({ length: 6 }).map((_, i) => {
                      const filled = i < Math.floor(sleepSummary.totalCycles > 0 ? sleepSummary.totalCycles : isDemoMode ? 5 : 0);
                      return (
                        <motion.div
                          key={i}
                          className={`${styles.cycleSegment} ${filled ? styles.cycleSegmentFilled : ''}`}
                          initial={shouldAnimateEntrance ? { scaleY: 0.3, opacity: 0 } : false}
                          animate={{ scaleY: 1, opacity: 1 }}
                          transition={{
                            delay: shouldReduceMotion ? 0 : 0.08 + i * 0.04,
                            duration: 0.28,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* Convenient Sleep Shortcuts */}
            {!activeSleepSession && (
              <div className={styles.sleepShortcutsSection}>
                <motion.button
                  type="button"
                  className={styles.sleepPrimaryBtn}
                  onClick={handleStartSleep}
                  whileTap={{ scale: 0.97 }}
                  whileHover={{ y: -1 }}
                  transition={SPRINGS.spring}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isConfirmingSleep ? (
                      <motion.span
                        key="confirming"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Sparkles size={14} />
                        <span>Starting sleep tracking...</span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key="normal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <Moon size={14} strokeWidth={2} />
                        <span>I'm Going to Sleep</span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>

                <div className={styles.sleepSecondaryActionsRow}>
                  <motion.button
                    type="button"
                    className={styles.sleepSecondaryBtn}
                    onClick={handleQuickNap}
                    title="Quick 30-minute nap"
                    whileTap={{ scale: 0.97 }}
                    whileHover={{ y: -1 }}
                  >
                    <Zap size={12} strokeWidth={1.5} />
                    <span>+ 30m Nap</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    className={styles.sleepSecondaryBtn}
                    onClick={() => navigate('/sleep')}
                    title="Open full sleep logger"
                    whileTap={{ scale: 0.97 }}
                    whileHover={{ y: -1 }}
                  >
                    <Plus size={12} strokeWidth={1.5} />
                    <span>Log Sleep</span>
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        </div>

        {/* ── COLUMN 2: To-do List (Higher) & Daily Tasks (Lower) ── */}
        <div className={`${styles.column} ${styles.column2}`}>
          {/* Card 3: To-do List (Positioned higher in middle section) */}
          <motion.div
            className={`${styles.whiteCard} ${styles.colTodo}`}
            variants={shouldAnimateEntrance ? fadeUpVariants : undefined}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderLeft}>
                <h2 className={styles.cardTitle}>To-do List</h2>
                <p className={styles.cardSub}>
                  {isDemoMode && rawTodos.length === 0
                    ? '1 due today · 2 upcoming'
                    : overdueTodos.length > 0
                      ? `${overdueTodos.length} overdue · ${dueTodayTodos.length} due today`
                      : `${dueTodayTodos.length} due today`}
                </p>
              </div>
              <Link to="/todos" className={styles.cardActionIcon} aria-label="To-dos">
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>

            <div className={styles.todoListContainer}>
              <AnimatePresence initial={false}>
                {(rawTodos.length > 0 ? dashboardTodos : isDemoMode ? DEMO_TODOS : []).map(todo => {
                  const isOverdue = 'isOverdue' in todo ? todo.isOverdue : todo.dueDate && todo.dueDate < todayStr;
                  const isDueToday = 'due' in todo ? todo.due === 'Today' : todo.dueDate === todayStr;
                  const isCompleted = 'completed' in todo ? todo.completed : false;

                  return (
                    <motion.div
                      key={todo.id}
                      layout
                      variants={listItemVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className={`${styles.todoItemRow} ${isCompleted ? styles.todoItemDone : ''}`}
                      onClick={() => handleToggleTodo(todo.id, isCompleted)}
                    >
                      <motion.button
                        className={styles.todoCheckBtn}
                        aria-label="Toggle"
                        whileTap={{ scale: 0.85 }}
                        transition={SPRINGS.badge}
                      >
                        {isCompleted ? (
                          <motion.span
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={SPRINGS.badge}
                          >
                            <CheckCircle2 size={14} color="var(--color-green)" />
                          </motion.span>
                        ) : (
                          <Circle size={14} color="var(--color-text-dim)" />
                        )}
                      </motion.button>
                      <span
                        className={styles.todoTitleText}
                        style={{
                          opacity: isCompleted ? 0.45 : 1,
                          textDecoration: isCompleted ? 'line-through' : 'none',
                          transition: 'opacity 0.22s ease',
                        }}
                      >
                        {todo.title}
                      </span>
                      <span className={`${styles.todoTag} ${isOverdue ? styles.tagOverdue : isDueToday ? styles.tagToday : ''}`}>
                        {isOverdue ? 'Overdue' : isDueToday ? 'Today' : 'due' in todo ? todo.due : formatShortDate(todo.dueDate ?? undefined)}
                      </span>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              {rawTodos.length === 0 && !isDemoMode && (
                <div className={styles.emptyCardCentered}>
                  <CheckCircle2 size={24} strokeWidth={1.5} color="var(--color-text-muted)" />
                  <p className={styles.emptyCardText}>All caught up! No pending to-dos.</p>
                  <Link to="/todos" className={styles.emptyCardLink}>+ Add a to-do</Link>
                </div>
              )}
            </div>

            <div className={styles.todoFooterRow}>
              <motion.button
                className={styles.quickAddTodoBtn}
                whileTap={{ scale: 0.97 }}
                whileHover={{ y: -1 }}
                onClick={() => navigate('/todos')}
              >
                + Add to-do
              </motion.button>
            </div>
          </motion.div>

          {/* Card 4: Daily Tasks (Lower empty space with clean routine icons) */}
          <motion.div
            className={`${styles.whiteCard} ${styles.colRoutine}`}
            variants={shouldAnimateEntrance ? fadeUpVariants : undefined}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderLeft}>
                <h2 className={styles.cardTitle}>Daily Tasks</h2>
                {hasTasks && (
                  <p className={styles.cardSub}>
                    {isVacation
                      ? 'Vacation Mode Active'
                      : `${tasksCompleted} of ${tasksScheduled} tasks done`}
                  </p>
                )}
              </div>
              <Link to="/tasks" className={styles.cardActionIcon} aria-label="Tasks">
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>

            {hasTasks ? (
              <>
                <div className={styles.taskOverviewRow}>
                  <div className={styles.taskRingWrapper}>
                    <svg className={styles.taskRingSvg} viewBox="0 0 36 36">
                      <path
                        className={styles.ringTrack}
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={styles.ringFill}
                        strokeDasharray={`${taskPct}, 100`}
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <span className={styles.ringText}>{taskPct}%</span>
                  </div>

                  <div className={styles.taskMetaCol}>
                    <motion.div
                      className={styles.streakBadge}
                      variants={badgePopVariants}
                      initial={shouldAnimateEntrance ? 'initial' : false}
                      animate="animate"
                    >
                      <Flame size={13} strokeWidth={1.5} color="#D94438" />
                      <span>{topStreak} days streak</span>
                    </motion.div>
                    <motion.button
                      className={`${styles.vacationToggle} ${isVacation ? styles.vacationActive : ''}`}
                      onClick={handleToggleVacation}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Palmtree size={12} strokeWidth={1.5} />
                      <span>{isVacation ? 'Vacation ON' : 'Vacation Mode'}</span>
                    </motion.button>
                  </div>
                </div>

                {/* Tasks List with clean Lucide icons (emojis removed) */}
                <div className={styles.todayTasksList}>
                  <AnimatePresence initial={false}>
                    {(rawTasks.length > 0 ? taskStatus.slice(0, 3) : DEMO_TASKS.slice(0, 3)).map(task => {
                      const isDone = 'completed' in task ? task.completed : false;
                      const taskId = 'task' in task ? task.task.id : task.id;
                      const rawName = 'task' in task ? task.task.name : task.name;
                      const cleanName = sanitizeTaskName(rawName);
                      const taskType = 'task' in task ? task.task.type : undefined;
                      const targetAmt = 'task' in task ? task.task.targetAmount : undefined;
                      const unit = 'task' in task ? task.task.unit : undefined;
                      const currentVal = 'currentValue' in task ? task.currentValue : undefined;

                      return (
                        <motion.div
                          key={taskId}
                          layout
                          variants={listItemVariants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          className={`${styles.miniTaskRow} ${isDone ? styles.miniTaskDone : ''}`}
                          onClick={() => handleToggleTask(taskId, isDone)}
                        >
                          <motion.div
                            className={styles.taskCheckCircle}
                            whileTap={{ scale: 0.8 }}
                            transition={SPRINGS.badge}
                          >
                            {isDone ? (
                              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={SPRINGS.badge}>
                                <Check size={11} strokeWidth={2.5} />
                              </motion.span>
                            ) : null}
                          </motion.div>
                          {getCleanRoutineIcon(cleanName)}
                          <span
                            className={styles.taskRowName}
                            style={{
                              opacity: isDone ? 0.45 : 1,
                              transition: 'opacity 0.22s ease',
                            }}
                          >
                            {cleanName}
                          </span>
                          {taskType === 'amount' && targetAmt && (
                            <span className={styles.taskAmountBadge}>
                              {currentVal ?? (isDone ? targetAmt : 0)}/{targetAmt} {unit || ''}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </>
            ) : (
              <div className={styles.emptyCardCentered}>
                <div className={styles.emptyDashedRing}>0%</div>
                <p className={styles.emptyCardText}>No tasks created yet.</p>
                <Link to="/tasks" className={styles.emptyCardLink}>+ Add your first task</Link>
              </div>
            )}
          </motion.div>
        </div>

        {/* ── COLUMN 3: People & Debts (Running Balance Tracker) ── */}
        <div className={`${styles.column} ${styles.column3}`}>
          {/* Card 5: People & Debts */}
          <motion.div
            ref={peopleCardRef}
            className={`${styles.whiteCard} ${styles.colPeople}`}
            variants={shouldAnimateEntrance ? fadeUpVariants : undefined}
          >
            <div className={styles.cardHeader}>
              <div className={styles.cardHeaderLeft}>
                <h2 className={styles.cardTitle}>People & Debts</h2>
                <p className={styles.cardSub}>Running balance tracker</p>
              </div>
              <Link to="/ledger" className={styles.cardActionIcon} aria-label="People">
                <ChevronRight size={16} strokeWidth={1.5} />
              </Link>
            </div>

            {/* 3 Summary Stats (I Own, I Owe, Net balance) with animated count-up */}
            <div className={styles.debtSummaryGrid}>
              <div className={styles.debtStatBox}>
                <span className={styles.debtStatLabel}>I Own</span>
                <span className={styles.debtStatValGreen} title={iOwnCompact.full}>
                  <AnimatedMoney paise={iOwnPaise} />
                </span>
              </div>
              <div className={styles.debtStatBox}>
                <span className={styles.debtStatLabel}>I Owe</span>
                <span className={styles.debtStatValRed} title={iOweCompact.full}>
                  <AnimatedMoney paise={iOwePaise} />
                </span>
              </div>
              <div className={styles.debtStatBox}>
                <span className={styles.debtStatLabel}>
                  <span className={styles.labelFull}>Net balance</span>
                  <span className={styles.labelShort}>Net</span>
                </span>
                <span
                  className={netDebtPaise >= 0 ? styles.debtStatValGreen : styles.debtStatValRed}
                  title={netDebtCompact.full}
                >
                  <AnimatedMoney paise={netDebtPaise} />
                </span>
              </div>
            </div>

            {/* Active People List (Scrollable, 52px rows, tabindex 0) */}
            <div
              ref={peopleListRef}
              className={`${styles.peopleList} ${hasMoreBelow ? styles.peopleListFadeBottom : ''}`}
              tabIndex={0}
              role="region"
              aria-label="People & debts list"
            >
              {(() => {
                const list = peopleWithBalances.length > 0
                  ? peopleWithBalances
                  : isLargeAmounts
                    ? DEMO_PEOPLE_LARGE
                    : isDemoMode
                      ? DEMO_PEOPLE
                      : [];

                if (list.length === 0) {
                  return (
                    <div className={styles.emptyCardCentered}>
                      <p className={styles.emptyCardText}>No debts recorded yet.</p>
                      <Link to="/ledger" className={styles.emptyCardLink}>+ Add people in Ledger</Link>
                    </div>
                  );
                }

                return (
                  <AnimatePresence initial={false}>
                    {list.map(person => {
                      const isReceivable = 'type' in person ? person.type === 'receivable' : person.balance > 0;
                      const bal = person.balance;
                      const isSettled = ('status' in person && person.status === 'settled') || bal === 0;
                      const isOverdue = 'status' in person && person.status === 'overdue';
                      const isBank = 'isBankLoan' in person && Boolean(person.isBankLoan);
                      const formatted = formatPaise(Math.abs(bal));

                      return (
                        <motion.div
                          key={person.id}
                          layout
                          variants={listItemVariants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          className={styles.personRow}
                          style={{ cursor: 'pointer', opacity: isSettled ? 0.6 : 1 }}
                          onClick={() => {
                            if (isBank) {
                              navigate(`/ledger?account=${person.id}`);
                            } else {
                              navigate(`/ledger?person=${person.id}`);
                            }
                          }}
                        >
                          <div className={styles.personAvatar}>
                            {isBank ? <Building2 size={16} /> : person.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div className={styles.personInfo}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className={styles.personName}>{person.name}</span>
                              {isOverdue && (
                                <span style={{ fontSize: 10, fontWeight: 600, color: '#C62828', background: '#FFEBEE', padding: '1px 6px', borderRadius: 999 }}>
                                  Overdue
                                </span>
                              )}
                              {isBank && (
                                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--color-text-muted)', background: 'var(--color-canvas)', padding: '1px 6px', borderRadius: 999 }}>
                                  Bank
                                </span>
                              )}
                            </div>
                            <span style={{ fontSize: 11, color: isSettled ? 'var(--color-text-muted)' : isReceivable ? '#2E7D32' : '#C62828', fontWeight: 500 }}>
                              {'subtitle' in person && person.subtitle ? person.subtitle : (isSettled ? 'settled' : isReceivable ? 'owes you' : 'you owe')}
                            </span>
                          </div>
                          {isSettled ? (
                            <span className={styles.personSettled}>Settled</span>
                          ) : (
                            <span
                              className={styles.personAmount}
                              style={{ color: isReceivable ? 'var(--color-green)' : 'var(--color-red)' }}
                            >
                              {isReceivable ? `+${formatted.formatted}` : `-${formatted.formatted}`}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                );
              })()}
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* Transaction Details Compact Preview Sheet */}
      <Sheet
        open={!!previewTxn}
        onOpenChange={(open) => !open && setPreviewTxn(null)}
        title="Transaction Details"
      >
        {previewTxn && (
          <div className={styles.previewContainer}>
            <div className={styles.previewHero}>
              <span
                className={
                  previewTxn.type === 'income'
                    ? styles.previewAmtGreen
                    : previewTxn.type === 'expense'
                      ? styles.previewAmtRed
                      : styles.previewAmtCharcoal
                }
              >
                {previewTxn.type === 'income' ? '+' : previewTxn.type === 'expense' ? '-' : ''}
                {formatPaise(previewTxn.amount).formatted}
              </span>
              <span className={styles.previewBadge}>
                {previewTxn.type.charAt(0).toUpperCase() + previewTxn.type.slice(1)}
              </span>
            </div>

            <div className={styles.previewGrid}>
              <div className={styles.previewRow}>
                <span className={styles.previewLabel}>Note</span>
                <span className={styles.previewVal}>{previewTxn.note || '—'}</span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewLabel}>Account</span>
                <span className={styles.previewVal}>{accountMap.get(previewTxn.accountId) || '—'}</span>
              </div>
              {previewTxn.toAccountId && (
                <div className={styles.previewRow}>
                  <span className={styles.previewLabel}>To Account</span>
                  <span className={styles.previewVal}>{accountMap.get(previewTxn.toAccountId) || '—'}</span>
                </div>
              )}
              {previewTxn.categoryId && (
                <div className={styles.previewRow}>
                  <span className={styles.previewLabel}>Category</span>
                  <span className={styles.previewVal}>
                    {categoryMap.get(previewTxn.categoryId) || previewTxn.categoryId}
                  </span>
                </div>
              )}
              <div className={styles.previewRow}>
                <span className={styles.previewLabel}>Date</span>
                <span className={styles.previewVal}>{previewTxn.date}</span>
              </div>
            </div>

            <div className={styles.previewActions}>
              <button
                type="button"
                className={styles.previewEditBtn}
                onClick={() => {
                  setEditingDashboardTxn(previewTxn);
                  setFormDefaultType(previewTxn.type);
                  setPreviewTxn(null);
                  setShowQuickEntrySheet(true);
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={styles.previewDeleteBtn}
                onClick={async () => {
                  if (confirm('Delete this transaction?')) {
                    const now = new Date().toISOString();
                    await db.transactions.update(previewTxn.id, {
                      deletedAt: now,
                    });
                    const linked = await db.personEntries.filter((e) => (e as any).transferTxnId === previewTxn.id).toArray();
                    for (const e of linked) {
                      await db.personEntries.update(e.id, { deletedAt: now, updatedAt: now });
                    }
                    setPreviewTxn(null);
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* Quick-Entry Transaction Sheet */}
      <Sheet
        open={showQuickEntrySheet}
        onOpenChange={(open) => {
          setShowQuickEntrySheet(open);
          if (!open) setEditingDashboardTxn(null);
        }}
        title={editingDashboardTxn ? 'Edit Transaction' : 'New Transaction'}
      >
        <TransactionForm
          transaction={editingDashboardTxn}
          defaultType={formDefaultType}
          availableAccounts={rawAccounts.length > 0 ? rawAccounts : undefined}
          onSave={() => {
            setShowQuickEntrySheet(false);
            setEditingDashboardTxn(null);
          }}
          onSaveAndAddAnother={() => {
            // Keep open
          }}
          onCancel={() => {
            setShowQuickEntrySheet(false);
            setEditingDashboardTxn(null);
          }}
        />
      </Sheet>
    </div>
  );
}
