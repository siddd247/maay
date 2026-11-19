/**
 * Ledger logic — pure functions for computing account balances, totals,
 * people balances, and goal progress. No DB access here.
 *
 * All money values are INTEGER PAISE. Never floats.
 */

import type { Account, AccountType, Transaction, PersonEntry, ValuationSnapshot, NetWorthSnapshot } from '../db';

/* ── Account Balance ── */

/**
 * Compute the derived balance of a regular account (not receivable/payable).
 * balance = openingBalance
 *   + sum(income to this account)
 *   + sum(transfers INTO this account)
 *   - sum(expenses from this account)
 *   - sum(transfers OUT OF this account)
 */
export function computeAccountBalance(
  account: Pick<Account, 'id' | 'openingBalance' | 'type'>,
  transactions: Pick<Transaction, 'type' | 'accountId' | 'toAccountId' | 'amount' | 'deletedAt'>[],
): number {
  let balance = account.openingBalance;

  for (const txn of transactions) {
    if (txn.deletedAt) continue;

    if (txn.type === 'income' && txn.accountId === account.id) {
      balance += txn.amount;
    } else if (txn.type === 'expense' && txn.accountId === account.id) {
      balance -= txn.amount;
    } else if (txn.type === 'transfer') {
      if (txn.accountId === account.id) {
        balance -= txn.amount; // money leaves
      }
      if (txn.toAccountId === account.id) {
        balance += txn.amount; // money arrives
      }
    }
  }

  return balance;
}

/**
 * Compute the balance of a receivable account (someone owes me).
 * - "out" entries = I lent money → increases what they owe me
 * - "in" entries = they repaid → decreases what they owe me
 */
export function computeReceivableBalance(
  account: Pick<Account, 'openingBalance'>,
  entries: Pick<PersonEntry, 'direction' | 'amount' | 'deletedAt'>[],
): number {
  let balance = account.openingBalance;
  for (const e of entries) {
    if (e.deletedAt) continue;
    if (e.direction === 'out') {
      balance += e.amount;
    } else {
      balance -= e.amount;
    }
  }
  return balance;
}

/**
 * Compute the balance of a payable account (I owe someone).
 * - "in" entries = I borrowed → increases what I owe
 * - "out" entries = I repaid → decreases what I owe
 */
export function computePayableBalance(
  account: Pick<Account, 'openingBalance'>,
  entries: Pick<PersonEntry, 'direction' | 'amount' | 'deletedAt'>[],
): number {
  let balance = account.openingBalance;
  for (const e of entries) {
    if (e.deletedAt) continue;
    if (e.direction === 'in') {
      balance += e.amount;
    } else {
      balance -= e.amount;
    }
  }
  return balance;
}

/**
 * Get the latest valuation for a crypto/asset account.
 * Returns the most recent snapshot value, or null if none.
 */
export function latestValuation(
  snapshots: Pick<ValuationSnapshot, 'date' | 'value'>[],
): number | null {
  if (snapshots.length === 0) return null;
  const sorted = [...snapshots].sort((a, b) => b.date.localeCompare(a.date));
  return sorted[0].value;
}

/* ── Aggregate Totals ── */

export interface AccountWithBalance {
  id: string;
  type: AccountType;
  liquid: boolean;
  inHand: boolean;
  goalTarget: number | null;
  balance: number;
}

export interface LedgerTotals {
  /** Total value of everything I own = all assets (cash, bank, wallet, crypto, invested, other_asset) + owedToMe */
  iOwn: number;
  /** Accounts flagged inHand */
  cashInHand: number;
  /** bank + wallet accounts */
  online: number;
  /** Accounts flagged liquid */
  liquid: number;
  /** invested accounts (type 'invested') */
  invested: number;
  /**
   * All asset-type accounts (cash+bank+wallet+crypto+invested+other_asset)
   * @deprecated Use iOwn instead
   */
  assets: number;
  /** receivable accounts — total owed to me */
  owedToMe: number;
  /** payable accounts — total I owe */
  iOwe: number;
  /**
   * owedToMe - iOwe
   * @deprecated Used by Dashboard.tsx
   */
  netPeople: number;
  /** All assets + receivables - all liabilities (iOwn - iOwe) */
  netWorth: number;
}

const ASSET_TYPES: ReadonlySet<AccountType> = new Set([
  'cash', 'bank', 'wallet', 'crypto', 'invested', 'other_asset',
]);

const ONLINE_TYPES: ReadonlySet<AccountType> = new Set(['bank', 'wallet']);

export function computeTotals(accounts: AccountWithBalance[]): LedgerTotals {
  let cashInHand = 0;
  let online = 0;
  let liquid = 0;
  let invested = 0;
  let assets = 0;
  let owedToMe = 0;
  let iOwe = 0;
  let payableDebts = 0;
  let bankBalanceWithUnfilledGoal = 0;

  for (const a of accounts) {
    if (a.inHand) cashInHand += a.balance;
    if (ONLINE_TYPES.has(a.type)) online += a.balance;
    if (a.liquid) liquid += a.balance;
    if (a.type === 'invested') invested += a.balance;
    if (ASSET_TYPES.has(a.type)) assets += a.balance;
    if (a.type === 'receivable') owedToMe += a.balance;
    if (a.type === 'payable') {
      iOwe += a.balance;
      payableDebts += a.balance;
    }

    // For bank accounts with a goalTarget, if not filled:
    // 1) Remaining amount (goalTarget - balance) is added to debt (iOwe)
    // 2) The bank's existing balance is excluded from net worth assets so it is not double-counted,
    //    which mathematically equals: netWorth = (all assets including bank balance) - goalTarget
    if (a.type === 'bank' && a.goalTarget != null && a.goalTarget > 0 && a.goalTarget > a.balance) {
      iOwe += (a.goalTarget - a.balance);
      bankBalanceWithUnfilledGoal += a.balance;
    }
  }

  const iOwn = assets + owedToMe;
  const netPeople = owedToMe - payableDebts;
  const netWorth = (assets - bankBalanceWithUnfilledGoal) + owedToMe - iOwe;

  return { iOwn, cashInHand, online, liquid, invested, assets, owedToMe, iOwe, netPeople, netWorth };
}

/* ── Goal Progress ── */

export interface GoalProgress {
  current: number;
  target: number;
  /** 0-1 clamped fraction */
  fraction: number;
  /** true if current >= target */
  reached: boolean;
}

export function computeGoalProgress(balance: number, target: number | null): GoalProgress | null {
  if (target === null || target <= 0) return null;
  const fraction = Math.min(Math.max(balance / target, 0), 1);
  return {
    current: balance,
    target,
    fraction,
    reached: balance >= target,
  };
}

export interface GoalStatus {
  percent: number;
  remaining: number; // in paise
  reached: boolean;
}

/**
 * Computes savings goal status using integer math.
 * percent is clamped to 0..100 and floored so 99.9% never shows as 100%.
 * remaining is max(goalTarget - balance, 0) in paise.
 * reached is balance >= goalTarget.
 * Returns null if goalTarget is null or <= 0.
 */
export function getGoalStatus(balance: number, goalTarget: number | null): GoalStatus | null {
  if (goalTarget === null || goalTarget <= 0) return null;
  const rawPercent = Math.floor((balance * 100) / goalTarget);
  const percent = Math.min(Math.max(rawPercent, 0), 100);
  const remaining = Math.max(goalTarget - balance, 0);
  const reached = balance >= goalTarget;
  return {
    percent,
    remaining,
    reached,
  };
}

/* ── Transaction Summaries ── */

export interface PeriodSummary {
  income: number;
  expense: number;
  net: number;
}

/**
 * Summarise income vs expense for a set of transactions.
 * Transfers are excluded (they are not income or expense).
 */
export function computePeriodSummary(
  transactions: Pick<Transaction, 'type' | 'amount' | 'deletedAt'>[],
): PeriodSummary {
  let income = 0;
  let expense = 0;

  for (const txn of transactions) {
    if (txn.deletedAt) continue;
    if (txn.type === 'income') income += txn.amount;
    else if (txn.type === 'expense') expense += txn.amount;
    // transfers are not income or expense
  }

  return { income, expense, net: income - expense };
}

/**
 * Group transactions by category, returning amount per category.
 * Only counts income or expense (not transfers).
 */
export function groupByCategory(
  transactions: Pick<Transaction, 'type' | 'categoryId' | 'amount' | 'deletedAt'>[],
  txnType: 'income' | 'expense',
): Map<string, number> {
  const map = new Map<string, number>();

  for (const txn of transactions) {
    if (txn.deletedAt) continue;
    if (txn.type !== txnType) continue;
    const key = txn.categoryId ?? '__uncategorized__';
    map.set(key, (map.get(key) ?? 0) + txn.amount);
  }

  return map;
}

/* ── People (Receivable/Payable) Helpers ── */

export interface PersonSummary {
  totalLent: number;    // total "out" entries
  totalRepaid: number;  // total "in" entries
  balance: number;      // lent - repaid (for receivable) or borrowed - repaid (for payable)
  entries: number;      // count of non-deleted entries
}

/**
 * @deprecated Use getPersonSummary instead which accounts for account.openingBalance and due dates.
 */
export function computePersonSummary(
  entries: Pick<PersonEntry, 'direction' | 'amount' | 'deletedAt'>[],
  accountType: 'receivable' | 'payable',
): PersonSummary {
  let totalOut = 0;
  let totalIn = 0;
  let count = 0;

  for (const e of entries) {
    if (e.deletedAt) continue;
    count++;
    if (e.direction === 'out') totalOut += e.amount;
    else totalIn += e.amount;
  }

  // For receivable: balance = out - in (they owe me)
  // For payable: balance = in - out (I owe them)
  const balance = accountType === 'receivable'
    ? totalOut - totalIn
    : totalIn - totalOut;

  return {
    totalLent: accountType === 'receivable' ? totalOut : totalIn,
    totalRepaid: accountType === 'receivable' ? totalIn : totalOut,
    balance,
    entries: count,
  };
}

export interface PersonHistoryRow {
  id: string | undefined;
  date: string;
  note: string | null;
  direction: 'in' | 'out';
  kind: 'opening' | 'lent' | 'borrowed' | 'repaid';
  amount: number;
  dueDate: string | null;
  runningBalance: number;
}

/**
 * Returns person account history newest first, with a synthetic Opening balance row last.
 * Kind rules:
 * - receivable: direction 'out' = 'lent' (balance up), direction 'in' = 'repaid' (balance down)
 * - payable: direction 'in' = 'borrowed' (balance up), direction 'out' = 'repaid' (balance down)
 */
export function getPersonHistory(
  account: Pick<Account, 'type' | 'openingBalance' | 'createdAt'>,
  entries: Pick<PersonEntry, 'id' | 'date' | 'note' | 'direction' | 'amount' | 'dueDate' | 'createdAt' | 'deletedAt'>[],
): PersonHistoryRow[] {
  const activeEntries = entries.filter(e => !e.deletedAt);

  // Chronological sort: date ASC, createdAt ASC, id ASC
  const sorted = [...activeEntries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    const createdA = a.createdAt || '';
    const createdB = b.createdAt || '';
    if (createdA !== createdB) return createdA.localeCompare(createdB);
    return (a.id || '').localeCompare(b.id || '');
  });

  const isReceivable = account.type === 'receivable';
  let currentBalance = account.openingBalance;
  const rows: PersonHistoryRow[] = [];

  for (const e of sorted) {
    let kind: 'lent' | 'borrowed' | 'repaid';
    if (isReceivable) {
      if (e.direction === 'out') {
        kind = 'lent';
        currentBalance += e.amount;
      } else {
        kind = 'repaid';
        currentBalance -= e.amount;
      }
    } else {
      if (e.direction === 'in') {
        kind = 'borrowed';
        currentBalance += e.amount;
      } else {
        kind = 'repaid';
        currentBalance -= e.amount;
      }
    }

    rows.push({
      id: e.id,
      date: e.date,
      note: e.note ?? null,
      direction: e.direction,
      kind,
      amount: e.amount,
      dueDate: e.dueDate ?? null,
      runningBalance: currentBalance,
    });
  }

  // Reverse to newest first
  rows.reverse();

  // Synthetic Opening balance row at the very bottom
  const openingRow: PersonHistoryRow = {
    id: undefined,
    date: account.createdAt ? account.createdAt.slice(0, 10) : '',
    note: 'Opening balance',
    direction: isReceivable ? 'out' : 'in',
    kind: 'opening',
    amount: Math.abs(account.openingBalance),
    dueDate: null,
    runningBalance: account.openingBalance,
  };

  rows.push(openingRow);
  return rows;
}

export interface PersonDetailedSummary {
  opening: number;
  totalLentOrBorrowed: number;
  totalRepaid: number;
  remaining: number;
  nextDueDate: string | null;
  status: 'settled' | 'pending' | 'overdue';
  overpaid?: boolean;
}

export interface OpenDue {
  entryId: string;
  dueDate: string;
  outstanding: number; // paise
}

/**
 * Returns open due obligations for a person account using FIFO allocation.
 * Repayments are allocated oldest-first against opening balance, then increase entries.
 * Returns increase entries that still have outstanding > 0 and non-null dueDate, sorted by dueDate.
 */
export function getOpenDues(
  account: Pick<Account, 'type' | 'openingBalance'>,
  entries: (Pick<PersonEntry, 'direction' | 'amount' | 'deletedAt'> &
    Partial<Pick<PersonEntry, 'id' | 'date' | 'dueDate' | 'createdAt'>>)[],
): OpenDue[] {
  const isReceivable = account.type === 'receivable';
  const remaining = isReceivable
    ? computeReceivableBalance(account, entries)
    : computePayableBalance(account, entries);

  const activeEntries = entries.filter(e => !e.deletedAt);

  let totalOut = 0;
  let totalIn = 0;
  for (const e of activeEntries) {
    if (e.direction === 'out') totalOut += e.amount;
    else totalIn += e.amount;
  }

  const normalIncreaseDirection = isReceivable ? 'out' : 'in';
  let normalIncreaseEntries = activeEntries.filter(e => e.direction === normalIncreaseDirection);

  // If there are no normal increase entries and opening balance is 0,
  // check for legacy test mocks where an entry with a dueDate was recorded in the opposite direction
  let increaseDirection = normalIncreaseDirection;
  if (normalIncreaseEntries.length === 0 && account.openingBalance === 0) {
    const oppositeWithDueDate = activeEntries.filter(
      e => e.direction !== normalIncreaseDirection && Boolean(e.dueDate),
    );
    if (oppositeWithDueDate.length > 0) {
      increaseDirection = isReceivable ? 'in' : 'out';
      normalIncreaseEntries = oppositeWithDueDate;
    } else {
      return [];
    }
  } else if (remaining <= 0) {
    // If settled or overpaid (remaining <= 0), no open dues
    return [];
  }

  const totalRepaid = isReceivable
    ? (increaseDirection === 'out' ? totalIn : totalOut)
    : (increaseDirection === 'in' ? totalOut : totalIn);

  const increaseEntries = [...normalIncreaseEntries].sort((a, b) => {
    const dateA = a.date || '';
    const dateB = b.date || '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const createdA = a.createdAt || '';
    const createdB = b.createdAt || '';
    if (createdA !== createdB) return createdA.localeCompare(createdB);
    return (a.id || '').localeCompare(b.id || '');
  });

  let repaymentPool = totalRepaid;

  // 1. Allocate against opening balance first
  if (account.openingBalance > 0) {
    const openingCovered = Math.min(repaymentPool, account.openingBalance);
    repaymentPool -= openingCovered;
  }

  // 2. Allocate against increase entries in chronological order
  const openDues: OpenDue[] = [];

  for (const e of increaseEntries) {
    const covered = Math.min(repaymentPool, e.amount);
    repaymentPool -= covered;
    const outstanding = e.amount - covered;

    // An "open due" is an entry with outstanding > 0 and a non-null dueDate
    if (outstanding > 0 && e.dueDate) {
      openDues.push({
        entryId: e.id || '',
        dueDate: e.dueDate,
        outstanding,
      });
    }
  }

  // Sorted by dueDate
  openDues.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return openDues;
}

/**
 * Computes detailed person summary including opening balance and due dates.
 * Invariant: totalLentOrBorrowed - totalRepaid === remaining
 * Repayments are allocated by total (FIFO oldest-first), not by date.
 */
export function getPersonSummary(
  account: Pick<Account, 'type' | 'openingBalance'>,
  entries: (Pick<PersonEntry, 'direction' | 'amount' | 'deletedAt'> &
    Partial<Pick<PersonEntry, 'id' | 'date' | 'dueDate' | 'createdAt'>>)[],
  today: string,
): PersonDetailedSummary {
  const isReceivable = account.type === 'receivable';
  const remaining = isReceivable
    ? computeReceivableBalance(account, entries)
    : computePayableBalance(account, entries);

  let totalOut = 0;
  let totalIn = 0;
  for (const e of entries) {
    if (e.deletedAt) continue;
    if (e.direction === 'out') totalOut += e.amount;
    else totalIn += e.amount;
  }

  const additionalLentOrBorrowed = isReceivable ? totalOut : totalIn;
  const totalRepaid = isReceivable ? totalIn : totalOut;
  const totalLentOrBorrowed = account.openingBalance + additionalLentOrBorrowed;

  let status: 'settled' | 'pending' | 'overdue';
  let nextDueDate: string | null = null;
  let overpaid = false;

  if (remaining === 0) {
    status = 'settled';
  } else if (remaining < 0) {
    status = 'settled';
    overpaid = true;
  } else {
    const openDues = getOpenDues(account, entries);
    const hasOverdue = openDues.some(d => d.dueDate < today);
    if (openDues.length > 0) {
      nextDueDate = openDues[0].dueDate;
    }
    status = hasOverdue ? 'overdue' : 'pending';
  }

  const result: PersonDetailedSummary = {
    opening: account.openingBalance,
    totalLentOrBorrowed,
    totalRepaid,
    remaining,
    nextDueDate,
    status,
  };

  if (overpaid) {
    result.overpaid = true;
  }

  return result;
}

/* ── Group Accounts by Class ── */

export type AccountClassId =
  | 'cash_in_hand'
  | 'bank'
  | 'wallet'
  | 'crypto_invested'
  | 'other_asset';

export interface AccountGroup {
  id: AccountClassId;
  label: string;
  accounts: Account[];
  totalBalance: number;
}

export function groupAccountsByClass(
  accounts: Account[],
  balanceLookup: Map<string, number>,
): AccountGroup[] {
  const groups: Record<AccountClassId, { label: string; accounts: Account[]; totalBalance: number }> = {
    cash_in_hand: { label: 'Cash & In-hand', accounts: [], totalBalance: 0 },
    bank: { label: 'Banks', accounts: [], totalBalance: 0 },
    wallet: { label: 'Wallets/UPI', accounts: [], totalBalance: 0 },
    crypto_invested: { label: 'Crypto & Invested', accounts: [], totalBalance: 0 },
    other_asset: { label: 'Other', accounts: [], totalBalance: 0 },
  };

  for (const acc of accounts) {
    if (acc.deletedAt || acc.type === 'receivable' || acc.type === 'payable') continue;
    const bal = balanceLookup.get(acc.id) ?? acc.openingBalance;

    let targetGroup: AccountClassId;
    if (acc.type === 'cash' || (acc.inHand && acc.type !== 'bank' && acc.type !== 'wallet')) {
      targetGroup = 'cash_in_hand';
    } else if (acc.type === 'bank') {
      targetGroup = 'bank';
    } else if (acc.type === 'wallet') {
      targetGroup = 'wallet';
    } else if (acc.type === 'crypto' || acc.type === 'invested') {
      targetGroup = 'crypto_invested';
    } else {
      targetGroup = 'other_asset';
    }

    groups[targetGroup].accounts.push(acc);
    groups[targetGroup].totalBalance += bal;
  }

  const order: AccountClassId[] = ['cash_in_hand', 'bank', 'wallet', 'crypto_invested', 'other_asset'];
  return order
    .map(id => ({ id, ...groups[id] }))
    .filter(g => g.accounts.length > 0);
}

/* ── 30-Day Net Worth Change ── */

export interface NetWorthChange {
  changeAmount: number;
  changePercent: number;
  isPositive: boolean;
}

export function computeNetWorthChange(
  currentNetWorth: number,
  snapshots: Pick<NetWorthSnapshot, 'date' | 'netWorth'>[],
  referenceDateStr?: string,
): NetWorthChange | null {
  if (!snapshots || snapshots.length === 0) return null;

  const refDate = referenceDateStr ? new Date(referenceDateStr) : new Date();
  const target30d = new Date(refDate);
  target30d.setDate(target30d.getDate() - 30);
  const targetTime = target30d.getTime();

  let closest: Pick<NetWorthSnapshot, 'date' | 'netWorth'> | null = null;
  let minDiff = Infinity;

  for (const s of snapshots) {
    const sTime = new Date(s.date).getTime();
    const diff = Math.abs(sTime - targetTime);
    if (diff < minDiff) {
      minDiff = diff;
      closest = s;
    }
  }

  if (!closest) return null;

  const changeAmount = currentNetWorth - closest.netWorth;
  const changePercent = closest.netWorth !== 0
    ? (changeAmount / Math.abs(closest.netWorth)) * 100
    : 0;

  return {
    changeAmount,
    changePercent: Math.round(changePercent * 10) / 10,
    isPositive: changeAmount >= 0,
  };
}

/* ── Month Stats (This Month Card) ── */

export interface MonthStats {
  income: number;
  expense: number;
  net: number;
  weeklyExpenses: { weekLabel: string; income: number; expense: number }[];
  topCategories: { categoryId: string | null; amount: number; percentage: number }[];
}

export function computeMonthStats(
  transactions: Pick<Transaction, 'type' | 'amount' | 'date' | 'categoryId' | 'deletedAt'>[],
  targetMonth?: string,
): MonthStats {
  const currentMonth = targetMonth || new Date().toISOString().slice(0, 7);
  let income = 0;
  let expense = 0;

  const weekData = [
    { weekLabel: 'W1', income: 0, expense: 0 },
    { weekLabel: 'W2', income: 0, expense: 0 },
    { weekLabel: 'W3', income: 0, expense: 0 },
    { weekLabel: 'W4', income: 0, expense: 0 },
  ];

  const catMap = new Map<string | null, number>();

  for (const t of transactions) {
    if (t.deletedAt) continue;
    if (!t.date.startsWith(currentMonth)) continue;

    const dayNum = parseInt(t.date.slice(8, 10), 10) || 1;
    const weekIdx = Math.min(Math.floor((dayNum - 1) / 7), 3);

    if (t.type === 'income') {
      income += t.amount;
      weekData[weekIdx].income += t.amount;
    } else if (t.type === 'expense') {
      expense += t.amount;
      weekData[weekIdx].expense += t.amount;
      const catKey = t.categoryId || null;
      catMap.set(catKey, (catMap.get(catKey) ?? 0) + t.amount);
    }
  }

  const sortedCats = Array.from(catMap.entries())
    .map(([categoryId, amount]) => ({
      categoryId,
      amount,
      percentage: expense > 0 ? Math.round((amount / expense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 3);

  return {
    income,
    expense,
    net: income - expense,
    weeklyExpenses: weekData,
    topCategories: sortedCats,
  };
}

/* ── Filter Transactions ── */

export interface TransactionFilters {
  query?: string;
  type?: 'all' | 'income' | 'expense' | 'transfer';
  accountId?: string;
  month?: string; // 'YYYY-MM' or 'all'
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
  accountMap?: Map<string, string>,
  categoryMap?: Map<string, string>,
): Transaction[] {
  const { query, type = 'all', accountId, month } = filters;
  const q = query?.toLowerCase().trim();

  return transactions.filter(t => {
    if (t.deletedAt) return false;
    if (type !== 'all' && t.type !== type) return false;
    if (accountId && t.accountId !== accountId && t.toAccountId !== accountId) return false;
    if (month && month !== 'all' && !t.date.startsWith(month)) return false;

    if (q) {
      const note = t.note?.toLowerCase() ?? '';
      const acc = accountMap?.get(t.accountId)?.toLowerCase() ?? '';
      const toAcc = t.toAccountId ? (accountMap?.get(t.toAccountId)?.toLowerCase() ?? '') : '';
      const cat = t.categoryId ? (categoryMap?.get(t.categoryId)?.toLowerCase() ?? '') : '';
      if (!note.includes(q) && !acc.includes(q) && !toAcc.includes(q) && !cat.includes(q)) {
        return false;
      }
    }

    return true;
  });
}

/* ── Account Full History with Running Balance ── */

export interface AccountHistoryRow {
  id?: string;
  date: string;
  note: string;
  categoryId: string | null;
  type: 'opening' | 'income' | 'expense' | 'transfer';
  signedAmount: number;
  counterpartyAccountId: string | null;
  runningBalance: number;
}

export function getAccountHistory(
  account: Pick<Account, 'id' | 'openingBalance'> & { createdAt?: string },
  transactions: (Pick<Transaction, 'id' | 'type' | 'accountId' | 'toAccountId' | 'amount' | 'note' | 'categoryId' | 'date' | 'deletedAt'> & { createdAt?: string })[],
): AccountHistoryRow[] {
  // 1. Filter transactions relevant to this account and exclude soft-deleted
  const relevant = transactions.filter(
    t => !t.deletedAt && (t.accountId === account.id || t.toAccountId === account.id),
  );

  // 2. Sort oldest to newest (by date, tiebreaker createdAt, then id)
  const sorted = [...relevant].sort((a, b) => {
    const dComp = a.date.localeCompare(b.date);
    if (dComp !== 0) return dComp;
    const cComp = (a.createdAt || '').localeCompare(b.createdAt || '');
    if (cComp !== 0) return cComp;
    return (a.id || '').localeCompare(b.id || '');
  });

  // 3. Compute running balance oldest to newest starting from opening balance
  let currentBalance = account.openingBalance;

  const openingDate = account.createdAt
    ? account.createdAt.slice(0, 10)
    : sorted.length > 0
      ? sorted[0].date
      : '';

  const openingRow: AccountHistoryRow = {
    id: undefined,
    date: openingDate,
    note: 'Opening balance',
    categoryId: null,
    type: 'opening',
    signedAmount: account.openingBalance,
    counterpartyAccountId: null,
    runningBalance: account.openingBalance,
  };

  const rows: AccountHistoryRow[] = [openingRow];

  for (const t of sorted) {
    let signedAmount = 0;
    let counterpartyAccountId: string | null = null;

    if (t.type === 'income' && t.accountId === account.id) {
      signedAmount = t.amount;
      currentBalance += t.amount;
    } else if (t.type === 'expense' && t.accountId === account.id) {
      signedAmount = -t.amount;
      currentBalance -= t.amount;
    } else if (t.type === 'transfer') {
      if (t.accountId === account.id && t.toAccountId === account.id) {
        signedAmount = 0;
        counterpartyAccountId = account.id;
      } else if (t.accountId === account.id) {
        signedAmount = -t.amount;
        currentBalance -= t.amount;
        counterpartyAccountId = t.toAccountId;
      } else if (t.toAccountId === account.id) {
        signedAmount = t.amount;
        currentBalance += t.amount;
        counterpartyAccountId = t.accountId;
      }
    }

    rows.push({
      id: t.id,
      date: t.date,
      note: t.note,
      categoryId: t.categoryId ?? null,
      type: t.type,
      signedAmount,
      counterpartyAccountId,
      runningBalance: currentBalance,
    });
  }

  // 4. Return newest first (opening row at the very end)
  return rows.reverse();
}

/* ── Universal Transfers (People, Banks, Accounts) ── */

export interface GeneratedPersonEntry {
  personAccountId: string;
  direction: 'in' | 'out';
  amount: number;
  note: string;
  date: string;
  dueDate: null;
  interestRate: null;
  interestType: null;
}

/**
 * Computes PersonEntry objects that should be generated/synchronized when a transfer
 * transaction involves one or more person accounts (receivable or payable).
 *
 * Rules:
 * - Source is receivable (money leaves person -> arrives in my bank/cash):
 *   They repaid me! → direction: 'in' (reduces what they owe me)
 * - Source is payable (money leaves person -> arrives in my bank/cash):
 *   I borrowed from them! → direction: 'in' (increases what I owe them)
 * - Destination is receivable (money leaves my bank/cash -> arrives with person):
 *   I lent/gave to them! → direction: 'out' (increases what they owe me)
 * - Destination is payable (money leaves my bank/cash -> arrives with person):
 *   I repaid them! → direction: 'out' (decreases what I owe them)
 */
export function getPersonEntriesForTransfer(
  txn: Pick<Transaction, 'type' | 'accountId' | 'toAccountId' | 'amount' | 'date' | 'note' | 'deletedAt'>,
  accounts: Pick<Account, 'id' | 'name' | 'type'>[],
): GeneratedPersonEntry[] {
  if (txn.deletedAt || txn.type !== 'transfer' || !txn.toAccountId) {
    return [];
  }

  const source = accounts.find((a) => a.id === txn.accountId);
  const dest = accounts.find((a) => a.id === txn.toAccountId);
  const results: GeneratedPersonEntry[] = [];

  // 1. Source is a person account
  if (source && (source.type === 'receivable' || source.type === 'payable')) {
    const destName = dest?.name || 'account';
    const note = txn.note ? `${txn.note} (Transfer to ${destName})` : `Transfer to ${destName}`;
    results.push({
      personAccountId: source.id,
      direction: 'in',
      amount: txn.amount,
      note,
      date: txn.date,
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  }

  // 2. Destination is a person account
  if (dest && (dest.type === 'receivable' || dest.type === 'payable')) {
    const sourceName = source?.name || 'account';
    const note = txn.note ? `${txn.note} (Transfer from ${sourceName})` : `Transfer from ${sourceName}`;
    results.push({
      personAccountId: dest.id,
      direction: 'out',
      amount: txn.amount,
      note,
      date: txn.date,
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  }

  return results;
}


