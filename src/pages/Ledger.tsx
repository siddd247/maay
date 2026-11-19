import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Building2,
  Smartphone,
  TrendingUp,
  Coins,
  Gem,
  Edit2,
  Trash2,
  Calendar,
  X,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  db,
  type Account,
  type Transaction,
  type PersonEntry,
  type AccountType,
  type TxnType,
} from '../db';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  computeTotals,
  getGoalStatus,
  getPersonHistory,
  getPersonSummary,
  groupAccountsByClass,
  computeNetWorthChange,
  computeMonthStats,
  filterTransactions,
  getAccountHistory,
  type AccountWithBalance,
} from '../logic/ledger';
import { formatPaise, formatPaiseCompact, parseToPaise } from '../logic/money';
import { formatDateStandard, formatDateRelative, formatDateShort } from '../logic/formatDate';
import { logicalDay } from '../logic/dates';
import {
  PageShell,
  PageHeader,
  StatCard,
  StatRow,
  SegmentedTabs,
  Sheet,
  EmptyState,
  Chip,
  Switch,
  AmountField,
  PageSkeletonFallback,
} from '../components/ui';
import { listItemVariants } from '../lib/motion';
import MiniBarChart from '../components/charts/MiniBarChart';
import NetWorthTrendChart, { type TrendDataPoint } from '../components/charts/NetWorthTrendChart';
import AccountForm from '../components/ledger/AccountForm';
import TransactionForm from '../components/ledger/TransactionForm';
import PersonEntryForm from '../components/ledger/PersonEntryForm';
import styles from './ledger/ledger.module.css';

/* ── Fallback Demo Data (Matching Dashboard Exactly) ── */
const DEMO_NET_WORTH_TREND: TrendDataPoint[] = [
  { label: 'Jun', value: 180, formatted: '₹1,80,000' },
  { label: 'Jul', value: 195, formatted: '₹1,95,000' },
  { label: 'Aug', value: 210, formatted: '₹2,10,000' },
  { label: 'Sep', value: 225, formatted: '₹2,25,000' },
  { label: 'Oct', value: 238, formatted: '₹2,38,000' },
  { label: 'Nov', value: 245, formatted: '₹2,45,000' },
];

const DEMO_ACCOUNTS: Account[] = [
  {
    id: 'd-acc-1',
    name: 'Wallet Cash',
    type: 'cash',
    openingBalance: 850000, // ₹8,500 (in-hand)
    liquid: true,
    inHand: true,
    goalTarget: null,
    sortOrder: 1,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-acc-2',
    name: 'HDFC Savings',
    type: 'bank',
    openingBalance: 6000000, // ₹60,000 (online)
    liquid: true,
    inHand: false,
    goalTarget: 10000000, // ₹1,00,000
    sortOrder: 2,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-acc-3',
    name: 'Mutual Funds Portfolio',
    type: 'invested',
    openingBalance: 17350000, // ₹1,73,500 (invested)
    liquid: false,
    inHand: false,
    goalTarget: 25000000,
    sortOrder: 3,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-p-1',
    name: 'Rahul Sharma',
    type: 'receivable',
    openingBalance: 500000, // ₹5,000 (owed to me)
    liquid: false,
    inHand: false,
    goalTarget: null,
    sortOrder: 4,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-p-2',
    name: 'Aman Deep',
    type: 'payable',
    openingBalance: 200000, // ₹2,000 (I owe)
    liquid: false,
    inHand: false,
    goalTarget: null,
    sortOrder: 5,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
];

const DEMO_TRANSACTIONS: Transaction[] = [
  {
    id: 'd-tx-1',
    type: 'income',
    accountId: 'd-acc-2',
    toAccountId: null,
    categoryId: 'salary',
    amount: 6500000,
    note: 'Monthly salary',
    date: '2026-11-01',
    createdAt: '2026-11-01',
    updatedAt: '2026-11-01',
    deletedAt: null,
  },
  {
    id: 'd-tx-2',
    type: 'expense',
    accountId: 'd-acc-3',
    toAccountId: null,
    categoryId: 'groceries',
    amount: 145000,
    note: 'Grocery shopping',
    date: '2026-11-10',
    createdAt: '2026-11-10',
    updatedAt: '2026-11-10',
    deletedAt: null,
  },
  {
    id: 'd-tx-3',
    type: 'expense',
    accountId: 'd-acc-1',
    toAccountId: null,
    categoryId: 'dining',
    amount: 85000,
    note: 'Dinner with Aman',
    date: '2026-11-12',
    createdAt: '2026-11-12',
    updatedAt: '2026-11-12',
    deletedAt: null,
  },
  {
    id: 'd-tx-4',
    type: 'expense',
    accountId: 'd-acc-3',
    toAccountId: null,
    categoryId: 'shopping',
    amount: 49900,
    note: 'Book purchase',
    date: '2026-11-13',
    createdAt: '2026-11-13',
    updatedAt: '2026-11-13',
    deletedAt: null,
  },
  {
    id: 'd-tx-5',
    type: 'income',
    accountId: 'd-acc-2',
    toAccountId: null,
    categoryId: 'freelance',
    amount: 1200000,
    note: 'Freelance gig',
    date: '2026-11-14',
    createdAt: '2026-11-14',
    updatedAt: '2026-11-14',
    deletedAt: null,
  },
  {
    id: 'd-tx-6',
    type: 'transfer',
    accountId: 'd-acc-2',
    toAccountId: 'd-acc-1',
    categoryId: null,
    amount: 500000,
    note: 'ATM cash withdrawal',
    date: '2026-11-08',
    createdAt: '2026-11-08',
    updatedAt: '2026-11-08',
    deletedAt: null,
  },
];

const DEMO_PERSON_ENTRIES: PersonEntry[] = [
  {
    id: 'd-pe-1',
    personAccountId: 'd-p-1',
    direction: 'out',
    amount: 2500000,
    note: 'Lent for travel emergency',
    date: '2026-10-15',
    dueDate: '2026-11-30',
    interestRate: null,
    interestType: null,
    createdAt: '2026-10-15',
    updatedAt: '2026-10-15',
    deletedAt: null,
  },
  {
    id: 'd-pe-2',
    personAccountId: 'd-p-1',
    direction: 'in',
    amount: 500000,
    note: 'First installment repaid',
    date: '2026-11-05',
    dueDate: null,
    interestRate: null,
    interestType: null,
    createdAt: '2026-11-05',
    updatedAt: '2026-11-05',
    deletedAt: null,
  },
  {
    id: 'd-pe-3',
    personAccountId: 'd-p-2',
    direction: 'in',
    amount: 1898500,
    note: 'Shared project expenses',
    date: '2026-11-02',
    dueDate: '2026-11-20',
    interestRate: null,
    interestType: null,
    createdAt: '2026-11-02',
    updatedAt: '2026-11-02',
    deletedAt: null,
  },
];

export default function LedgerPage() {
  const [searchParams] = useSearchParams();

  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<'accounts' | 'transactions' | 'people'>(() => {
    const tab = searchParams.get('tab');
    if (tab === 'transactions' || tab === 'accounts') return tab;
    return 'accounts';
  });

  // Sheet States
  const [showTxnSheet, setShowTxnSheet] = useState(() => {
    const isNew = searchParams.get('new') === '1' || searchParams.get('action') === 'new';
    return isNew;
  });
  const [txnSheetDefaultType, setTxnSheetDefaultType] = useState<TxnType>(() => {
    const t = searchParams.get('type');
    if (t === 'income' || t === 'expense' || t === 'transfer') return t;
    return 'expense';
  });
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);

  const [showAccountSheet, setShowAccountSheet] = useState(false);
  const [accountSheetDefaultType, setAccountSheetDefaultType] = useState<AccountType>('bank');
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [showPersonEntrySheet, setShowPersonEntrySheet] = useState(false);
  const [personEntryDefaultDir, setPersonEntryDefaultDir] = useState<'in' | 'out'>('out');

  const [showValuationSheet, setShowValuationSheet] = useState(false);
  const [newValuationAmount, setNewValuationAmount] = useState('');

  // Contextual Selection
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(() => searchParams.get('account') ?? null);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(() => searchParams.get('person') ?? null);

  useEffect(() => {
    const p = searchParams.get('person');
    const a = searchParams.get('account');
    const tab = searchParams.get('tab');
    const type = searchParams.get('type');
    const isNew = searchParams.get('new') === '1' || searchParams.get('action') === 'new';

    if (tab === 'transactions') {
      setActiveTab('transactions');
    }
    if (type === 'income' || type === 'expense' || type === 'transfer') {
      setTxnTypeFilter(type);
      setTxnSheetDefaultType(type);
    }
    if (isNew) {
      setShowTxnSheet(true);
    }
    if (p) {
      setSelectedPersonId(p);
      setSelectedAccountId(null);
    } else if (a) {
      setSelectedAccountId(a);
      setSelectedPersonId(null);
    }
  }, [searchParams]);

  // Filters for Transactions
  const [txnSearchQuery, setTxnSearchQuery] = useState('');
  const [txnTypeFilter, setTxnTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>(() => {
    const t = searchParams.get('type');
    if (t === 'income' || t === 'expense' || t === 'transfer') return t;
    return 'all';
  });
  const [txnAccountFilter, setTxnAccountFilter] = useState('all');
  const [txnMonthFilter, setTxnMonthFilter] = useState('all');
  const [txnDateRange, setTxnDateRange] = useState<'this_month' | 'last_month' | 'all'>('this_month');
  const [txnPagingLimit, setTxnPagingLimit] = useState(50);

  // Undo Toast state
  const [deletedTxn, setDeletedTxn] = useState<Transaction | null>(null);

  // Account Detail history limit and inline delete confirm
  const [accountHistoryLimit, setAccountHistoryLimit] = useState(50);
  const [confirmDeleteTxnId, setConfirmDeleteTxnId] = useState<string | null>(null);

  // Person Detail history limit, inline delete confirm and editing
  const [personHistoryLimit, setPersonHistoryLimit] = useState(50);
  const [confirmDeletePersonEntryId, setConfirmDeletePersonEntryId] = useState<string | null>(null);
  const [editingPersonEntry, setEditingPersonEntry] = useState<PersonEntry | null>(null);
  const [personEntryDefaultAmount, setPersonEntryDefaultAmount] = useState<string | undefined>(undefined);
  const [deletedPersonEntry, setDeletedPersonEntry] = useState<PersonEntry | null>(null);

  const todayStr = useMemo(() => logicalDay(), []);

  // Responsive mobile detector (< 1100px)
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 1100 : false));

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1100);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keyboard Esc listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmDeleteTxnId) {
          setConfirmDeleteTxnId(null);
        } else if (confirmDeletePersonEntryId) {
          setConfirmDeletePersonEntryId(null);
        } else if (selectedAccountId) {
          setSelectedAccountId(null);
        } else if (selectedPersonId) {
          setSelectedPersonId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAccountId, selectedPersonId, confirmDeleteTxnId, confirmDeletePersonEntryId]);

  // Live DB queries
  const rawAccountsQuery = useLiveQuery(() => db.accounts.filter(a => !a.deletedAt).toArray(), []);
  const rawTransactionsQuery = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).reverse().sortBy('date'), []);
  const rawCategoriesQuery = useLiveQuery(() => db.categories.filter(c => !c.deletedAt).toArray(), []);
  const rawPersonEntriesQuery = useLiveQuery(() => db.personEntries.filter(e => !e.deletedAt).toArray(), []);
  const rawSnapshotsQuery = useLiveQuery(() => db.netWorthSnapshots.toArray(), []);
  const rawValuationsQuery = useLiveQuery(() => db.valuationSnapshots.filter(v => !v.deletedAt).toArray(), []);

  const isLoaded = rawAccountsQuery !== undefined && rawTransactionsQuery !== undefined;

  const rawAccounts = rawAccountsQuery ?? [];
  const rawTransactions = rawTransactionsQuery ?? [];
  const rawCategories = rawCategoriesQuery ?? [];
  const rawPersonEntries = rawPersonEntriesQuery ?? [];
  const rawSnapshots = rawSnapshotsQuery ?? [];
  const rawValuations = rawValuationsQuery ?? [];

  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') &&
    searchParams?.get('demo') !== '0' &&
    rawAccounts.length === 0 &&
    rawTransactions.length === 0;

  // Effective Datasets (using demo fallback when empty and in demo mode)
  const accounts: Account[] = useMemo(() => {
    if (rawAccounts.length > 0) return rawAccounts;
    if (isDemoMode || import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') return DEMO_ACCOUNTS;
    return [];
  }, [rawAccounts, isDemoMode, searchParams]);

  const transactions: Transaction[] = useMemo(() => {
    if (rawTransactions.length > 0) return rawTransactions;
    if (isDemoMode) return DEMO_TRANSACTIONS;
    return [];
  }, [rawTransactions, isDemoMode]);

  const personEntries: PersonEntry[] = useMemo(() => {
    if (rawPersonEntries.length > 0) return rawPersonEntries;
    if (isDemoMode) return DEMO_PERSON_ENTRIES;
    return [];
  }, [rawPersonEntries, isDemoMode]);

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

  const accountMap = useMemo(() => {
    return new Map(accounts.map(a => [a.id, a.name]));
  }, [accounts]);

  // Derived Account Balances
  const accountsWithBalance: AccountWithBalance[] = useMemo(() => {
    return accounts.map(acc => {
      let balance = 0;
      if (acc.type === 'receivable') {
        const entries = personEntries.filter(e => e.personAccountId === acc.id);
        balance = computeReceivableBalance(acc, entries);
      } else if (acc.type === 'payable') {
        const entries = personEntries.filter(e => e.personAccountId === acc.id);
        balance = computePayableBalance(acc, entries);
      } else {
        balance = computeAccountBalance(acc, transactions);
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
  }, [accounts, transactions, personEntries]);

  const balanceLookup = useMemo(() => {
    return new Map(accountsWithBalance.map(a => [a.id, a.balance]));
  }, [accountsWithBalance]);

  const totals = useMemo(() => {
    return computeTotals(accountsWithBalance);
  }, [accountsWithBalance]);

  // Net Worth Change vs 30 days ago
  const netWorthChange = useMemo(() => {
    if (rawSnapshots.length > 0) {
      return computeNetWorthChange(totals.netWorth, rawSnapshots);
    }
    if (isDemoMode) {
      // Demo snapshot: +2.9% vs 30d
      return {
        changeAmount: 700000,
        changePercent: 2.9,
        isPositive: true,
      };
    }
    return null;
  }, [totals.netWorth, rawSnapshots]);

  // Trend Data for Line Chart
  const trendData: TrendDataPoint[] = useMemo(() => {
    if (rawSnapshots.length >= 2) {
      return rawSnapshots
        .slice(-12)
        .map(s => ({
          label: formatDateShort(s.date),
          value: s.netWorth / 100,
          formatted: formatPaise(s.netWorth).formatted,
        }));
    }
    if (isDemoMode) {
      return DEMO_NET_WORTH_TREND;
    }
    return [];
  }, [rawSnapshots, isDemoMode]);

  // Filtered & Grouped Accounts
  const regularAccounts = useMemo(() => {
    return accounts.filter(a => a.type !== 'receivable' && a.type !== 'payable');
  }, [accounts]);

  const accountGroups = useMemo(() => {
    return groupAccountsByClass(regularAccounts, balanceLookup);
  }, [regularAccounts, balanceLookup]);

  // Current & Last Month strings for date range filters
  const currentMonthStr = useMemo(() => {
    return logicalDay().slice(0, 7);
  }, []);

  const lastMonthStr = useMemo(() => {
    const [y, m] = logicalDay().split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const py = prevDate.getFullYear();
    const pm = String(prevDate.getMonth() + 1).padStart(2, '0');
    return `${py}-${pm}`;
  }, []);

  const effectiveMonth = useMemo(() => {
    if (txnDateRange === 'this_month') return currentMonthStr;
    if (txnDateRange === 'last_month') return lastMonthStr;
    return txnMonthFilter === 'all' ? undefined : txnMonthFilter;
  }, [txnDateRange, currentMonthStr, lastMonthStr, txnMonthFilter]);

  // Filtered Transactions
  const filteredTransactions = useMemo(() => {
    return filterTransactions(
      transactions,
      {
        query: txnSearchQuery,
        type: txnTypeFilter,
        accountId: txnAccountFilter === 'all' ? undefined : txnAccountFilter,
        month: effectiveMonth,
      },
      accountMap,
      categoryMap,
    );
  }, [transactions, txnSearchQuery, txnTypeFilter, txnAccountFilter, effectiveMonth, accountMap, categoryMap]);

  // Total-in / Total-out for filtered transactions
  const filteredTotals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const t of filteredTransactions) {
      if (t.type === 'income') totalIn += t.amount;
      else if (t.type === 'expense') totalOut += t.amount;
    }
    return { totalIn, totalOut };
  }, [filteredTransactions]);

  // Paged Transactions grouped by Date
  const groupedTransactions = useMemo(() => {
    const sliced = filteredTransactions.slice(0, txnPagingLimit);
    const groups: { date: string; displayDate: string; items: Transaction[] }[] = [];
    const map = new Map<string, Transaction[]>();

    for (const t of sliced) {
      if (!map.has(t.date)) {
        map.set(t.date, []);
      }
      map.get(t.date)!.push(t);
    }

    const sortedDates = Array.from(map.keys()).sort((a, b) => b.localeCompare(a));
    for (const d of sortedDates) {
      groups.push({
        date: d,
        displayDate: formatDateRelative(d),
        items: map.get(d)!,
      });
    }

    return groups;
  }, [filteredTransactions, txnPagingLimit]);

  // People Accounts
  const peopleAccounts = useMemo(() => {
    return accounts.filter(a => a.type === 'receivable' || a.type === 'payable');
  }, [accounts]);

  // Sorted Owes Me and I Owe lists
  // Sorted: overdue first, largest remaining, settled last (dimmed)
  const sortPeopleList = (list: Account[]) => {
    return [...list].sort((a, b) => {
      const entriesA = personEntries.filter(e => e.personAccountId === a.id && !e.deletedAt);
      const entriesB = personEntries.filter(e => e.personAccountId === b.id && !e.deletedAt);
      const summaryA = getPersonSummary(a, entriesA, todayStr);
      const summaryB = getPersonSummary(b, entriesB, todayStr);

      const rankA = summaryA.status === 'overdue' ? 0 : summaryA.status === 'pending' ? 1 : 2;
      const rankB = summaryB.status === 'overdue' ? 0 : summaryB.status === 'pending' ? 1 : 2;

      if (rankA !== rankB) {
        return rankA - rankB;
      }

      if (summaryB.remaining !== summaryA.remaining) {
        return summaryB.remaining - summaryA.remaining;
      }

      return a.name.localeCompare(b.name);
    });
  };

  const owesMePeople = useMemo(() => {
    const list = peopleAccounts.filter(a => a.type === 'receivable');
    return sortPeopleList(list);
  }, [peopleAccounts, personEntries, todayStr]);

  const iOwePeople = useMemo(() => {
    const list = peopleAccounts.filter(a => a.type === 'payable');
    return sortPeopleList(list);
  }, [peopleAccounts, personEntries, todayStr]);

  // Contextual Selected Objects
  const selectedAccount = useMemo(() => {
    if (!selectedAccountId) return null;
    return accounts.find(a => a.id === selectedAccountId) ?? null;
  }, [accounts, selectedAccountId]);

  const selectedPerson = useMemo(() => {
    if (!selectedPersonId) return null;
    return accounts.find(a => a.id === selectedPersonId) ?? null;
  }, [accounts, selectedPersonId]);

  // Month Stats for Contextual Aside "This Month"
  const monthStats = useMemo(() => {
    return computeMonthStats(transactions, currentMonthStr);
  }, [transactions, currentMonthStr]);

  // Available Months for Filter
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const t of transactions) {
      if (t.date) set.add(t.date.slice(0, 7));
    }
    return Array.from(set).sort().reverse();
  }, [transactions]);

  // Soft Delete Handler with Undo
  const handleDeleteTxn = async (txn: Transaction) => {
    const now = new Date().toISOString();
    await db.transactions.update(txn.id, { deletedAt: now, updatedAt: now });
    // Also soft-delete linked person entries if any
    const linked = await db.personEntries.filter((e) => (e as any).transferTxnId === txn.id).toArray();
    for (const e of linked) {
      await db.personEntries.update(e.id, { deletedAt: now, updatedAt: now });
    }
    setDeletedTxn(txn);
    setTimeout(() => {
      setDeletedTxn((current) => (current?.id === txn.id ? null : current));
    }, 5000);
  };

  const handleUndoDelete = async () => {
    if (!deletedTxn) return;
    const now = new Date().toISOString();
    await db.transactions.update(deletedTxn.id, { deletedAt: null, updatedAt: now });
    const linked = await db.personEntries.filter((e) => (e as any).transferTxnId === deletedTxn.id).toArray();
    for (const e of linked) {
      await db.personEntries.update(e.id, { deletedAt: null, updatedAt: now });
    }
    setDeletedTxn(null);
  };

  // Switch Toggles in Contextual Aside
  const handleToggleAccountFlag = async (account: Account, flag: 'liquid' | 'inHand', val: boolean) => {
    await db.accounts.update(account.id, {
      [flag]: val,
      updatedAt: new Date().toISOString(),
    });
  };

  // Soft-delete transaction from history
  const handleSoftDeleteTxn = async (txnId: string) => {
    const txn = transactions.find(t => t.id === txnId);
    if (txn) {
      await handleDeleteTxn(txn);
    } else {
      const now = new Date().toISOString();
      await db.transactions.update(txnId, { deletedAt: now, updatedAt: now });
      const linked = await db.personEntries.filter((e) => (e as any).transferTxnId === txnId).toArray();
      for (const e of linked) {
        await db.personEntries.update(e.id, { deletedAt: now, updatedAt: now });
      }
    }
    setConfirmDeleteTxnId(null);
  };

  // Soft-delete person entry from history
  const handleDeletePersonEntry = async (entry: PersonEntry) => {
    const now = new Date().toISOString();
    await db.personEntries.update(entry.id, {
      deletedAt: now,
      updatedAt: now,
    });
    if (entry.transferTxnId) {
      await db.transactions.update(entry.transferTxnId, {
        deletedAt: now,
        updatedAt: now,
      });
    }
    setDeletedPersonEntry(entry);
    setConfirmDeletePersonEntryId(null);
    setTimeout(() => {
      setDeletedPersonEntry(null);
    }, 5000);
  };

  const handleUndoDeletePersonEntry = async () => {
    if (!deletedPersonEntry) return;
    const now = new Date().toISOString();
    await db.personEntries.update(deletedPersonEntry.id, {
      deletedAt: null,
      updatedAt: now,
    });
    if (deletedPersonEntry.transferTxnId) {
      await db.transactions.update(deletedPersonEntry.transferTxnId, {
        deletedAt: null,
        updatedAt: now,
      });
    }
    setDeletedPersonEntry(null);
  };

  // Archive Account
  const handleArchiveAccount = async (account: Account) => {
    if (!window.confirm(`Archive account "${account.name}"?`)) return;
    await db.accounts.update(account.id, {
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setSelectedAccountId(null);
    setSelectedPersonId(null);
  };

  // Save Valuation Snapshot for Crypto/Asset
  const handleSaveValuation = async () => {
    if (!selectedAccount) return;
    const paise = parseToPaise(newValuationAmount);
    if (!paise) return;

    const now = new Date().toISOString();
    const today = logicalDay();

    await db.valuationSnapshots.add({
      id: crypto.randomUUID(),
      accountId: selectedAccount.id,
      value: paise,
      date: today,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    // Also update opening balance to reflect latest recorded valuation
    await db.accounts.update(selectedAccount.id, {
      openingBalance: paise,
      updatedAt: now,
    });

    setShowValuationSheet(false);
    setNewValuationAmount('');
  };

  // Helper Icon for Account Type
  const getAccountIcon = (type: AccountType) => {
    switch (type) {
      case 'cash':
        return <Wallet size={16} strokeWidth={1.75} />;
      case 'bank':
        return <Building2 size={16} strokeWidth={1.75} />;
      case 'wallet':
        return <Smartphone size={16} strokeWidth={1.75} />;
      case 'crypto':
        return <Coins size={16} strokeWidth={1.75} />;
      case 'invested':
        return <TrendingUp size={16} strokeWidth={1.75} />;
      default:
        return <Gem size={16} strokeWidth={1.75} />;
    }
  };

  /* ─────────────────────────────────────────────────────────────
     RENDER ACCOUNT DETAIL CONTENT (SHARED BETWEEN ASIDE & MOBILE SHEET)
     ───────────────────────────────────────────────────────────── */
  const renderAccountDetailContent = (acc: Account, isSheetMode: boolean = false) => {
    const bal = computeAccountBalance(acc, transactions);
    const formatted = formatPaise(bal);
    const goal = getGoalStatus(bal, acc.goalTarget);
    const isAssetValued = acc.type === 'crypto' || acc.type === 'other_asset' || acc.type === 'invested';
    const valuations = rawValuations
      .filter(v => v.accountId === acc.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 4);

    const history = getAccountHistory(acc, transactions);
    const visibleHistory = history.slice(0, accountHistoryLimit);
    const hasOnlyOpening = history.length <= 1;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)', width: '100%' }}>
        {/* Header navigation & actions (desktop aside) */}
        {!isSheetMode && (
          <div className={styles.asideHeader}>
            <button
              type="button"
              className={styles.asideBackBtn}
              onClick={() => {
                setSelectedAccountId(null);
                setConfirmDeleteTxnId(null);
              }}
            >
              ← Back to overview
            </button>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={styles.iconBtnSmall}
                title="Edit Account"
                onClick={() => {
                  setEditingAccount(acc);
                  setShowAccountSheet(true);
                }}
              >
                <Edit2 size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtnSmall}
                title="Archive Account"
                onClick={() => handleArchiveAccount(acc)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        )}

        {/* Account Name & Current Derived Balance */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h3 className={styles.asideTitle}>{acc.name}</h3>
            <Chip variant="neutral">{acc.type}</Chip>
            {isSheetMode && (
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={styles.iconBtnSmall}
                  title="Edit Account"
                  onClick={() => {
                    setEditingAccount(acc);
                    setShowAccountSheet(true);
                  }}
                >
                  <Edit2 size={13} />
                </button>
                <button
                  type="button"
                  className={styles.iconBtnSmall}
                  title="Archive Account"
                  onClick={() => handleArchiveAccount(acc)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Current Balance
            </div>
            <div style={{ fontSize: 24, fontWeight: 600, fontFamily: 'var(--font-ui)', fontFeatureSettings: "'tnum'" }}>
              {formatted.whole}
              <span style={{ opacity: 0.45, fontSize: '0.8em' }}>{formatted.decimal}</span>
            </div>
          </div>
        </div>

        {/* Interactive Flags Switches (Liquid & In-Hand) */}
        <div
          style={{
            padding: '12px 14px',
            background: 'rgba(233, 227, 216, 0.25)',
            borderRadius: 'var(--r-lg)',
            border: '1px solid rgba(42, 39, 36, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-charcoal)' }}>Liquid Cash</div>
              <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>Include in liquid cash total</div>
            </div>
            <Switch
              checked={acc.liquid}
              onChange={(val: boolean) => handleToggleAccountFlag(acc, 'liquid', val)}
            />
          </div>
          <div style={{ height: 1, background: 'rgba(42, 39, 36, 0.06)' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-charcoal)' }}>Physical Cash in Hand</div>
              <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>Counts as physical currency</div>
            </div>
            <Switch
              checked={acc.inHand}
              onChange={(val: boolean) => handleToggleAccountFlag(acc, 'inHand', val)}
            />
          </div>
        </div>

        {/* Savings Goal */}
        {goal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ color: 'var(--color-text-muted)' }}>Savings Goal</span>
              <span style={{ fontWeight: 600, fontFeatureSettings: "'tnum'" }}>
                {goal.reached
                  ? 'Goal reached'
                  : `${goal.percent}% · ${formatPaise(goal.remaining).formatted} remaining`}
              </span>
            </div>
            <div className={styles.goalTrack} style={{ height: 6 }}>
              <div className={styles.goalFill} style={{ width: `${goal.percent}%` }} />
            </div>
          </div>
        )}

        {/* Crypto / Asset Valuation Action */}
        {isAssetValued && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, fontWeight: 500 }}>Valuation Tracking</span>
              <button
                type="button"
                style={{
                  padding: '4px 10px',
                  borderRadius: 'var(--r-md)',
                  background: 'var(--color-cream)',
                  border: 'none',
                  fontSize: 11,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
                onClick={() => {
                  setNewValuationAmount(String(bal / 100));
                  setShowValuationSheet(true);
                }}
              >
                + Update Value
              </button>
            </div>
            {valuations.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {valuations.map(v => (
                  <div
                    key={v.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11,
                      padding: '4px 8px',
                      borderRadius: 'var(--r-sm)',
                      background: 'rgba(233, 227, 216, 0.2)',
                    }}
                  >
                    <span style={{ color: 'var(--color-text-muted)' }}>{formatDateShort(v.date)}</span>
                    <span style={{ fontWeight: 500, fontFeatureSettings: "'tnum'" }}>
                      {formatPaise(v.value).formatted}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Full History Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Account History ({history.length})
            </span>
          </div>

          {hasOnlyOpening && (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '4px 0' }}>
              No transactions yet
            </div>
          )}

          <div className={styles.accountHistoryList}>
            {visibleHistory.map((row) => {
              const isOpening = row.type === 'opening';
              const amtFormatted = formatPaise(Math.abs(row.signedAmount));
              const runningFormatted = formatPaise(row.runningBalance);
              const catName = row.categoryId ? categoryMap.get(row.categoryId) : null;

              // Note text formatting
              let noteText = row.note || 'No note';
              if (row.type === 'transfer') {
                const otherName = (row.counterpartyAccountId ? accountMap.get(row.counterpartyAccountId) : null) || 'Other account';
                const transferPrefix = row.signedAmount < 0 ? `Transfer to ${otherName}` : `Transfer from ${otherName}`;
                noteText = row.note ? `${transferPrefix} · ${row.note}` : transferPrefix;
              } else if (isOpening) {
                noteText = 'Opening balance';
              }

              return (
                <div key={row.id || 'opening-row'} className={styles.historyRowItem}>
                  <div className={styles.historyRowLeft}>
                    <div className={styles.historyRowMain}>
                      <span className={styles.historyNote}>{noteText}</span>
                      {catName && !isOpening && (
                        <span className={styles.historyCategoryChip}>{catName}</span>
                      )}
                    </div>
                    <div className={styles.historyRowSub}>
                      <span>{row.date ? formatDateShort(row.date) : 'Start'}</span>
                      <span>·</span>
                      <span style={{ fontFeatureSettings: "'tnum'" }}>
                        Bal: {runningFormatted.whole}
                        <span style={{ opacity: 0.5, fontSize: '0.85em' }}>{runningFormatted.decimal}</span>
                      </span>
                    </div>
                  </div>

                  <div className={styles.historyRowRight}>
                    <div
                      className={styles.historyAmount}
                      style={{
                        color: isOpening
                          ? 'var(--color-charcoal)'
                          : row.signedAmount > 0
                            ? 'var(--color-green)'
                            : 'var(--color-red)',
                      }}
                    >
                      {row.signedAmount > 0 ? '+' : row.signedAmount < 0 ? '-' : ''}
                      {amtFormatted.whole}
                      <span style={{ opacity: 0.5, fontSize: '0.85em' }}>{amtFormatted.decimal}</span>
                    </div>

                    {/* Actions: Edit & Soft-Delete for real transactions only */}
                    {!isOpening && row.id && (
                      <div className={styles.historyRowActions}>
                        {confirmDeleteTxnId === row.id ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 10, color: 'var(--color-red)', fontWeight: 500 }}>Delete?</span>
                            <button
                              type="button"
                              className={styles.confirmYesBtn}
                              onClick={() => handleSoftDeleteTxn(row.id!)}
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              className={styles.confirmCancelBtn}
                              onClick={() => setConfirmDeleteTxnId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            <button
                              type="button"
                              className={styles.iconBtnSmall}
                              title="Edit Transaction"
                              onClick={() => {
                                const realTxn = transactions.find(t => t.id === row.id);
                                if (realTxn) {
                                  setEditingTxn(realTxn);
                                  setShowTxnSheet(true);
                                }
                              }}
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtnSmall}
                              title="Delete Transaction"
                              onClick={() => setConfirmDeleteTxnId(row.id!)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Show More Button if history > limit */}
          {history.length > accountHistoryLimit && (
            <button
              type="button"
              className={styles.loadMoreHistoryBtn}
              onClick={() => setAccountHistoryLimit(prev => prev + 50)}
            >
              Show more ({history.length - accountHistoryLimit} remaining)
            </button>
          )}
        </div>
      </div>
    );
  };

  /* ─────────────────────────────────────────────────────────────
     RENDER PERSON ROW (IN PEOPLE LIST)
     ───────────────────────────────────────────────────────────── */
  const renderPersonRow = (account: Account) => {
    const isReceivable = account.type === 'receivable';
    const personEntriesForAcc = personEntries.filter(e => e.personAccountId === account.id && !e.deletedAt);
    const summary = getPersonSummary(account, personEntriesForAcc, todayStr);
    const formatted = formatPaise(Math.abs(summary.remaining));
    const isSettled = summary.status === 'settled' && !summary.overpaid;
    const isOverdue = summary.status === 'overdue';
    const isOverpaid = Boolean(summary.overpaid);
    const isSelected = selectedPersonId === account.id;

    let subtitle = 'Opening balance only';
    if (personEntriesForAcc.length > 0) {
      const latestDate = personEntriesForAcc.reduce(
        (max, e) => (e.date > max ? e.date : max),
        personEntriesForAcc[0].date
      );
      const countLabel = personEntriesForAcc.length === 1 ? '1 entry' : `${personEntriesForAcc.length} entries`;
      subtitle = `${countLabel} · Last ${formatDateShort(latestDate)}`;
    }

    return (
      <motion.div
        key={account.id}
        layout
        variants={listItemVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        whileTap={{ scale: 0.98 }}
        className={`${styles.personRow} ${isSelected ? styles.personRowSelected : ''}`}
        style={{
          opacity: isSettled ? 0.6 : 1,
          cursor: 'pointer',
        }}
        onClick={() => {
          setSelectedPersonId(account.id);
          setSelectedAccountId(null);
          setPersonHistoryLimit(50);
          setConfirmDeletePersonEntryId(null);
        }}
      >
        <div className={styles.accountLeft}>
          <div className={styles.personAvatar}>
            {account.name.charAt(0).toUpperCase()}
          </div>
          <div className={styles.personInfo}>
            <div className={styles.personNameRow}>
              <span className={styles.personName}>{account.name}</span>
              {isOverdue ? (
                <Chip variant="danger">Overdue</Chip>
              ) : isOverpaid ? (
                <Chip variant="neutral" style={{ fontWeight: 600 }}>Overpaid</Chip>
              ) : isSettled ? (
                <Chip variant="neutral">Settled</Chip>
              ) : null}
            </div>
            <span className={styles.personSub}>{subtitle}</span>
          </div>
        </div>

        <div className={styles.personBalanceBlock}>
          <span
            className={`${styles.personBalanceLabel} ${isSettled
              ? ''
              : isOverpaid
                ? ''
                : isReceivable
                  ? styles.personBalanceLabelGreen
                  : styles.personBalanceLabelRed
              }`}
          >
            {isOverpaid ? 'overpaid by' : isSettled ? 'settled' : isReceivable ? 'owes you' : 'you owe'}
          </span>
          <span className={styles.personBalanceAmount}>
            {formatted.whole}
            <span className={styles.personBalanceAmountDim}>{formatted.decimal}</span>
          </span>
        </div>
      </motion.div>
    );
  };

  /* ─────────────────────────────────────────────────────────────
     RENDER PERSON DETAIL CONTENT (SHARED BETWEEN ASIDE & MOBILE SHEET)
     ───────────────────────────────────────────────────────────── */
  const renderPersonDetailContent = (person: Account, isSheetMode: boolean = false) => {
    const isReceivable = person.type === 'receivable';
    const personEntriesForAcc = personEntries.filter(e => e.personAccountId === person.id && !e.deletedAt);
    const summary = getPersonSummary(person, personEntriesForAcc, todayStr);
    const history = getPersonHistory(person, personEntriesForAcc);
    const visibleHistory = history.slice(0, personHistoryLimit);
    const formattedBal = formatPaise(Math.abs(summary.remaining));
    const isSettled = summary.status === 'settled' && !summary.overpaid;
    const isOverdue = summary.status === 'overdue';
    const isOverpaid = Boolean(summary.overpaid);

    const balanceLabel = isOverpaid
      ? 'Overpaid by'
      : isSettled
        ? 'Settled'
        : isReceivable
          ? 'Owes you'
          : 'You owe';

    const balanceColor = isSettled
      ? 'var(--color-charcoal)'
      : isReceivable
        ? 'var(--color-green)'
        : 'var(--color-red)';

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)', width: '100%' }}>
        {/* Header navigation & actions (desktop aside) */}
        {!isSheetMode && (
          <div className={styles.asideHeader}>
            <button
              type="button"
              className={styles.asideBackBtn}
              onClick={() => {
                setSelectedPersonId(null);
                setConfirmDeletePersonEntryId(null);
              }}
            >
              ← Back to overview
            </button>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={styles.iconBtnSmall}
                title="Edit Person"
                onClick={() => {
                  setEditingAccount(person);
                  setShowAccountSheet(true);
                }}
              >
                <Edit2 size={13} />
              </button>
              <button
                type="button"
                className={styles.iconBtnSmall}
                title="Archive Person"
                onClick={() => handleArchiveAccount(person)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        )}

        {/* Person Name & Derived Balance */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <h3 className={styles.asideTitle}>{person.name}</h3>
            {isOverdue ? (
              <Chip variant="danger">Overdue</Chip>
            ) : isOverpaid ? (
              <Chip variant="neutral" style={{ fontWeight: 600 }}>Overpaid</Chip>
            ) : isSettled ? (
              <Chip variant="neutral">Settled</Chip>
            ) : (
              <Chip variant={isReceivable ? 'success' : 'danger'}>
                {isReceivable ? 'Owed to me' : 'I owe'}
              </Chip>
            )}

            {isSheetMode && (
              <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={styles.iconBtnSmall}
                  title="Edit Person"
                  onClick={() => {
                    setEditingAccount(person);
                    setShowAccountSheet(true);
                  }}
                >
                  <Edit2 size={13} />
                </button>
                <button
                  type="button"
                  className={styles.iconBtnSmall}
                  title="Archive Person"
                  onClick={() => handleArchiveAccount(person)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>

          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {balanceLabel}
            </div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 600,
                fontFamily: 'var(--font-ui)',
                fontFeatureSettings: "'tnum'",
                color: balanceColor,
              }}
            >
              {formattedBal.whole}
              <span style={{ opacity: 0.45, fontSize: '0.8em' }}>{formattedBal.decimal}</span>
            </div>
          </div>
        </div>

        {/* Summary Block */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 10,
            padding: '12px 14px',
            borderRadius: 'var(--r-lg)',
            background: 'rgba(233, 227, 216, 0.25)',
            border: '1px solid rgba(42, 39, 36, 0.06)',
          }}
        >
          <div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Opening
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, fontFeatureSettings: "'tnum'" }}>
              {formatPaise(summary.opening).formatted}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {isReceivable ? 'Total Lent' : 'Total Borrowed'}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, fontFeatureSettings: "'tnum'" }}>
              {formatPaise(summary.totalLentOrBorrowed).formatted}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Repaid
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, fontFeatureSettings: "'tnum'", color: 'var(--color-green)' }}>
              {formatPaise(summary.totalRepaid).formatted}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 10, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Remaining
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, fontFeatureSettings: "'tnum'", color: balanceColor }}>
              {formatPaise(summary.remaining).formatted}
            </div>
          </div>
          {summary.nextDueDate && (
            <div style={{ gridColumn: 'span 2', paddingTop: 6, borderTop: '1px solid rgba(42, 39, 36, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Next Due Date</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: summary.nextDueDate < logicalDay() ? 'var(--color-red)' : 'var(--color-charcoal)' }}>
                Due {formatDateShort(summary.nextDueDate)} {summary.nextDueDate < logicalDay() ? '· Overdue' : ''}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: 8 }}>
          {summary.remaining > 0 && (
            <button
              type="button"
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: 'var(--r-lg)',
                background: 'var(--color-charcoal)',
                color: '#ffffff',
                border: 'none',
                fontSize: 12,
                fontWeight: 500,
                cursor: 'pointer',
              }}
              onClick={() => {
                setEditingPersonEntry(null);
                setPersonEntryDefaultDir(isReceivable ? 'in' : 'out');
                setPersonEntryDefaultAmount(String(summary.remaining / 100));
                setShowPersonEntrySheet(true);
              }}
            >
              Record repayment
            </button>
          )}
          <button
            type="button"
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: 'var(--r-lg)',
              background: 'var(--color-cream)',
              color: 'var(--color-charcoal)',
              border: 'none',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
            }}
            onClick={() => {
              setEditingPersonEntry(null);
              setPersonEntryDefaultDir(isReceivable ? 'out' : 'in');
              setPersonEntryDefaultAmount(undefined);
              setShowPersonEntrySheet(true);
            }}
          >
            + Add entry
          </button>
        </div>

        {/* History Section */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Entry History ({history.length})
            </span>
          </div>

          {/* Empty state: Mukul case (only opening balance row exists) */}
          {history.length <= 1 && (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '4px 0' }}>
              No entries yet
            </div>
          )}

          <div className={styles.accountHistoryList}>
            {visibleHistory.map((row) => {
              const isOpening = row.kind === 'opening';
              const isRepayment = row.kind === 'repaid';
              const amtFormatted = formatPaise(row.amount);
              const runningFormatted = formatPaise(row.runningBalance);

              let noteText = row.note || 'No note';
              if (isOpening) {
                noteText = 'Opening balance';
              }

              const kindLabel =
                row.kind === 'lent'
                  ? 'Lent'
                  : row.kind === 'borrowed'
                    ? 'Borrowed'
                    : row.kind === 'repaid'
                      ? 'Repaid'
                      : 'Opening';

              const isPastDue = row.dueDate && row.dueDate < logicalDay();

              return (
                <div key={row.id || 'opening-row'} className={styles.historyRowItem}>
                  <div className={styles.historyRowLeft}>
                    <div className={styles.historyRowMain}>
                      <span className={styles.historyNote}>{noteText}</span>
                      <span
                        className={styles.historyCategoryChip}
                        style={{
                          color: isRepayment ? 'var(--color-green)' : 'var(--color-charcoal)',
                          fontWeight: 500,
                        }}
                      >
                        {kindLabel}
                      </span>
                    </div>
                    <div className={styles.historyRowSub}>
                      <span>{row.date ? formatDateShort(row.date) : 'Start'}</span>
                      {row.dueDate && (
                        <>
                          <span>·</span>
                          <span style={{ color: isPastDue ? 'var(--color-red)' : 'var(--color-text-muted)' }}>
                            Due {formatDateShort(row.dueDate)} {isPastDue ? '· Overdue' : ''}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span style={{ fontFeatureSettings: "'tnum'" }}>
                        Bal: {runningFormatted.whole}
                        <span style={{ opacity: 0.5, fontSize: '0.85em' }}>{runningFormatted.decimal}</span>
                      </span>
                    </div>
                  </div>

                  <div className={styles.historyRowRight}>
                    <div
                      className={styles.historyAmount}
                      style={{
                        color: isOpening
                          ? 'var(--color-charcoal)'
                          : isRepayment
                            ? 'var(--color-green)'
                            : 'var(--color-charcoal)',
                      }}
                    >
                      {isRepayment ? '-' : isOpening ? '' : '+'}
                      {amtFormatted.whole}
                      <span style={{ opacity: 0.5, fontSize: '0.85em' }}>{amtFormatted.decimal}</span>
                    </div>

                    {!isOpening && row.id && (
                      <div className={styles.historyRowActions}>
                        {confirmDeletePersonEntryId === row.id ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span style={{ fontSize: 10, color: 'var(--color-red)', fontWeight: 500 }}>Delete?</span>
                            <button
                              type="button"
                              className={styles.confirmYesBtn}
                              onClick={() => {
                                const realEntry = personEntries.find(e => e.id === row.id);
                                if (realEntry) handleDeletePersonEntry(realEntry);
                              }}
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              className={styles.confirmCancelBtn}
                              onClick={() => setConfirmDeletePersonEntryId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            <button
                              type="button"
                              className={styles.iconBtnSmall}
                              title="Edit Entry"
                              onClick={() => {
                                const realEntry = personEntries.find(e => e.id === row.id);
                                if (realEntry) {
                                  setEditingPersonEntry(realEntry);
                                  setShowPersonEntrySheet(true);
                                }
                              }}
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.iconBtnSmall}
                              title="Delete Entry"
                              onClick={() => setConfirmDeletePersonEntryId(row.id!)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {history.length > personHistoryLimit && (
            <button
              type="button"
              className={styles.loadMoreHistoryBtn}
              onClick={() => setPersonHistoryLimit(prev => prev + 50)}
            >
              Show more ({history.length - personHistoryLimit} remaining)
            </button>
          )}
        </div>
      </div>
    );
  };

  /* ─────────────────────────────────────────────────────────────
     RENDER CONTEXTUAL ASIDE CONTENT
     ───────────────────────────────────────────────────────────── */
  const renderAsideContent = () => {
    // 1. Account Selected View (desktop)
    if (selectedAccount) {
      if (isMobile) return null;
      return (
        <div className={styles.asideCard}>
          {renderAccountDetailContent(selectedAccount, false)}
        </div>
      );
    }

    // 2. Person Selected View (desktop)
    if (selectedPerson) {
      if (isMobile) return null;
      return (
        <div className={styles.asideCard}>
          {renderPersonDetailContent(selectedPerson, false)}
        </div>
      );
    }

    // 3. Default "This Month" Card
    const weeklyData = monthStats.weeklyExpenses.map((w) => ({
      label: w.weekLabel,
      value: Math.round(w.expense / 100),
      formatted: `${formatPaise(w.expense).whole} spent`,
    }));

    return (
      <div className={styles.asideCard}>
        <div className={styles.asideHeader}>
          <div>
            <h3 className={styles.asideTitle}>This Month</h3>
            <p className={styles.asideSub}>Income, expenses & top categories</p>
          </div>
          <Calendar size={16} color="var(--color-text-muted)" />
        </div>

        {/* Income vs Expense Stats */}
        <div className={styles.monthOverviewGrid}>
          <div className={styles.monthStatBox}>
            <span className={styles.monthStatLabel}>Income</span>
            <span className={styles.monthStatValue} style={{ color: '#2E7D32' }}>
              {formatPaise(monthStats.income).whole}
            </span>
          </div>
          <div className={styles.monthStatBox}>
            <span className={styles.monthStatLabel}>Expense</span>
            <span className={styles.monthStatValue}>
              {formatPaise(monthStats.expense).whole}
            </span>
          </div>
        </div>

        {/* Weekly Expense Bar Chart */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
            Weekly Spending (W1 - W4)
          </div>
          {monthStats.expense === 0 || weeklyData.every(w => w.value === 0) ? (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '6px 0' }}>
              No spending recorded yet this month.
            </div>
          ) : (
            <MiniBarChart
              data={weeklyData}
              height={70}
              barWidth={18}
              defaultBarColor="#E9E3D8"
              peakBarColor="#2A2724"
              tooltipBg="#2A2724"
              tooltipTextColor="#F4F1EC"
            />
          )}
        </div>

        {/* Top 3 Categories */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Top Expense Categories
          </div>
          {monthStats.topCategories.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)', padding: '6px 0' }}>
              No categorized expenses this month.
            </div>
          ) : (
            <div className={styles.topCategoriesList}>
              {monthStats.topCategories.map(cat => {
                const name = cat.categoryId ? (categoryMap.get(cat.categoryId) ?? 'Category') : 'Uncategorized';
                return (
                  <div key={cat.categoryId || 'uncat'} className={styles.topCatRow}>
                    <div className={styles.topCatInfo}>
                      <span className={styles.topCatName}>{name}</span>
                      <span className={styles.topCatAmount}>
                        {formatPaise(cat.amount).whole} ({cat.percentage}%)
                      </span>
                    </div>
                    <div className={styles.goalTrack} style={{ height: 4 }}>
                      <div className={styles.goalFill} style={{ width: `${cat.percentage}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  /* ─────────────────────────────────────────────────────────────
     MAIN RENDER
     ───────────────────────────────────────────────────────────── */
  const nw = formatPaise(totals.netWorth);
  const liq = formatPaise(totals.liquid);
  const hand = formatPaise(totals.cashInHand);
  const online = formatPaise(totals.online);

  if (!isLoaded) {
    return <PageSkeletonFallback title="Ledger" hasHero />;
  }

  return (
    <PageShell
      header={
        <PageHeader
          title="Ledger"
          subtitle={`As of ${formatDateStandard(new Date())}`}
          actions={
            <div style={{ display: 'flex', gap: 'var(--space-8)', flexWrap: 'wrap' }}>
              <button
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 16px',
                  borderRadius: 'var(--r-lg)',
                  background: 'var(--color-charcoal)',
                  color: '#ffffff',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'transform 150ms ease',
                }}
                onClick={() => {
                  setEditingTxn(null);
                  setShowTxnSheet(true);
                }}
              >
                <Plus size={14} />
                <span>+ Transaction</span>
              </button>

              <button
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 'var(--r-lg)',
                  background: 'var(--color-cream)',
                  color: 'var(--color-charcoal)',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  setEditingAccount(null);
                  setAccountSheetDefaultType('bank');
                  setShowAccountSheet(true);
                }}
              >
                <span>+ Account</span>
              </button>

              <button
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  borderRadius: 'var(--r-lg)',
                  background: 'var(--color-cream)',
                  color: 'var(--color-charcoal)',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={() => {
                  setEditingAccount(null);
                  setAccountSheetDefaultType('receivable');
                  setShowAccountSheet(true);
                }}
              >
                <span>+ Person</span>
              </button>
            </div>
          }
        />
      }
      top={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)', width: '100%' }}>
          {/* Top 2-Column Grid: Net Worth Hero + Net Worth Trend Line */}
          <div className={styles.topGrid}>
            {/* Dark Hero Card */}
            <div className={styles.heroCard}>
              <div className={styles.heroTopRow}>
                <span className={styles.heroLabel}>Total Net Worth</span>
                {netWorthChange && (
                  <span
                    className={`${styles.heroChangeChip} ${netWorthChange.isPositive ? styles.heroChangeChipPositive : styles.heroChangeChipNegative
                      }`}
                  >
                    {netWorthChange.isPositive ? '+' : ''}
                    {netWorthChange.changePercent}% vs 30d
                  </span>
                )}
              </div>

              <div className={styles.heroAmount}>
                <span>{nw.whole}</span>
                <span className={styles.heroAmountDim}>{nw.decimal}</span>
              </div>

              {/* Nested White Card for Liquid Cash */}
              <div className={styles.nestedWhiteCard}>
                <div className={styles.nestedTopRow}>
                  <span className={styles.nestedLabel}>Available Liquid Cash</span>
                  <span className={styles.nestedAmount}>
                    {liq.whole}
                    <span className={styles.nestedAmountDim}>{liq.decimal}</span>
                  </span>
                </div>

                <div className={styles.nestedSplitsRow}>
                  <div className={styles.splitItem}>
                    <span className={styles.splitLabel}>
                      <Wallet size={11} strokeWidth={1.5} /> In-hand
                    </span>
                    <span className={styles.splitVal}>{hand.formatted}</span>
                  </div>
                  <div className={styles.splitItem}>
                    <span className={styles.splitLabel}>
                      <Building2 size={11} strokeWidth={1.5} /> Online
                    </span>
                    <span className={styles.splitVal}>{online.formatted}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Net Worth Trend Card */}
            <div className={styles.trendCard}>
              <div className={styles.trendHeader}>
                <div>
                  <h4 className={styles.trendTitle}>Net Worth Trend</h4>
                  <span className={styles.trendSub}>Historical daily snapshots</span>
                </div>
                <Sparkles size={15} color="var(--color-text-muted)" />
              </div>
              <NetWorthTrendChart
                data={trendData}
                height={140}
                empty={trendData.length < 2}
              />
            </div>
          </div>

          {/* StatRow Beneath: 4 Stats */}
          <div className={styles.statRowWrapper}>
            <StatRow className={styles.ledgerStatRow}>
              <StatCard
                label="I Own"
                value={formatPaiseCompact(totals.iOwn)}
                valueTitle={formatPaise(totals.iOwn).formatted}
              />
              <StatCard
                label="Invested"
                value={formatPaiseCompact(totals.invested)}
                valueTitle={formatPaise(totals.invested).formatted}
              />
              <StatCard
                label="Owed to Me"
                value={formatPaiseCompact(totals.owedToMe)}
                valueTitle={formatPaise(totals.owedToMe).formatted}
              />
              <StatCard
                label="I Owe"
                value={formatPaiseCompact(totals.iOwe)}
                valueTitle={formatPaise(totals.iOwe).formatted}
              />
            </StatRow>
          </div>
        </div>
      }
      aside={renderAsideContent()}
    >
      {/* ── MAIN AREA (8 COLS) ── */}
      <div className={styles.mainCard}>
        {/* SegmentedTabs */}
        <SegmentedTabs
          tabs={[
            { id: 'accounts', label: 'Accounts', count: accounts.length },
            { id: 'transactions', label: 'Transactions', count: filteredTransactions.length },
          ]}
          activeId={activeTab === 'people' ? 'accounts' : activeTab}
          onChange={(tab) => {
            setActiveTab(tab as 'accounts' | 'transactions');
            if (tab === 'accounts') setSelectedPersonId(null);
          }}
        />

        {/* 1. ACCOUNTS TAB (Unified: Regular accounts + Owes me + I owe) */}
        {(activeTab === 'accounts' || activeTab === 'people') && (
          <div className={styles.accountsList}>
            {accountGroups.length === 0 && owesMePeople.length === 0 && iOwePeople.length === 0 ? (
              <EmptyState
                icon={<Building2 size={24} />}
                title="No accounts created yet"
                text="Add your bank accounts, physical cash, investments, and debts to track your balance."
                action={{
                  label: '+ Add Account',
                  onClick: () => {
                    setEditingAccount(null);
                    setAccountSheetDefaultType('bank');
                    setShowAccountSheet(true);
                  },
                }}
              />
            ) : (
              <>
                {accountGroups.map(group => {
                  const grpTotal = formatPaise(group.totalBalance);
                  return (
                    <div key={group.id} className={styles.accountGroup}>
                      <div className={styles.groupHeader}>
                        <span className={styles.groupTitle}>{group.label}</span>
                        <span className={styles.groupTotal}>
                          {grpTotal.whole}
                          <span className={styles.groupTotalDim}>{grpTotal.decimal}</span>
                        </span>
                      </div>

                      <div className={styles.groupRows}>
                        {group.accounts.map(acc => {
                          const bal = balanceLookup.get(acc.id) ?? acc.openingBalance;
                          const formatted = formatPaise(bal);
                          const goal = getGoalStatus(bal, acc.goalTarget);
                          const isSelected = selectedAccountId === acc.id;

                          return (
                            <div
                              key={acc.id}
                              className={`${styles.accountRow} ${isSelected ? styles.accountRowSelected : ''}`}
                              onClick={() => {
                                setSelectedAccountId(acc.id);
                                setSelectedPersonId(null);
                                setAccountHistoryLimit(50);
                                setConfirmDeleteTxnId(null);
                              }}
                            >
                              <div className={styles.accountLeft}>
                                <div className={styles.iconDisc}>
                                  {getAccountIcon(acc.type)}
                                </div>
                                <div className={styles.accountInfo}>
                                  <div className={styles.accountNameRow}>
                                    <span className={styles.accountName}>{acc.name}</span>
                                    <Chip variant="neutral">{acc.type}</Chip>
                                    {acc.liquid && <span className={styles.flagBadge}>Liquid</span>}
                                    {acc.inHand && <span className={styles.flagBadge}>In-hand</span>}
                                  </div>
                                  {goal && (
                                    <div className={styles.goalProgressBar}>
                                      <div className={styles.goalTrack}>
                                        <div
                                          className={styles.goalFill}
                                          style={{ width: `${goal.percent}%` }}
                                        />
                                      </div>
                                      <span className={styles.goalPercent}>
                                        {goal.reached
                                          ? 'Goal reached'
                                          : `${goal.percent}% · ${formatPaise(goal.remaining).formatted} remaining`}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className={styles.accountRight}>
                                <span className={styles.accountBalance}>
                                  {formatted.whole}
                                  <span className={styles.accountBalanceDim}>{formatted.decimal}</span>
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Owes me section */}
                {owesMePeople.length > 0 && (
                  <div className={styles.accountGroup}>
                    <div className={styles.groupHeader}>
                      <span className={styles.groupTitle}>Owes me</span>
                      <span className={styles.groupTotal}>
                        {formatPaise(totals.owedToMe).whole}
                        <span className={styles.groupTotalDim}>{formatPaise(totals.owedToMe).decimal}</span>
                      </span>
                    </div>

                    <div className={styles.groupRows}>
                      <AnimatePresence initial={false}>
                        {owesMePeople.map(account => renderPersonRow(account))}
                      </AnimatePresence>
                    </div>
                  </div>
                )}

                {/* I owe section */}
                {iOwePeople.length > 0 && (
                  <div className={styles.accountGroup}>
                    <div className={styles.groupHeader}>
                      <span className={styles.groupTitle}>I owe</span>
                      <span className={styles.groupTotal}>
                        {formatPaise(totals.iOwe).whole}
                        <span className={styles.groupTotalDim}>{formatPaise(totals.iOwe).decimal}</span>
                      </span>
                    </div>

                    <div className={styles.groupRows}>
                      <AnimatePresence initial={false}>
                        {iOwePeople.map(account => renderPersonRow(account))}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* 2. TRANSACTIONS TAB */}
        {activeTab === 'transactions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)' }}>
            {/* Filter Controls */}
            <div className={styles.txnControls}>
              <div className={styles.txnSearchRow}>
                <div className={styles.searchBox}>
                  <Search size={14} color="var(--color-text-muted)" />
                  <input
                    type="text"
                    placeholder="Search by note, account or category..."
                    value={txnSearchQuery}
                    onChange={(e) => setTxnSearchQuery(e.target.value)}
                  />
                  {txnSearchQuery && (
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                      onClick={() => setTxnSearchQuery('')}
                    >
                      <X size={13} color="var(--color-text-muted)" />
                    </button>
                  )}
                </div>

                {/* Type Filter Pills */}
                <div className={styles.filterChipsRow}>
                  {(['all', 'income', 'expense', 'transfer'] as const).map(f => (
                    <button
                      key={f}
                      type="button"
                      className={`${styles.filterChip} ${txnTypeFilter === f ? styles.filterChipActive : ''}`}
                      onClick={() => setTxnTypeFilter(f)}
                    >
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </button>
                  ))}
                </div>

                {/* Date-Range Filter Pills */}
                <div className={styles.filterChipsRow}>
                  {[
                    { id: 'this_month', label: 'This month' },
                    { id: 'last_month', label: 'Last month' },
                    { id: 'all', label: 'All' },
                  ].map(r => (
                    <button
                      key={r.id}
                      type="button"
                      className={`${styles.filterChip} ${txnDateRange === r.id ? styles.filterChipActive : ''}`}
                      onClick={() => {
                        setTxnDateRange(r.id as any);
                        if (r.id !== 'all') setTxnMonthFilter('all');
                      }}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Account & Month Selectors & Total In/Out Line */}
              <div className={styles.txnFiltersSecondary}>
                <select
                  value={txnAccountFilter}
                  onChange={(e) => setTxnAccountFilter(e.target.value)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--r-md)',
                    border: '1px solid rgba(42, 39, 36, 0.1)',
                    background: '#ffffff',
                    fontSize: 12,
                    color: 'var(--color-charcoal)',
                    outline: 'none',
                  }}
                >
                  <option value="all">All Accounts & People</option>
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.type === 'receivable' ? 'Person · Owes you' : a.type === 'payable' ? 'Person · You owe' : a.type})
                    </option>
                  ))}
                </select>

                {txnDateRange === 'all' && (
                  <select
                    value={txnMonthFilter}
                    onChange={(e) => setTxnMonthFilter(e.target.value)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 'var(--r-md)',
                      border: '1px solid rgba(42, 39, 36, 0.1)',
                      background: '#ffffff',
                      fontSize: 12,
                      color: 'var(--color-charcoal)',
                      outline: 'none',
                    }}
                  >
                    <option value="all">All Months</option>
                    {availableMonths.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                )}

                {/* Total-in / Total-out for filtered results */}
                <div className={styles.filteredTotalsRow}>
                  <span className={styles.filteredTotalIn}>
                    Total in: <span className={styles.filteredTotalNum}>+{formatPaise(filteredTotals.totalIn).formatted}</span>
                  </span>
                  <span className={styles.filteredTotalDivider}>·</span>
                  <span className={styles.filteredTotalOut}>
                    Total out: <span className={styles.filteredTotalNum}>-{formatPaise(filteredTotals.totalOut).formatted}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Grouped Transactions Table */}
            {groupedTransactions.length === 0 ? (
              <EmptyState
                icon={<Search size={22} />}
                title="No transactions found"
                text={
                  txnSearchQuery || txnTypeFilter !== 'all' || txnAccountFilter !== 'all' || txnDateRange !== 'all' || txnMonthFilter !== 'all'
                    ? 'Try clearing your search query or filters to see past records.'
                    : 'Start by logging your daily income, expenses or transfers.'
                }
                action={{
                  label: '+ Log Transaction',
                  onClick: () => {
                    setEditingTxn(null);
                    setShowTxnSheet(true);
                  },
                }}
              />
            ) : (
              <div className={styles.txnTable}>
                {groupedTransactions.map(group => (
                  <div key={group.date} className={styles.dateGroup}>
                    <div className={styles.dateHeader}>
                      {group.displayDate}
                    </div>
                    <AnimatePresence initial={false}>
                      {group.items.map(txn => {
                        const formatted = formatPaise(txn.amount);
                        const accName = accountMap.get(txn.accountId) ?? 'Unknown';
                        const toAccName = txn.toAccountId ? accountMap.get(txn.toAccountId) ?? 'Unknown' : '';
                        const catName = txn.categoryId ? categoryMap.get(txn.categoryId) : null;

                        return (
                          <motion.div
                            key={txn.id}
                            layout
                            variants={listItemVariants}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            className={styles.txnRow}
                          >
                            <div className={styles.txnLeft}>
                              <div className={styles.iconDisc} style={{ width: 30, height: 30 }}>
                                {txn.type === 'income' ? (
                                  <ArrowDownLeft size={14} color="#2E7D32" />
                                ) : txn.type === 'expense' ? (
                                  <ArrowUpRight size={14} color="var(--color-charcoal)" />
                                ) : (
                                  <ArrowRight size={14} color="var(--color-text-muted)" />
                                )}
                              </div>
                              <div className={styles.txnInfo}>
                                <span className={styles.txnNote}>
                                  {txn.type === 'transfer'
                                    ? `Transfer: ${accName} → ${toAccName}`
                                    : txn.note || catName || 'Transaction'}
                                </span>
                                <span className={styles.txnAccountSub}>
                                  {accName}
                                  {txn.type !== 'transfer' && catName && ` · ${catName}`}
                                </span>
                              </div>
                            </div>

                            <div className={styles.txnRight}>
                              <span
                                className={`${styles.txnAmount} ${txn.type === 'income'
                                  ? styles.txnAmountIncome
                                  : txn.type === 'expense'
                                    ? styles.txnAmountExpense
                                    : styles.txnAmountTransfer
                                  }`}
                              >
                                {txn.type === 'income' ? '+' : txn.type === 'expense' ? '-' : ''}
                                {formatted.whole}
                                <span className={styles.txnAmountDim}>{formatted.decimal}</span>
                              </span>

                              <div className={styles.txnActions}>
                                <button
                                  type="button"
                                  className={styles.iconBtnSmall}
                                  title="Edit Transaction"
                                  onClick={() => {
                                    setEditingTxn(txn);
                                    setShowTxnSheet(true);
                                  }}
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  type="button"
                                  className={styles.iconBtnSmall}
                                  title="Delete Transaction"
                                  onClick={() => handleDeleteTxn(txn)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                ))}

                {filteredTransactions.length > txnPagingLimit && (
                  <button
                    type="button"
                    className={styles.loadMoreBtn}
                    onClick={() => setTxnPagingLimit((prev) => prev + 50)}
                  >
                    + Load more ({filteredTransactions.length - txnPagingLimit} remaining)
                  </button>
                )}
              </div>
            )}
          </div>
        )}


      </div>

      {/* ── SHEETS (MODALS / DRAWERS) ── */}

      {/* Mobile Account Detail Bottom Sheet */}
      {selectedAccount && isMobile && (
        <Sheet
          open={Boolean(selectedAccount)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedAccountId(null);
              setConfirmDeleteTxnId(null);
            }
          }}
          title={selectedAccount.name}
        >
          <div className={styles.mobileAccountDetailSheet}>
            {renderAccountDetailContent(selectedAccount, true)}
          </div>
        </Sheet>
      )}

      {/* Mobile Person Detail Bottom Sheet */}
      {selectedPerson && isMobile && (
        <Sheet
          open={Boolean(selectedPerson)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedPersonId(null);
              setConfirmDeletePersonEntryId(null);
            }
          }}
          title={selectedPerson.name}
        >
          <div className={styles.mobileAccountDetailSheet}>
            {renderPersonDetailContent(selectedPerson, true)}
          </div>
        </Sheet>
      )}

      {/* Transaction Sheet */}
      <Sheet
        open={showTxnSheet}
        onOpenChange={(open) => {
          setShowTxnSheet(open);
          if (!open) setEditingTxn(null);
        }}
        title={editingTxn ? 'Edit Transaction' : 'New Transaction'}
      >
        <TransactionForm
          transaction={editingTxn}
          defaultType={txnSheetDefaultType}
          onSave={() => {
            setShowTxnSheet(false);
            setEditingTxn(null);
          }}
          onSaveAndAddAnother={() => {
            // Sheet remains open for next entry
          }}
          onCancel={() => {
            setShowTxnSheet(false);
            setEditingTxn(null);
          }}
        />
      </Sheet>

      {/* Account Sheet */}
      <Sheet
        open={showAccountSheet}
        onOpenChange={(open) => {
          setShowAccountSheet(open);
          if (!open) setEditingAccount(null);
        }}
        title={
          editingAccount
            ? `Edit ${editingAccount.name}`
            : accountSheetDefaultType === 'receivable' || accountSheetDefaultType === 'payable'
              ? 'Add Person / Debt'
              : 'New Account'
        }
      >
        <AccountForm
          account={editingAccount}
          defaultType={accountSheetDefaultType}
          onSave={() => {
            setShowAccountSheet(false);
            setEditingAccount(null);
          }}
          onCancel={() => {
            setShowAccountSheet(false);
            setEditingAccount(null);
          }}
        />
      </Sheet>

      {/* Person Entry Sheet */}
      {selectedPerson && (
        <Sheet
          open={showPersonEntrySheet}
          onOpenChange={(open) => {
            setShowPersonEntrySheet(open);
            if (!open) {
              setEditingPersonEntry(null);
              setPersonEntryDefaultAmount(undefined);
            }
          }}
          title={
            editingPersonEntry
              ? `Edit Entry: ${selectedPerson.name}`
              : `Record with ${selectedPerson.name}`
          }
        >
          <PersonEntryForm
            key={editingPersonEntry ? editingPersonEntry.id : (personEntryDefaultAmount ? 'repay' : 'add')}
            personAccount={selectedPerson}
            entry={editingPersonEntry}
            defaultDirection={personEntryDefaultDir}
            defaultAmount={personEntryDefaultAmount}
            onSave={() => {
              setShowPersonEntrySheet(false);
              setEditingPersonEntry(null);
              setPersonEntryDefaultAmount(undefined);
            }}
            onCancel={() => {
              setShowPersonEntrySheet(false);
              setEditingPersonEntry(null);
              setPersonEntryDefaultAmount(undefined);
            }}
          />
        </Sheet>
      )}

      {/* Valuation Update Sheet (Crypto / Asset) */}
      {selectedAccount && (
        <Sheet
          open={showValuationSheet}
          onOpenChange={setShowValuationSheet}
          title={`Update Valuation: ${selectedAccount.name}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)' }}>
            <p style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              Enter the current market value of your holding. A snapshot will be saved with today&apos;s date.
            </p>
            <AmountField
              label="New Valuation Amount"
              placeholder="0.00"
              value={newValuationAmount}
              onChange={setNewValuationAmount}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                type="button"
                style={{
                  flex: 1,
                  padding: '10px 16px',
                  background: 'var(--color-charcoal)',
                  color: '#ffffff',
                  borderRadius: 'var(--r-lg)',
                  fontSize: 13,
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={handleSaveValuation}
              >
                Save Valuation
              </button>
              <button
                type="button"
                style={{
                  padding: '10px 16px',
                  background: 'transparent',
                  color: 'var(--color-text-muted)',
                  border: 'none',
                  cursor: 'pointer',
                }}
                onClick={() => setShowValuationSheet(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </Sheet>
      )}

      {/* Undo Toast */}
      {deletedTxn && (
        <div className={styles.toast}>
          <span>Transaction deleted</span>
          <button type="button" className={styles.toastUndoBtn} onClick={handleUndoDelete}>
            Undo
          </button>
        </div>
      )}
      {deletedPersonEntry && (
        <div className={styles.toast}>
          <span>Entry deleted</span>
          <button type="button" className={styles.toastUndoBtn} onClick={handleUndoDeletePersonEntry}>
            Undo
          </button>
        </div>
      )}
    </PageShell>
  );
}
