import { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Calendar as CalendarIcon,
  Moon,
  Clock,
  Plus,
  Printer,
  CheckCircle2,
  FileText,
  DollarSign,
  TrendingUp,
} from 'lucide-react';
import {
  db,
  type Todo,
  type DailyTask,
  type TaskCompletion,
  type Transaction,
  type SleepSession,
  type PersonEntry,
  type Account,
  type Category,
  type NetWorthSnapshot,
  type TodoPostponement,
  type VacationDay,
} from '../db';
import { logicalDay } from '../logic/dates';
import { formatPaise } from '../logic/money';
import { getOpenDues } from '../logic/ledger';
import {
  buildMonthCalendarGrid,
  buildWeekCalendarGrid,
  computeMonthlyReport,
  type MonthDayAgenda,
  type CalendarPaymentDue,
} from '../logic/reports';
import {
  PageShell,
  PageHeader,
  StatRow,
  StatCard,
  SegmentedTabs,
  Sheet,
  EmptyState,
  PageSkeletonFallback,
} from '../components/ui';
import { SPRINGS, fadeInVariants } from '../lib/motion';
import TodoForm from '../components/todos/TodoForm';
import TransactionForm from '../components/ledger/TransactionForm';
import {
  WeeklyFinanceChart,
  NetWorthLineChart,
  TaskTrendChart,
  SleepWeeklyChart,
} from '../components/charts/ReportCharts';
import styles from './calendar/calendar.module.css';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/* ── Realistic Demo Datasets for VITE_DEMO=1 ── */
function generateDemoCalendarData(year: number, month: number, todayStr: string) {
  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const daysInMonth = new Date(year, month, 0).getDate();

  const accounts: Account[] = [
    {
      id: 'demo-acc-bank',
      name: 'HDFC Salary Account',
      type: 'bank',
      openingBalance: 12500000,
      liquid: true,
      inHand: false,
      goalTarget: null,
      sortOrder: 0,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-acc-cash',
      name: 'Physical Cash',
      type: 'cash',
      openingBalance: 2400000,
      liquid: true,
      inHand: true,
      goalTarget: null,
      sortOrder: 1,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-acc-rohan',
      name: 'Rohan Sharma',
      type: 'receivable',
      openingBalance: 0,
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 2,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-acc-ananya',
      name: 'Ananya Verma',
      type: 'payable',
      openingBalance: 0,
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 3,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
  ];

  const categories: Category[] = [
    { id: 'cat-salary', name: 'Salary & Income', type: 'income', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'cat-rent', name: 'Rent & Housing', type: 'expense', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'cat-groceries', name: 'Groceries & Food', type: 'expense', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'cat-utilities', name: 'Utilities & Bills', type: 'expense', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'cat-dining', name: 'Dining Out', type: 'expense', icon: null, createdAt: '', updatedAt: '', deletedAt: null },
  ];

  const todos: Todo[] = [
    {
      id: 'demo-td-1',
      title: 'Pay electricity bill',
      description: 'BESCOM utility portal',
      dueDate: `${prefix}-05`,
      dueTime: '18:00',
      priority: 'high',
      completed: true,
      completedAt: `${prefix}-05T12:00:00Z`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-td-2',
      title: 'Review insurance policy renew',
      description: 'HDFC ERGO health cover',
      dueDate: `${prefix}-10`,
      dueTime: '15:00',
      priority: 'medium',
      completed: true,
      completedAt: `${prefix}-10T14:30:00Z`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-td-3',
      title: 'Routine dental cleaning',
      description: 'Dr. Sharma Indiranagar',
      dueDate: todayStr,
      dueTime: '16:00',
      priority: 'medium',
      completed: false,
      completedAt: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-td-4',
      title: 'Quarterly tax advance payment',
      description: 'Challan ITNS 280',
      dueDate: `${prefix}-${Math.min(daysInMonth, 22)}`,
      dueTime: '17:00',
      priority: 'high',
      completed: false,
      completedAt: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
  ];

  const tasks: DailyTask[] = [
    { id: 'demo-tk-gym', name: 'Exercise & Run', type: 'amount', targetAmount: 45, unit: 'min', weekdays: null, important: true, sortOrder: 0, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'demo-tk-read', name: 'Read Book', type: 'boolean', targetAmount: null, unit: null, weekdays: null, important: false, sortOrder: 1, createdAt: '', updatedAt: '', deletedAt: null },
    { id: 'demo-tk-code', name: 'Work on Project', type: 'amount', targetAmount: 60, unit: 'min', weekdays: null, important: true, sortOrder: 2, createdAt: '', updatedAt: '', deletedAt: null },
  ];

  const completions: TaskCompletion[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${prefix}-${String(d).padStart(2, '0')}`;
    if (d % 2 === 0 || d % 3 === 0) {
      completions.push({
        id: `demo-tc-gym-${d}`,
        taskId: 'demo-tk-gym',
        logicalDay: dStr,
        value: 45,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      });
    }
    if (d % 2 === 1) {
      completions.push({
        id: `demo-tc-read-${d}`,
        taskId: 'demo-tk-read',
        logicalDay: dStr,
        value: 1,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      });
    }
    if (d % 3 !== 0) {
      completions.push({
        id: `demo-tc-code-${d}`,
        taskId: 'demo-tk-code',
        logicalDay: dStr,
        value: 60,
        completed: true,
        createdAt: '',
        updatedAt: '',
        deletedAt: null,
      });
    }
  }

  const personEntries: PersonEntry[] = [
    {
      id: 'demo-pe-1',
      personAccountId: 'demo-acc-rohan',
      direction: 'in',
      amount: 1500000,
      note: 'Freelance design settlement',
      date: `${prefix}-02`,
      dueDate: todayStr,
      interestRate: null,
      interestType: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-pe-2',
      personAccountId: 'demo-acc-ananya',
      direction: 'out',
      amount: 450000,
      note: 'Goa roadtrip car rental share',
      date: `${prefix}-08`,
      dueDate: `${prefix}-${Math.min(daysInMonth, 25)}`,
      interestRate: null,
      interestType: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
  ];

  const sleepSessions: SleepSession[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = `${prefix}-${String(d).padStart(2, '0')}`;
    const bedHour = 23;
    const durMins = 440 + ((d * 17) % 65);
    const bedTime = new Date(year, month - 1, d, bedHour, 15);
    const wakeTime = new Date(bedTime.getTime() + durMins * 60 * 1000);

    sleepSessions.push({
      id: `demo-sl-${d}`,
      bedtime: bedTime.toISOString(),
      wakeTime: wakeTime.toISOString(),
      quality: ((d % 3) + 3) as 1 | 2 | 3 | 4 | 5,
      notes: d % 4 === 0 ? 'Felt fresh and well rested' : null,
      isNap: false,
      logicalDay: dStr,
      createdAt: bedTime.toISOString(),
      updatedAt: wakeTime.toISOString(),
      deletedAt: null,
    });
  }

  const transactions: Transaction[] = [
    {
      id: 'demo-tx-salary',
      type: 'income',
      accountId: 'demo-acc-bank',
      toAccountId: null,
      categoryId: 'cat-salary',
      amount: 18500000, // ₹1,85,000
      note: 'Monthly salary credit',
      date: `${prefix}-01`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-tx-rent',
      type: 'expense',
      accountId: 'demo-acc-bank',
      toAccountId: null,
      categoryId: 'cat-rent',
      amount: 4200000, // ₹42,000
      note: 'Apartment rent',
      date: `${prefix}-03`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-tx-groc1',
      type: 'expense',
      accountId: 'demo-acc-bank',
      toAccountId: null,
      categoryId: 'cat-groceries',
      amount: 1245000, // ₹12,450
      note: 'Nature Basket monthly stock',
      date: `${prefix}-07`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-tx-util',
      type: 'expense',
      accountId: 'demo-acc-bank',
      toAccountId: null,
      categoryId: 'cat-utilities',
      amount: 380000, // ₹3,800
      note: 'Airtel Broadband & BESCOM',
      date: `${prefix}-05`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-tx-dining',
      type: 'expense',
      accountId: 'demo-acc-bank',
      toAccountId: null,
      categoryId: 'cat-dining',
      amount: 540000, // ₹5,400
      note: 'Weekend dinner with friends',
      date: `${prefix}-12`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
    {
      id: 'demo-tx-transfer',
      type: 'transfer',
      accountId: 'demo-acc-bank',
      toAccountId: 'demo-acc-cash',
      categoryId: null,
      amount: 1000000, // ₹10,000 transfer (excluded from income/expense)
      note: 'ATM cash replenishment',
      date: `${prefix}-08`,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
    },
  ];

  const netWorthSnapshots: NetWorthSnapshot[] = [
    { id: 'sn-1', date: `${prefix}-01`, netWorth: 142000000 },
    { id: 'sn-2', date: `${prefix}-08`, netWorth: 143500000 },
    { id: 'sn-3', date: `${prefix}-15`, netWorth: 145200000 },
    { id: 'sn-4', date: `${prefix}-${Math.min(daysInMonth, 28)}`, netWorth: 148900000 },
  ];

  const postponements: TodoPostponement[] = [
    { id: 'post-1', todoId: 'demo-td-2', oldDate: `${prefix}-04`, newDate: `${prefix}-10`, createdAt: `${prefix}-04T10:00:00Z`, updatedAt: '', deletedAt: null },
    { id: 'post-2', todoId: 'demo-td-4', oldDate: `${prefix}-15`, newDate: `${prefix}-22`, createdAt: `${prefix}-15T10:00:00Z`, updatedAt: '', deletedAt: null },
    { id: 'post-3', todoId: 'demo-td-4', oldDate: `${prefix}-18`, newDate: `${prefix}-22`, createdAt: `${prefix}-18T10:00:00Z`, updatedAt: '', deletedAt: null },
  ];

  const vacationDays: VacationDay[] = [
    { id: 'vac-1', logicalDay: `${prefix}-14` },
    { id: 'vac-2', logicalDay: `${prefix}-15` },
  ];

  return {
    accounts,
    categories,
    todos,
    tasks,
    completions,
    personEntries,
    sleepSessions,
    transactions,
    netWorthSnapshots,
    postponements,
    vacationDays,
  };
}

export default function CalendarPage() {
  const [searchParams] = useSearchParams();
  const todayStr = useMemo(() => logicalDay(), []);
  const todayDate = useMemo(() => {
    const [y, m, d] = todayStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [todayStr]);

  // Current year & month for navigation
  const [selectedYear, setSelectedYear] = useState(() => todayDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => todayDate.getMonth() + 1); // 1-12

  // Tabs: 'calendar' | 'report'
  const [activeTab, setActiveTab] = useState<'calendar' | 'report'>('calendar');

  // Calendar View: 'month' | 'week'
  const [calendarView, setCalendarView] = useState<'month' | 'week'>('month');

  // Selected Day in Calendar
  const [selectedDayStr, setSelectedDayStr] = useState<string>(todayStr);

  // Agenda Collapsible State
  const [isAgendaOpen, setIsAgendaOpen] = useState(true);

  // Quick Action Sheets
  const [showTodoSheet, setShowTodoSheet] = useState(false);
  const [showTxnSheet, setShowTxnSheet] = useState(false);

  // Live DB Queries
  const rawTodosQuery = useLiveQuery(() => db.todos.filter((t) => !t.deletedAt).toArray(), []);
  const rawTasksQuery = useLiveQuery(() => db.dailyTasks.filter((t) => !t.deletedAt).toArray(), []);
  const rawCompletionsQuery = useLiveQuery(() => db.taskCompletions.filter((c) => !c.deletedAt).toArray(), []);
  const rawTransactionsQuery = useLiveQuery(() => db.transactions.filter((t) => !t.deletedAt).toArray(), []);
  const rawSleepQuery = useLiveQuery(() => db.sleepSessions.filter((s) => !s.deletedAt).toArray(), []);
  const rawPersonEntriesQuery = useLiveQuery(() => db.personEntries.filter((e) => !e.deletedAt).toArray(), []);
  const rawAccountsQuery = useLiveQuery(() => db.accounts.filter((a) => !a.deletedAt).toArray(), []);
  const rawCategoriesQuery = useLiveQuery(() => db.categories.filter((c) => !c.deletedAt).toArray(), []);
  const rawSnapshotsQuery = useLiveQuery(() => db.netWorthSnapshots.toArray(), []);
  const rawPostponementsQuery = useLiveQuery(() => db.todoPostponements.filter((p) => !p.deletedAt).toArray(), []);
  const rawVacationQuery = useLiveQuery(() => db.vacationDays.toArray(), []);

  const isLoaded = rawTodosQuery !== undefined && rawTransactionsQuery !== undefined;

  const rawTodos = rawTodosQuery ?? [];
  const rawTasks = rawTasksQuery ?? [];
  const rawCompletions = rawCompletionsQuery ?? [];
  const rawTransactions = rawTransactionsQuery ?? [];
  const rawSleep = rawSleepQuery ?? [];
  const rawPersonEntries = rawPersonEntriesQuery ?? [];
  const rawAccounts = rawAccountsQuery ?? [];
  const rawCategories = rawCategoriesQuery ?? [];
  const rawSnapshots = rawSnapshotsQuery ?? [];
  const rawPostponements = rawPostponementsQuery ?? [];
  const rawVacation = rawVacationQuery ?? [];

  // Demo mode check
  const isDemoMode =
    isLoaded &&
    (import.meta.env.VITE_DEMO === '1' || searchParams?.get('demo') === '1') &&
    rawTodos.length === 0 &&
    rawTransactions.length === 0;

  const demoData = useMemo(() => {
    return generateDemoCalendarData(selectedYear, selectedMonth, todayStr);
  }, [selectedYear, selectedMonth, todayStr]);

  const todos = isDemoMode ? demoData.todos : rawTodos;
  const tasks = isDemoMode ? demoData.tasks : rawTasks;
  const completions = isDemoMode ? demoData.completions : rawCompletions;
  const transactions = isDemoMode ? demoData.transactions : rawTransactions;
  const sleepSessions = isDemoMode ? demoData.sleepSessions : rawSleep;
  const personEntries = isDemoMode ? demoData.personEntries : rawPersonEntries;
  const accounts = isDemoMode ? demoData.accounts : rawAccounts;
  const categories = isDemoMode ? demoData.categories : rawCategories;
  const netWorthSnapshots = isDemoMode ? demoData.netWorthSnapshots : rawSnapshots;
  const postponements = isDemoMode ? demoData.postponements : rawPostponements;
  const vacationDays = isDemoMode ? demoData.vacationDays : rawVacation;

  // Month grid
  const monthGrid = useMemo(() => {
    return buildMonthCalendarGrid(
      selectedYear,
      selectedMonth,
      todos,
      tasks,
      completions,
      personEntries,
      accounts,
      sleepSessions,
      transactions,
    );
  }, [selectedYear, selectedMonth, todos, tasks, completions, personEntries, accounts, sleepSessions, transactions]);

  // Week grid
  const weekGrid = useMemo(() => {
    return buildWeekCalendarGrid(
      selectedDayStr,
      todos,
      tasks,
      completions,
      personEntries,
      accounts,
      sleepSessions,
      transactions,
    );
  }, [selectedDayStr, todos, tasks, completions, personEntries, accounts, sleepSessions, transactions]);

  // Selected Day Agenda Object
  const selectedDayAgenda: MonthDayAgenda = useMemo(() => {
    // Search in monthGrid or build on the fly
    const found = monthGrid.find((d) => d.dateStr === selectedDayStr);
    if (found) return found;

    // Fallback: search in weekGrid
    const weekFound = weekGrid.find((d) => d.dateStr === selectedDayStr);
    if (weekFound) return weekFound;

    const [, , d] = selectedDayStr.split('-').map(Number);
    return {
      dateStr: selectedDayStr,
      dayOfMonth: d,
      isCurrentMonth: true,
      todos: todos.filter((t) => !t.deletedAt && t.dueDate === selectedDayStr),
      taskCompletionsCount: 0,
      totalScheduledTasks: 0,
      paymentsDue: [],
      paymentDueCount: 0,
      sleepSession: null,
      transactions: transactions.filter((t) => !t.deletedAt && t.date === selectedDayStr),
    };
  }, [monthGrid, weekGrid, selectedDayStr, todos, transactions]);

  // Monthly Report Data
  const reportData = useMemo(() => {
    return computeMonthlyReport(
      selectedYear,
      selectedMonth,
      transactions,
      tasks,
      completions,
      sleepSessions,
      categories,
      netWorthSnapshots,
      todos,
      postponements,
      vacationDays,
    );
  }, [
    selectedYear,
    selectedMonth,
    transactions,
    tasks,
    completions,
    sleepSessions,
    categories,
    netWorthSnapshots,
    todos,
    postponements,
    vacationDays,
  ]);

  // Navigation handlers
  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    // Check if in report mode and next month is in the future
    const curYear = todayDate.getFullYear();
    const curMonth = todayDate.getMonth() + 1;
    if (activeTab === 'report' && (selectedYear > curYear || (selectedYear === curYear && selectedMonth >= curMonth))) {
      return; // No future months in report tab
    }

    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleTodayClick = () => {
    setSelectedYear(todayDate.getFullYear());
    setSelectedMonth(todayDate.getMonth() + 1);
    setSelectedDayStr(todayStr);
  };

  const isNextMonthDisabled = useMemo(() => {
    if (activeTab !== 'report') return false;
    const curYear = todayDate.getFullYear();
    const curMonth = todayDate.getMonth() + 1;
    return selectedYear > curYear || (selectedYear === curYear && selectedMonth >= curMonth);
  }, [activeTab, selectedYear, selectedMonth, todayDate]);

  // Formatted date string for selected day title
  const formattedSelectedDayTitle = useMemo(() => {
    const [y, m, d] = selectedDayStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString(undefined, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDayStr]);

  // Agenda upcoming items for the next 14 days
  const agendaUpcomingDays = useMemo(() => {
    const [ty, tm, td] = todayStr.split('-').map(Number);
    const list: MonthDayAgenda[] = [];

    for (let i = 0; i < 14; i++) {
      const cur = new Date(ty, tm - 1, td + i);
      const cy = cur.getFullYear();
      const cm = String(cur.getMonth() + 1).padStart(2, '0');
      const cd = String(cur.getDate()).padStart(2, '0');
      const dStr = `${cy}-${cm}-${cd}`;

      const dayTodos = todos.filter((t) => !t.deletedAt && t.dueDate === dStr);
      const dayPayments: CalendarPaymentDue[] = [];
      for (const a of accounts) {
        if (a.deletedAt || (a.type !== 'receivable' && a.type !== 'payable')) continue;
        const pEntries = personEntries.filter(e => e.personAccountId === a.id && !e.deletedAt);
        const openDues = getOpenDues(a, pEntries);
        for (const due of openDues) {
          if (due.dueDate === dStr) {
            const orig = pEntries.find(e => e.id === due.entryId);
            dayPayments.push({
              id: due.entryId,
              personAccountId: a.id,
              personName: a.name || 'Person',
              amount: due.outstanding,
              direction: a.type === 'receivable' ? 'in' : 'out',
              dueDate: due.dueDate,
              note: orig?.note ?? '',
            });
          }
        }
      }

      if (dayTodos.length > 0 || dayPayments.length > 0) {
        list.push({
          dateStr: dStr,
          dayOfMonth: cur.getDate(),
          isCurrentMonth: true,
          todos: dayTodos,
          taskCompletionsCount: 0,
          totalScheduledTasks: 0,
          paymentsDue: dayPayments,
          paymentDueCount: dayPayments.length,
          sleepSession: null,
          transactions: [],
        });
      }
    }
    return list;
  }, [todayStr, todos, personEntries, accounts]);

  // Toggle todo completion directly from aside
  const handleToggleTodo = async (todo: Todo) => {
    if (isDemoMode) return;
    const now = new Date().toISOString();
    await db.todos.update(todo.id, {
      completed: !todo.completed,
      completedAt: !todo.completed ? now : null,
      updatedAt: now,
    });
  };

  if (!isLoaded) {
    return <PageSkeletonFallback title="Calendar" />;
  }

  return (
    <PageShell>
      <div className={styles.pageContainer}>
        {/* Page Header with Prev / Today / Next and View Toggle */}
        <PageHeader
          title="Calendar"
          subtitle={`${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
          actions={
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {/* Grouped Prev / Today / Next control */}
              <div className={styles.headerNavGroup}>
                <button
                  type="button"
                  className={styles.navBtn}
                  onClick={handlePrevMonth}
                  title="Previous month"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className={styles.todayBtn}
                  onClick={handleTodayClick}
                  title="Go to Today"
                >
                  Today
                </button>
                <button
                  type="button"
                  className={styles.navBtn}
                  onClick={handleNextMonth}
                  disabled={isNextMonthDisabled}
                  title={isNextMonthDisabled ? 'Future months unavailable in report' : 'Next month'}
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {/* Month | Week View Toggle (on Calendar Tab) */}
              {activeTab === 'calendar' && (
                <SegmentedTabs
                  tabs={[
                    { id: 'month', label: 'Month' },
                    { id: 'week', label: 'Week' },
                  ]}
                  activeId={calendarView}
                  onChange={(id) => setCalendarView(id as 'month' | 'week')}
                />
              )}
            </div>
          }
        />

        {/* Primary Page Tabs: Calendar vs Monthly Report */}
        <div style={{ width: 'fit-content' }}>
          <SegmentedTabs
            tabs={[
              { id: 'calendar', label: 'Calendar' },
              { id: 'report', label: 'Monthly report' },
            ]}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id as 'calendar' | 'report')}
          />
        </div>

        {/* ── 1. CALENDAR TAB ── */}
        <AnimatePresence mode="wait" initial={false}>
          {activeTab === 'calendar' ? (
            <motion.div
              key="calendar-tab"
              variants={fadeInVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              transition={{ duration: 0.2 }}
            >
              <div className={styles.contentGrid}>
            {/* Main Column (8 cols): Month / Week Grid + Collapsible Agenda */}
            <div className={styles.mainColumn}>
              {/* Calendar Grid Card */}
              <div className={styles.card}>
                {calendarView === 'month' ? (
                  <div className={styles.monthGridWrapper}>
                    {/* Weekday Labels Mon to Sun */}
                    <div className={styles.weekdayHeaderRow}>
                      <div>Mon</div>
                      <div>Tue</div>
                      <div>Wed</div>
                      <div>Thu</div>
                      <div>Fri</div>
                      <div>Sat</div>
                      <div>Sun</div>
                    </div>

                    {/* Month Grid Cells (7 columns) */}
                    <div className={styles.monthGrid}>
                      {monthGrid.map((day) => {
                        const isToday = day.dateStr === todayStr;
                        const isSelected = day.dateStr === selectedDayStr;

                        const taskRatio =
                          day.totalScheduledTasks > 0
                            ? Math.round((day.taskCompletionsCount / day.totalScheduledTasks) * 100)
                            : 0;

                        return (
                          <motion.div
                            key={day.dateStr}
                            whileTap={{ scale: 0.96 }}
                            transition={SPRINGS.spring}
                            className={`${styles.calendarCell} ${
                              !day.isCurrentMonth ? styles.calendarCellDimmed : ''
                            } ${isSelected ? styles.calendarCellSelected : ''}`}
                            onClick={() => setSelectedDayStr(day.dateStr)}
                            tabIndex={0}
                            role="button"
                            aria-label={`${day.dateStr}, ${day.todos.length} to-dos`}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                setSelectedDayStr(day.dateStr);
                              }
                            }}
                          >
                            <div className={styles.cellTopRow}>
                              <span
                                className={`${styles.dayNumber} ${
                                  isToday ? styles.dayNumberToday : ''
                                }`}
                              >
                                {day.dayOfMonth}
                              </span>

                              {day.sleepSession && (
                                <span title="Sleep record" style={{ display: 'inline-flex' }}>
                                  <Moon size={11} className={styles.cellMoonIcon} />
                                </span>
                              )}
                            </div>

                            {/* Markers Area */}
                            <div className={styles.cellMarkersArea}>
                              {/* Task completion progress bar */}
                              {day.totalScheduledTasks > 0 && (
                                <div
                                  className={styles.taskProgressBarTrack}
                                  title={`${day.taskCompletionsCount} of ${day.totalScheduledTasks} tasks done (${taskRatio}%)`}
                                >
                                  <div
                                    className={styles.taskProgressBarFill}
                                    style={{ width: `${taskRatio}%` }}
                                  />
                                </div>
                              )}

                              {/* Indicator Dots */}
                              <div className={styles.markerDotsRow}>
                                {day.todos.slice(0, 3).map((t) => (
                                  <span
                                    key={t.id}
                                    className={styles.markerDotTodo}
                                    title={`To-do: ${t.title}`}
                                  />
                                ))}

                                {day.paymentsDue.slice(0, 2).map((p) => (
                                  <span
                                    key={p.id}
                                    className={styles.markerDotPayment}
                                    title={`Payment due: ${p.personName} (${formatPaise(p.amount).formatted})`}
                                  />
                                ))}

                                {day.todos.length + day.paymentDueCount > 4 && (
                                  <span className={styles.markerOverflowPill}>
                                    +{day.todos.length + day.paymentDueCount - 4}
                                  </span>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Week View (7 Columns) */
                  <div className={styles.weekGrid}>
                    {weekGrid.map((day) => {
                      const isToday = day.dateStr === todayStr;
                      const isSelected = day.dateStr === selectedDayStr;
                      const [y, m, d] = day.dateStr.split('-').map(Number);
                      const dt = new Date(y, m - 1, d);
                      const dayName = dt.toLocaleDateString(undefined, { weekday: 'short' });

                      return (
                        <motion.div
                          key={day.dateStr}
                          whileTap={{ scale: 0.98 }}
                          transition={SPRINGS.spring}
                          className={`${styles.weekCol} ${
                            isSelected ? styles.weekColSelected : ''
                          }`}
                          onClick={() => setSelectedDayStr(day.dateStr)}
                        >
                          <div className={styles.weekColHeader}>
                            <span className={styles.weekColDayName}>{dayName}</span>
                            <span
                              className={`${styles.dayNumber} ${
                                isToday ? styles.dayNumberToday : ''
                              }`}
                            >
                              {day.dayOfMonth}
                            </span>
                          </div>

                          {/* All-Day Strip */}
                          <div className={styles.weekAllDayStrip}>
                            {day.paymentsDue.map((p) => (
                              <div
                                key={p.id}
                                className={`${styles.allDayChip} ${styles.allDayPaymentChip}`}
                                title={`Payment due: ${p.personName}`}
                              >
                                <DollarSign size={10} />
                                {p.personName.split(' ')[0]}
                              </div>
                            ))}

                            {day.totalScheduledTasks > 0 && (
                              <div
                                className={`${styles.allDayChip} ${styles.allDayTaskChip}`}
                                title={`${day.taskCompletionsCount}/${day.totalScheduledTasks} tasks done`}
                              >
                                <CheckCircle2 size={10} />
                                {day.taskCompletionsCount}/{day.totalScheduledTasks}
                              </div>
                            )}
                          </div>

                          {/* To-dos List */}
                          <div className={styles.weekTimeSlotsList}>
                            {day.todos.map((t) => (
                              <div key={t.id} className={styles.weekTodoItem}>
                                <span className={styles.weekTodoTitle}>{t.title}</span>
                                {t.dueTime && (
                                  <span className={styles.weekTodoTime}>
                                    <Clock size={8} style={{ display: 'inline', marginRight: 2 }} />
                                    {t.dueTime}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Collapsible Agenda List Below Grid */}
              <div className={styles.card}>
                <button
                  type="button"
                  className={styles.agendaAccordionToggle}
                  onClick={() => setIsAgendaOpen(!isAgendaOpen)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CalendarIcon size={16} />
                    Upcoming Agenda (Next 14 Days)
                  </div>
                  {isAgendaOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {isAgendaOpen && (
                  <div className={styles.agendaList}>
                    {agendaUpcomingDays.length === 0 ? (
                      <div style={{ fontSize: 13, color: 'var(--color-text-muted)', padding: '6px 0' }}>
                        No upcoming to-dos or due payments in the next 14 days.
                      </div>
                    ) : (
                      agendaUpcomingDays.map((agendaDay) => {
                        const [y, m, d] = agendaDay.dateStr.split('-').map(Number);
                        const dt = new Date(y, m - 1, d);
                        const dateLabel = dt.toLocaleDateString(undefined, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        });

                        return (
                          <div key={agendaDay.dateStr} className={styles.agendaDayGroup}>
                            <span className={styles.agendaDayLabel}>{dateLabel}</span>
                            <div className={styles.agendaDayCard}>
                              {agendaDay.todos.map((t) => (
                                <div key={t.id} className={styles.agendaItemRow}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <input
                                      type="checkbox"
                                      checked={t.completed}
                                      onChange={() => handleToggleTodo(t)}
                                      className={styles.asideCheckbox}
                                    />
                                    <span style={{ textDecoration: t.completed ? 'line-through' : 'none' }}>
                                      {t.title}
                                    </span>
                                  </div>
                                  {t.dueTime && (
                                    <span style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>
                                      {t.dueTime}
                                    </span>
                                  )}
                                </div>
                              ))}

                              {agendaDay.paymentsDue.map((p) => (
                                <div key={p.id} className={styles.agendaItemRow}>
                                  <span style={{ color: 'var(--color-red)', fontWeight: 500 }}>
                                    Payment Due: {p.personName}
                                  </span>
                                  <span style={{ fontFamily: 'var(--font-display)', color: 'var(--color-red)' }}>
                                    {formatPaise(p.amount).formatted}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Aside Column (4 cols): Selected Day Detail Panel */}
            <div className={styles.asideColumn}>
              <div className={styles.card}>
                <div className={styles.asideDayHeader}>
                  <div className={styles.asideDayTitle}>{formattedSelectedDayTitle}</div>
                  <div className={styles.asideActionButtons}>
                    <button
                      type="button"
                      className={styles.asideSmallActionBtn}
                      onClick={() => setShowTodoSheet(true)}
                      title="Add to-do for this date"
                    >
                      <Plus size={12} />
                      To-do
                    </button>
                    <button
                      type="button"
                      className={styles.asideSmallActionBtn}
                      onClick={() => setShowTxnSheet(true)}
                      title="Add transaction on this date"
                    >
                      <Plus size={12} />
                      Txn
                    </button>
                  </div>
                </div>

                {/* Selected Day Content Sections */}
                {selectedDayAgenda.todos.length === 0 &&
                selectedDayAgenda.paymentDueCount === 0 &&
                selectedDayAgenda.totalScheduledTasks === 0 &&
                !selectedDayAgenda.sleepSession &&
                selectedDayAgenda.transactions.length === 0 ? (
                  <EmptyState
                    icon={<CalendarIcon size={20} />}
                    title="Nothing planned"
                    text="No items scheduled for this day. Add a to-do or log a transaction."
                    action={{
                      label: '+ Add To-do',
                      onClick: () => setShowTodoSheet(true),
                    }}
                  />
                ) : (
                  <>
                    {/* 1. To-dos for this day */}
                    {selectedDayAgenda.todos.length > 0 && (
                      <div className={styles.asideSection}>
                        <span className={styles.asideSectionLabel}>
                          To-dos ({selectedDayAgenda.todos.length})
                        </span>
                        <div className={styles.asideItemsList}>
                          {selectedDayAgenda.todos.map((t) => (
                            <div key={t.id} className={styles.asideTodoRow}>
                              <input
                                type="checkbox"
                                checked={t.completed}
                                onChange={() => handleToggleTodo(t)}
                                className={styles.asideCheckbox}
                              />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  className={
                                    t.completed ? styles.asideTodoTitleDone : undefined
                                  }
                                >
                                  {t.title}
                                </div>
                                {t.dueTime && (
                                  <div style={{ fontSize: 10, color: 'var(--color-text-muted)' }}>
                                    Due at {t.dueTime}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 2. Payments Due on this day */}
                    {selectedDayAgenda.paymentDueCount > 0 && (
                      <div className={styles.asideSection}>
                        <span className={styles.asideSectionLabel}>
                          Payments Due ({selectedDayAgenda.paymentDueCount})
                        </span>
                        <div className={styles.asideItemsList}>
                          {selectedDayAgenda.paymentsDue.map((p) => (
                            <div key={p.id} className={styles.asidePaymentRow}>
                              <div>
                                <div className={styles.asidePaymentPerson}>{p.personName}</div>
                                <div className={styles.asidePaymentSub}>
                                  {p.direction === 'in' ? 'Owed to me' : 'I owe'}
                                </div>
                              </div>
                              <div className={styles.asidePaymentAmount}>
                                {formatPaise(p.amount).formatted}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3. Daily Tasks Progress */}
                    {selectedDayAgenda.totalScheduledTasks > 0 && (
                      <div className={styles.asideSection}>
                        <span className={styles.asideSectionLabel}>
                          <span>Daily Tasks</span>
                          <span>
                            {selectedDayAgenda.taskCompletionsCount} of{' '}
                            {selectedDayAgenda.totalScheduledTasks}
                          </span>
                        </span>
                        <div className={styles.taskProgressBarTrack} style={{ height: 6 }}>
                          <div
                            className={styles.taskProgressBarFill}
                            style={{
                              width: `${Math.round(
                                (selectedDayAgenda.taskCompletionsCount /
                                  selectedDayAgenda.totalScheduledTasks) *
                                  100,
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 4. Sleep Record */}
                    {selectedDayAgenda.sleepSession && (
                      <div className={styles.asideSection}>
                        <span className={styles.asideSectionLabel}>Sleep</span>
                        <div className={styles.asideSleepBox}>
                          <div>
                            <div className={styles.asideSleepMain}>
                              {selectedDayAgenda.sleepSession.quality && (
                                <span style={{ color: '#d97706', fontSize: 14, marginRight: 6 }}>
                                  {'★'.repeat(selectedDayAgenda.sleepSession.quality)}
                                </span>
                              )}
                              Night Sleep
                            </div>
                            <div className={styles.asideSleepSub}>
                              Recorded for {selectedDayAgenda.dateStr}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 5. Transactions logged that day */}
                    {selectedDayAgenda.transactions.length > 0 && (
                      <div className={styles.asideSection}>
                        <span className={styles.asideSectionLabel}>
                          Transactions ({selectedDayAgenda.transactions.length})
                        </span>
                        <div className={styles.asideItemsList}>
                          {selectedDayAgenda.transactions.map((txn) => (
                            <div key={txn.id} className={styles.asideTxnRow}>
                              <div>
                                <span style={{ fontWeight: 500 }}>{txn.note || txn.type}</span>
                                <span style={{ fontSize: 10, color: 'var(--color-text-muted)', marginLeft: 6 }}>
                                  ({txn.type})
                                </span>
                              </div>
                              <span
                                style={{
                                  fontFamily: 'var(--font-display)',
                                  fontWeight: 600,
                                  color:
                                    txn.type === 'income'
                                      ? 'var(--color-green)'
                                      : txn.type === 'expense'
                                      ? 'var(--color-red)'
                                      : 'var(--color-charcoal)',
                                }}
                              >
                                {txn.type === 'expense' ? '-' : txn.type === 'income' ? '+' : ''}
                                {formatPaise(txn.amount).formatted}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        /* ── 2. MONTHLY REPORT TAB ── */
        <motion.div
          key="report-tab"
          variants={fadeInVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          transition={{ duration: 0.2 }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)' }}>
            {/* Report Header Row with Month Selector and Export Print Button */}
            <div className={styles.reportMonthPickerRow}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--color-charcoal)' }}>
                  Monthly Report: {reportData.monthLabel}
                </h3>
                <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 2 }}>
                  Comprehensive financial, task, and sleep performance breakdown
                </div>
              </div>

              <button
                type="button"
                className={styles.reportPrintBtn}
                onClick={() => window.print()}
                title="Print or export PDF report"
              >
                <Printer size={14} />
                Export report
              </button>
            </div>

            {/* StatRow: Income, Expense, Net Saved, Net Worth Change */}
            <StatRow>
              {/* 1. Income */}
              <StatCard
                label="Income"
                value={
                  <>
                    {formatPaise(reportData.incomePaise).whole}
                    <span style={{ fontSize: 14, opacity: 0.6 }}>
                      {formatPaise(reportData.incomePaise).decimal}
                    </span>
                  </>
                }
                subLine={<span style={{ color: 'var(--color-green)' }}>Transfers excluded</span>}
              />

              {/* 2. Expense */}
              <StatCard
                label="Expense"
                value={
                  <>
                    {formatPaise(reportData.expensePaise).whole}
                    <span style={{ fontSize: 14, opacity: 0.6 }}>
                      {formatPaise(reportData.expensePaise).decimal}
                    </span>
                  </>
                }
                subLine={<span style={{ color: 'var(--color-red)' }}>Transfers excluded</span>}
              />

              {/* 3. Net Saved */}
              <StatCard
                label="Net Saved"
                value={
                  <>
                    {formatPaise(reportData.netSavingsPaise).whole}
                    <span style={{ fontSize: 14, opacity: 0.6 }}>
                      {formatPaise(reportData.netSavingsPaise).decimal}
                    </span>
                  </>
                }
                subLine={
                  <span
                    style={{
                      color:
                        reportData.netSavingsPaise >= 0 ? 'var(--color-green)' : 'var(--color-red)',
                    }}
                  >
                    {reportData.netSavingsPaise >= 0 ? 'Positive savings' : 'Deficit'}
                  </span>
                }
              />

              {/* 4. Net Worth Change */}
              <StatCard
                label="Net Worth Change"
                value={
                  reportData.netWorthChangePaise !== null ? (
                    <>
                      {reportData.netWorthChangePaise >= 0 ? '+' : ''}
                      {formatPaise(reportData.netWorthChangePaise).whole}
                      <span style={{ fontSize: 14, opacity: 0.6 }}>
                        {formatPaise(reportData.netWorthChangePaise).decimal}
                      </span>
                    </>
                  ) : (
                    '-'
                  )
                }
                subLine={
                  reportData.netWorthChangePaise !== null ? (
                    <span
                      style={{
                        color:
                          reportData.netWorthChangePaise >= 0
                            ? 'var(--color-green)'
                            : 'var(--color-red)',
                      }}
                    >
                      From snapshots
                    </span>
                  ) : (
                    'Need snapshots'
                  )
                }
              />
            </StatRow>

            {/* Charts Grid: 2x2 Grid */}
            <div className={styles.reportChartsGrid}>
              {/* Chart 1: Income vs Expense by Week */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <TrendingUp size={16} />
                  Income vs Expense (by Week)
                </div>
                <div className={styles.cardSubtitle}>
                  Weekly financial flow (Charcoal = Income, Cream = Expense)
                </div>
                <WeeklyFinanceChart data={reportData.weeklyFinance} height={180} />
              </div>

              {/* Chart 2: Net Worth Line for the Month */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <DollarSign size={16} />
                  Net Worth Trajectory
                </div>
                <div className={styles.cardSubtitle}>
                  Daily valuation snapshots recorded across {reportData.monthLabel}
                </div>
                <NetWorthLineChart data={reportData.netWorthTrend} height={180} />
              </div>

              {/* Chart 3: Daily Task Completion Trend */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <CheckCircle2 size={16} />
                  Daily Task Completion Trend
                </div>
                <div className={styles.cardSubtitle}>
                  {reportData.taskCompletionRate}% monthly average (Amber = Vacation paused)
                </div>
                <TaskTrendChart data={reportData.taskTrend} height={180} />
              </div>

              {/* Chart 4: Sleep Duration & Consistency by Week */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <Moon size={16} />
                  Sleep Duration by Week
                </div>
                <div className={styles.cardSubtitle}>
                  Monthly average: {reportData.averageSleepHours}h/night ({reportData.totalSleepHours}h total)
                </div>
                <SleepWeeklyChart data={reportData.sleepWeeklyAvg} height={180} />
              </div>
            </div>

            {/* Report Detail Lists: Top Categories, Most Postponed, Best/Worst Tasks */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: 'var(--space-20)',
              }}
            >
              {/* List 1: Top 5 Expense Categories */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <FileText size={16} />
                  Top Expense Categories
                </div>

                {reportData.topExpenseCategories.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                    No categorized expenses recorded this month.
                  </div>
                ) : (
                  reportData.topExpenseCategories.map((cat) => (
                    <div key={cat.categoryId ?? 'uncat'} className={styles.categoryProgressBar}>
                      <div className={styles.categoryProgressHeader}>
                        <span style={{ fontWeight: 500 }}>{cat.categoryName}</span>
                        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600 }}>
                          {formatPaise(cat.amountPaise).formatted} ({cat.percentage}%)
                        </span>
                      </div>
                      <div className={styles.categoryProgressTrack}>
                        <div
                          className={styles.categoryProgressFill}
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* List 2: Most Postponed To-dos */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <Clock size={16} />
                  Most Postponed To-dos
                </div>

                {reportData.mostPostponedTodos.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
                    No postponed to-dos logged this month. Excellent execution!
                  </div>
                ) : (
                  <div className={styles.taskPerfList}>
                    {reportData.mostPostponedTodos.map((item) => (
                      <div key={item.todoId} className={styles.taskPerfRow}>
                        <span style={{ fontWeight: 500 }}>{item.title}</span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--color-red)',
                            background: 'rgba(220, 38, 38, 0.1)',
                            padding: '2px 8px',
                            borderRadius: 'var(--r-full)',
                          }}
                        >
                          Postponed {item.count}×
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* List 3: Tasks Performance (Best and Worst) */}
              <div className={styles.card}>
                <div className={styles.cardTitle}>
                  <CheckCircle2 size={16} />
                  Task Performance
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        color: 'var(--color-green)',
                        letterSpacing: '0.04em',
                      }}
                    >
                      Highest Completion
                    </span>
                    <div className={styles.taskPerfList} style={{ marginTop: 4 }}>
                      {reportData.taskPerformance.best.length === 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                          No task logs recorded
                        </div>
                      ) : (
                        reportData.taskPerformance.best.map((t) => (
                          <div key={t.taskId} className={styles.taskPerfRow}>
                            <span>{t.name}</span>
                            <span style={{ fontWeight: 600, color: 'var(--color-green)' }}>
                              {t.rate}% ({t.completedDays}/{t.scheduledDays})
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        color: 'var(--color-red)',
                        letterSpacing: '0.04em',
                      }}
                    >
                      Lowest Completion
                    </span>
                    <div className={styles.taskPerfList} style={{ marginTop: 4 }}>
                      {reportData.taskPerformance.worst.length === 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                          No task logs recorded
                        </div>
                      ) : (
                        reportData.taskPerformance.worst.map((t) => (
                          <div key={t.taskId} className={styles.taskPerfRow}>
                            <span>{t.name}</span>
                            <span style={{ fontWeight: 600, color: 'var(--color-red)' }}>
                              {t.rate}% ({t.completedDays}/{t.scheduledDays})
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>

        {/* Quick Action Sheet: Add To-do for selected date */}
        <Sheet
          open={showTodoSheet}
          onOpenChange={setShowTodoSheet}
          title="Add To-do"
          description={`Create a new task scheduled for ${formattedSelectedDayTitle}`}
        >
          <TodoForm
            initialDueDate={selectedDayStr}
            onSave={() => setShowTodoSheet(false)}
            onCancel={() => setShowTodoSheet(false)}
          />
        </Sheet>

        {/* Quick Action Sheet: Add Transaction for selected date */}
        <Sheet
          open={showTxnSheet}
          onOpenChange={setShowTxnSheet}
          title="Log Transaction"
          description={`Record an income, expense, or transfer on ${formattedSelectedDayTitle}`}
        >
          <TransactionForm
            initialDate={selectedDayStr}
            onSave={() => setShowTxnSheet(false)}
            onCancel={() => setShowTxnSheet(false)}
          />
        </Sheet>
      </div>
    </PageShell>
  );
}
