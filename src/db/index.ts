import Dexie, { type EntityTable } from 'dexie';

/* ── Row base ── */
export interface BaseRow {
  id: string;
  createdAt: string;   // ISO
  updatedAt: string;   // ISO
  deletedAt: string | null;
}

/* ── Accounts ── */
export type AccountType =
  | 'cash'
  | 'bank'
  | 'wallet'
  | 'crypto'
  | 'invested'
  | 'other_asset'
  | 'receivable'
  | 'payable';

export interface Account extends BaseRow {
  name: string;
  type: AccountType;
  openingBalance: number; // paise
  liquid: boolean;
  inHand: boolean;
  goalTarget: number | null; // paise
  sortOrder: number;
}

/* ── Transactions ── */
export type TxnType = 'income' | 'expense' | 'transfer';

export interface Transaction extends BaseRow {
  type: TxnType;
  accountId: string;
  toAccountId: string | null; // for transfers
  categoryId: string | null;
  amount: number; // paise, always positive
  note: string;
  date: string; // YYYY-MM-DD (logical day)
}

/* ── Categories ── */
export interface Category extends BaseRow {
  name: string;
  type: 'income' | 'expense';
  icon: string | null;
}

/* ── People (receivable/payable entries) ── */
export interface PersonEntry extends BaseRow {
  personAccountId: string; // FK to Account (type receivable or payable)
  direction: 'in' | 'out'; // in = they pay me, out = I pay them / I lend
  amount: number; // paise
  note: string;
  date: string;
  dueDate: string | null;
  // interest fields - nullable, reserved for later
  interestRate: number | null;
  interestType: string | null;
  transferTxnId?: string | null;
}

/* ── Valuation Snapshots (crypto/assets) ── */
export interface ValuationSnapshot extends BaseRow {
  accountId: string;
  value: number; // paise
  date: string;
}

/* ── Net Worth Snapshots ── */
export interface NetWorthSnapshot {
  id: string;
  date: string; // logical day
  netWorth: number; // paise
}

/* ── Daily Tasks ── */
export interface DailyTask extends BaseRow {
  name: string;
  type: 'boolean' | 'amount';
  targetAmount: number | null; // for amount-type tasks
  unit: string | null; // e.g. "min", "pages"
  weekdays: number[] | null; // 1=Mon..7=Sun, null = every day
  important: boolean;
  sortOrder: number;
}

export interface TaskCompletion extends BaseRow {
  taskId: string;
  logicalDay: string;
  value: number; // 1 for boolean, actual amount for amount-type
  completed: boolean;
}

/* ── To-dos ── */
export interface Todo extends BaseRow {
  title: string;
  description: string | null;
  dueDate: string | null;
  dueTime: string | null;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  completedAt: string | null;
  reminder?: string | null;
}

export interface TodoPostponement extends BaseRow {
  todoId: string;
  oldDate: string | null;
  newDate: string | null;
}

/* ── Sleep ── */
export interface SleepSession extends BaseRow {
  bedtime: string; // ISO datetime
  wakeTime: string | null; // ISO datetime, null if still sleeping
  quality: number | null; // 1-5
  isNap: boolean;
  logicalDay: string;
  notes?: string | null;
}

/* ── App Settings ── */
export interface AppSetting {
  key: string;
  value: string;
}

/* ── Vacation Mode ── */
export interface VacationDay {
  id: string;
  logicalDay: string;
}

/* ── Database ── */
export class MaayDB extends Dexie {
  accounts!: EntityTable<Account, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  personEntries!: EntityTable<PersonEntry, 'id'>;
  valuationSnapshots!: EntityTable<ValuationSnapshot, 'id'>;
  netWorthSnapshots!: EntityTable<NetWorthSnapshot, 'id'>;
  dailyTasks!: EntityTable<DailyTask, 'id'>;
  taskCompletions!: EntityTable<TaskCompletion, 'id'>;
  todos!: EntityTable<Todo, 'id'>;
  todoPostponements!: EntityTable<TodoPostponement, 'id'>;
  sleepSessions!: EntityTable<SleepSession, 'id'>;
  appSettings!: EntityTable<AppSetting, 'key'>;
  vacationDays!: EntityTable<VacationDay, 'id'>;

  constructor() {
    super('maay');

    this.version(1).stores({
      accounts: 'id, type, deletedAt',
      transactions: 'id, accountId, toAccountId, categoryId, date, type, deletedAt',
      categories: 'id, type, deletedAt',
      personEntries: 'id, personAccountId, date, deletedAt',
      valuationSnapshots: 'id, accountId, date',
      netWorthSnapshots: 'id, &date',
      dailyTasks: 'id, deletedAt',
      taskCompletions: 'id, taskId, logicalDay, [taskId+logicalDay]',
      todos: 'id, dueDate, completed, deletedAt',
      todoPostponements: 'id, todoId',
      sleepSessions: 'id, logicalDay, deletedAt',
      appSettings: 'key',
      vacationDays: 'id, &logicalDay',
    });
  }
}

export const db = new MaayDB();

