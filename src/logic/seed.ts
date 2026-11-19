import { db, type Account, type Category, type Transaction, type PersonEntry, type DailyTask, type TaskCompletion, type Todo, type SleepSession, type NetWorthSnapshot } from '../db';
import { logicalDay } from './dates';

/**
 * Generates the complete, cohesive original Maay dataset calibrated for today's logical day.
 */
export function generateOriginalDataset(todayStr: string = logicalDay()) {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const now = new Date().toISOString();

  // Helper to get past/future ISO date string
  const offsetDateStr = (days: number): string => {
    const d = new Date(ty, tm - 1, td + days, 12);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const isoDateTime = (daysOffset: number, hours: number, minutes: number = 0): string => {
    const d = new Date(ty, tm - 1, td + daysOffset, hours, minutes, 0);
    return d.toISOString();
  };

  /* ── 1. ACCOUNTS ── */
  const accounts: Account[] = [
    {
      id: 'acc-hdfc',
      name: 'HDFC Savings',
      type: 'bank',
      openingBalance: 6000000, // ₹60,000 opening
      liquid: true,
      inHand: false,
      goalTarget: 10000000, // ₹1,00,000 target
      sortOrder: 1,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'acc-cash',
      name: 'Wallet Cash',
      type: 'cash',
      openingBalance: 850000, // ₹8,500 opening
      liquid: true,
      inHand: true,
      goalTarget: null,
      sortOrder: 2,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'acc-mf',
      name: 'Mutual Funds Portfolio',
      type: 'invested',
      openingBalance: 17350000, // ₹1,73,500
      liquid: false,
      inHand: false,
      goalTarget: 25000000, // ₹2,50,000
      sortOrder: 3,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'acc-gold',
      name: 'Digital Gold (Sovereign)',
      type: 'other_asset',
      openingBalance: 2500000, // ₹25,000
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 4,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    // People Accounts (Receivables - Owed to me)
    {
      id: 'p-rahul',
      name: 'Rahul Sharma',
      type: 'receivable',
      openingBalance: 500000, // ₹5,000
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 5,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-priya',
      name: 'Priya Patel',
      type: 'receivable',
      openingBalance: 150000, // ₹1,500
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 6,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-vikram',
      name: 'Vikram Mehta',
      type: 'receivable',
      openingBalance: 450000, // ₹4,500
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 7,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-kavita',
      name: 'Kavita Menon',
      type: 'receivable',
      openingBalance: 320000, // ₹3,200
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 8,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-arjun',
      name: 'Arjun Nair',
      type: 'receivable',
      openingBalance: 210000, // ₹2,100
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 9,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    // People Accounts (Payables - I owe)
    {
      id: 'p-aman',
      name: 'Aman Deep',
      type: 'payable',
      openingBalance: 200000, // ₹2,000
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 10,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-rohan',
      name: 'Rohan Gupta',
      type: 'payable',
      openingBalance: 75000, // ₹750
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 11,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-ananya',
      name: 'Ananya Roy',
      type: 'payable',
      openingBalance: 120000, // ₹1,200
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 12,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-tanvi',
      name: 'Tanvi Kapoor',
      type: 'payable',
      openingBalance: 90000, // ₹900
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 13,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-sneha',
      name: 'Sneha Rao',
      type: 'payable',
      openingBalance: 50000, // ₹500
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 14,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-devendra',
      name: 'Devendra Joshi',
      type: 'receivable',
      openingBalance: 0,
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 15,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p-siddharth',
      name: 'Siddharth V.',
      type: 'receivable',
      openingBalance: 0,
      liquid: false,
      inHand: false,
      goalTarget: null,
      sortOrder: 16,
      createdAt: isoDateTime(-30, 9),
      updatedAt: now,
      deletedAt: null,
    },
  ];

  /* ── 2. CATEGORIES ── */
  const categories: Category[] = [
    { id: 'cat-salary', name: 'Salary', type: 'income', icon: 'Briefcase', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-freelance', name: 'Freelance', type: 'income', icon: 'Laptop', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-invest', name: 'Investments & Returns', type: 'income', icon: 'TrendingUp', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-groceries', name: 'Groceries', type: 'expense', icon: 'ShoppingCart', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-dining', name: 'Dining & Food', type: 'expense', icon: 'Utensils', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-shopping', name: 'Shopping & Books', type: 'expense', icon: 'BookOpen', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-utilities', name: 'Utilities & Bills', type: 'expense', icon: 'Zap', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
    { id: 'cat-transport', name: 'Transport & Travel', type: 'expense', icon: 'Car', createdAt: isoDateTime(-30, 9), updatedAt: now, deletedAt: null },
  ];

  /* ── 3. TRANSACTIONS ── */
  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      type: 'income',
      accountId: 'acc-hdfc',
      toAccountId: null,
      categoryId: 'cat-salary',
      amount: 6500000, // ₹65,000
      note: 'Monthly salary credit',
      date: offsetDateStr(-18),
      createdAt: isoDateTime(-18, 10),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-2',
      type: 'income',
      accountId: 'acc-hdfc',
      toAccountId: null,
      categoryId: 'cat-freelance',
      amount: 2500000, // ₹25,000
      note: 'Freelance design client milestone',
      date: offsetDateStr(-10),
      createdAt: isoDateTime(-10, 15),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-3',
      type: 'transfer',
      accountId: 'acc-hdfc',
      toAccountId: 'acc-cash',
      categoryId: null,
      amount: 1000000, // ₹10,000 ATM cash withdrawal
      note: 'ATM cash withdrawal for physical wallet',
      date: offsetDateStr(-8),
      createdAt: isoDateTime(-8, 11),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-4',
      type: 'expense',
      accountId: 'acc-hdfc',
      toAccountId: null,
      categoryId: 'cat-groceries',
      amount: 425000, // ₹4,250
      note: 'Nature Basket monthly groceries',
      date: offsetDateStr(-5),
      createdAt: isoDateTime(-5, 18),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-5',
      type: 'expense',
      accountId: 'acc-cash',
      toAccountId: null,
      categoryId: 'cat-dining',
      amount: 185000, // ₹1,850
      note: 'Team lunch at cafe',
      date: offsetDateStr(-3),
      createdAt: isoDateTime(-3, 14),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-6',
      type: 'expense',
      accountId: 'acc-cash',
      toAccountId: null,
      categoryId: 'cat-shopping',
      amount: 65000, // ₹650
      note: 'Software engineering paperback book',
      date: offsetDateStr(-2),
      createdAt: isoDateTime(-2, 16),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-7',
      type: 'expense',
      accountId: 'acc-hdfc',
      toAccountId: null,
      categoryId: 'cat-utilities',
      amount: 215000, // ₹2,150
      note: 'Electricity BESCOM monthly bill',
      date: offsetDateStr(-1),
      createdAt: isoDateTime(-1, 10),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'tx-8',
      type: 'expense',
      accountId: 'acc-hdfc',
      toAccountId: null,
      categoryId: 'cat-utilities',
      amount: 99900, // ₹999
      note: 'FiberNet broadband subscription',
      date: todayStr,
      createdAt: isoDateTime(0, 9),
      updatedAt: now,
      deletedAt: null,
    },
  ];

  /* ── 4. PERSON ENTRIES ── */
  const personEntries: PersonEntry[] = [
    {
      id: 'pe-rahul-1',
      personAccountId: 'p-rahul',
      direction: 'out', // I lent to Rahul
      amount: 2000000, // ₹20,000 (total owed = 5,000 opening + 20,000 = ₹25,000)
      note: 'Lent for laptop emergency',
      date: offsetDateStr(-12),
      dueDate: offsetDateStr(7),
      interestRate: null,
      interestType: null,
      createdAt: isoDateTime(-12, 12),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'pe-aman-1',
      personAccountId: 'p-aman',
      direction: 'in', // I borrowed from Aman
      amount: 1898500, // ₹18,985 (total I owe = 2,000 opening + 18,985 = ₹20,985)
      note: 'Borrowed for camera lens order',
      date: offsetDateStr(-6),
      dueDate: offsetDateStr(14),
      interestRate: null,
      interestType: null,
      createdAt: isoDateTime(-6, 15),
      updatedAt: now,
      deletedAt: null,
    },
  ];

  /* ── 5. DAILY TASKS ── */
  const dailyTasks: DailyTask[] = [
    {
      id: 'task-1',
      name: 'Morning run 5km',
      type: 'amount',
      targetAmount: 5,
      unit: 'km',
      weekdays: [1, 2, 3, 4, 5, 6], // Mon-Sat
      important: true,
      sortOrder: 1,
      createdAt: isoDateTime(-20, 6),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'task-2',
      name: 'Read 30 pages',
      type: 'amount',
      targetAmount: 30,
      unit: 'pages',
      weekdays: [], // Everyday
      important: false,
      sortOrder: 2,
      createdAt: isoDateTime(-20, 6),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'task-3',
      name: 'Deep work block',
      type: 'amount',
      targetAmount: 90,
      unit: 'min',
      weekdays: [1, 2, 3, 4, 5], // Mon-Fri
      important: true,
      sortOrder: 3,
      createdAt: isoDateTime(-20, 6),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'task-4',
      name: 'Strength training',
      type: 'boolean',
      targetAmount: null,
      unit: null,
      weekdays: [1, 3, 5], // Mon, Wed, Fri
      important: true,
      sortOrder: 4,
      createdAt: isoDateTime(-20, 6),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'task-5',
      name: 'Evening meditation',
      type: 'boolean',
      targetAmount: null,
      unit: null,
      weekdays: [], // Everyday
      important: false,
      sortOrder: 5,
      createdAt: isoDateTime(-20, 6),
      updatedAt: now,
      deletedAt: null,
    },
  ];

  /* ── 6. TASK COMPLETIONS (Past 14 days + Today) ── */
  const taskCompletions: TaskCompletion[] = [];
  for (let i = 14; i >= 0; i--) {
    const dayStr = offsetDateStr(-i);
    // Morning run: completed 5 of 5 km
    taskCompletions.push({
      id: `tc-run-${i}`,
      taskId: 'task-1',
      logicalDay: dayStr,
      value: 5,
      completed: true,
      createdAt: isoDateTime(-i, 7),
      updatedAt: isoDateTime(-i, 7),
      deletedAt: null,
    });
    // Read 30 pages: completed
    taskCompletions.push({
      id: `tc-read-${i}`,
      taskId: 'task-2',
      logicalDay: dayStr,
      value: 30,
      completed: true,
      createdAt: isoDateTime(-i, 21),
      updatedAt: isoDateTime(-i, 21),
      deletedAt: null,
    });
    // Deep work: completed except today (pending)
    if (i > 0) {
      taskCompletions.push({
        id: `tc-work-${i}`,
        taskId: 'task-3',
        logicalDay: dayStr,
        value: 90,
        completed: true,
        createdAt: isoDateTime(-i, 16),
        updatedAt: isoDateTime(-i, 16),
        deletedAt: null,
      });
    }
    // Strength training: on Mon, Wed, Fri
    const d = new Date(ty, tm - 1, td - i, 12);
    const dow = d.getDay();
    if (dow === 1 || dow === 3 || dow === 5) {
      taskCompletions.push({
        id: `tc-gym-${i}`,
        taskId: 'task-4',
        logicalDay: dayStr,
        value: 1,
        completed: true,
        createdAt: isoDateTime(-i, 18),
        updatedAt: isoDateTime(-i, 18),
        deletedAt: null,
      });
    }
    // Meditation: completed except today (evening)
    if (i > 0) {
      taskCompletions.push({
        id: `tc-med-${i}`,
        taskId: 'task-5',
        logicalDay: dayStr,
        value: 1,
        completed: true,
        createdAt: isoDateTime(-i, 22),
        updatedAt: isoDateTime(-i, 22),
        deletedAt: null,
      });
    }
  }

  /* ── 7. TODOS ── */
  const todos: Todo[] = [
    {
      id: 'td-1',
      title: 'Pay electricity bill',
      description: 'Monthly BESCOM utility bill payment',
      dueDate: todayStr,
      dueTime: '17:00',
      priority: 'high',
      completed: false,
      completedAt: null,
      reminder: '1h',
      createdAt: isoDateTime(-2, 10),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'td-2',
      title: 'Call dentist for routine checkup',
      description: 'Dr. Sharma clinic appointment at Indiranagar',
      dueDate: todayStr,
      dueTime: '14:00',
      priority: 'medium',
      completed: false,
      completedAt: null,
      reminder: 'at_time',
      createdAt: isoDateTime(-1, 11),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'td-3',
      title: 'Pick up medical prescription',
      description: 'Apollo Pharmacy order #4492',
      dueDate: todayStr,
      dueTime: null,
      priority: 'low',
      completed: false,
      completedAt: null,
      reminder: 'none',
      createdAt: isoDateTime(-1, 15),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'td-4',
      title: 'Renew car insurance',
      description: 'Compare HDFC ERGO vs Tata AIG quote',
      dueDate: offsetDateStr(3),
      dueTime: '12:00',
      priority: 'medium',
      completed: false,
      completedAt: null,
      reminder: '1d',
      createdAt: isoDateTime(-3, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'td-5',
      title: 'File quarterly GST return',
      description: 'Quarterly compliance filing for freelance work',
      dueDate: offsetDateStr(-2), // Overdue
      dueTime: '18:00',
      priority: 'high',
      completed: false,
      completedAt: null,
      reminder: '1d',
      createdAt: isoDateTime(-5, 9),
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'td-6',
      title: 'Clean and organize desk setup',
      description: 'Cable management and wipe monitors',
      dueDate: offsetDateStr(-1),
      dueTime: null,
      priority: 'low',
      completed: true,
      completedAt: isoDateTime(-1, 20),
      reminder: 'none',
      createdAt: isoDateTime(-2, 14),
      updatedAt: isoDateTime(-1, 20),
      deletedAt: null,
    },
  ];

  /* ── 8. SLEEP SESSIONS (21 Days ending with last night) ── */
  const sleepSessions: SleepSession[] = [];
  for (let i = 21; i >= 1; i--) {
    const nightDate = new Date(ty, tm - 1, td - i, 23, 15, 0);
    // Wake up next morning at 06:45 (7.5 hours = 450 minutes)
    const wakeDate = new Date(nightDate.getTime() + 450 * 60 * 1000);
    const dayStr = logicalDay(wakeDate);

    sleepSessions.push({
      id: `sleep-night-${i}`,
      bedtime: nightDate.toISOString(),
      wakeTime: wakeDate.toISOString(),
      quality: (3 + (i % 3)) as 1 | 2 | 3 | 4 | 5,
      isNap: false,
      logicalDay: dayStr,
      notes: i === 1 ? 'Woke up feeling refreshed. 5 cycles completed.' : null,
      createdAt: nightDate.toISOString(),
      updatedAt: wakeDate.toISOString(),
      deletedAt: null,
    });

    // Afternoon nap every 4 days
    if (i % 4 === 1) {
      const napBed = new Date(ty, tm - 1, td - i + 1, 14, 30, 0);
      const napWake = new Date(napBed.getTime() + 35 * 60 * 1000); // 35 min
      sleepSessions.push({
        id: `sleep-nap-${i}`,
        bedtime: napBed.toISOString(),
        wakeTime: napWake.toISOString(),
        quality: 4,
        isNap: true,
        logicalDay: offsetDateStr(-i + 1),
        notes: 'Quick power nap',
        createdAt: napBed.toISOString(),
        updatedAt: napWake.toISOString(),
        deletedAt: null,
      });
    }
  }

  /* ── 9. NET WORTH SNAPSHOTS (Past 30 Days) ── */
  const netWorthSnapshots: NetWorthSnapshot[] = [];
  // Realistic progression from ~₹2.85L to ~₹3.59L
  const basePaise = 28500000;
  const growthPerDay = Math.round((35900000 - basePaise) / 30);
  for (let i = 30; i >= 0; i--) {
    const dayStr = offsetDateStr(-i);
    const jitter = ((i * 37) % 70000) - 35000;
    const nw = Math.max(0, basePaise + (30 - i) * growthPerDay + jitter);
    netWorthSnapshots.push({
      id: `nw-${dayStr}`,
      date: dayStr,
      netWorth: nw,
    });
  }

  return {
    accounts,
    categories,
    transactions,
    personEntries,
    dailyTasks,
    taskCompletions,
    todos,
    sleepSessions,
    netWorthSnapshots,
  };
}

/**
 * Checks whether the Dexie database is empty or in an incomplete state with zero accounts.
 */
export async function isDatabaseEmpty(): Promise<boolean> {
  const accountCount = await db.accounts.count();
  return accountCount === 0;
}

/**
 * Seeds or restores the complete original dataset into the Dexie database.
 */
export async function seedOriginalData(options: { overwrite?: boolean } = {}): Promise<{ seeded: boolean; recordCount: number }> {
  const { overwrite = false } = options;
  const empty = await isDatabaseEmpty();

  if (!empty && !overwrite) {
    return { seeded: false, recordCount: 0 };
  }

  const data = generateOriginalDataset();
  let totalCount = 0;

  await db.transaction(
    'rw',
    [
      db.accounts,
      db.categories,
      db.transactions,
      db.personEntries,
      db.dailyTasks,
      db.taskCompletions,
      db.todos,
      db.sleepSessions,
      db.netWorthSnapshots,
      db.appSettings,
    ],
    async () => {
      if (overwrite) {
        await db.accounts.clear();
        await db.categories.clear();
        await db.transactions.clear();
        await db.personEntries.clear();
        await db.dailyTasks.clear();
        await db.taskCompletions.clear();
        await db.todos.clear();
        await db.sleepSessions.clear();
        await db.netWorthSnapshots.clear();
      }

      await db.accounts.bulkAdd(data.accounts);
      await db.categories.bulkAdd(data.categories);
      await db.transactions.bulkAdd(data.transactions);
      await db.personEntries.bulkAdd(data.personEntries);
      await db.dailyTasks.bulkAdd(data.dailyTasks);
      await db.taskCompletions.bulkAdd(data.taskCompletions);
      await db.todos.bulkAdd(data.todos);
      await db.sleepSessions.bulkAdd(data.sleepSessions);
      await db.netWorthSnapshots.bulkAdd(data.netWorthSnapshots);

      await db.appSettings.put({ key: 'isSeeded', value: 'true' });
      await db.appSettings.put({ key: 'lastSeedDate', value: new Date().toISOString() });

      totalCount =
        data.accounts.length +
        data.categories.length +
        data.transactions.length +
        data.personEntries.length +
        data.dailyTasks.length +
        data.taskCompletions.length +
        data.todos.length +
        data.sleepSessions.length +
        data.netWorthSnapshots.length;
    }
  );

  return { seeded: true, recordCount: totalCount };
}
