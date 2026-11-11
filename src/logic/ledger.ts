/**
 * Ledger logic — pure functions for computing account balances, totals,
 * people balances, and goal progress. No DB access here.
 *
 * All money values are INTEGER PAISE. Never floats.
 */

import type { Account, AccountType, Transaction, PersonEntry, ValuationSnapshot } from '../db';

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
  /** Accounts flagged inHand */
  cashInHand: number;
  /** bank + wallet accounts */
  online: number;
  /** Accounts flagged liquid */
  liquid: number;
  /** invested accounts */
  invested: number;
  /** All asset-type accounts (cash+bank+wallet+crypto+invested+other_asset) */
  assets: number;
  /** receivable accounts — total owed to me */
  owedToMe: number;
  /** payable accounts — total I owe */
  iOwe: number;
  /** owedToMe - iOwe */
  netPeople: number;
  /** All assets + receivables - all liabilities */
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

  for (const a of accounts) {
    if (a.inHand) cashInHand += a.balance;
    if (ONLINE_TYPES.has(a.type)) online += a.balance;
    if (a.liquid) liquid += a.balance;
    if (a.type === 'invested') invested += a.balance;
    if (ASSET_TYPES.has(a.type)) assets += a.balance;
    if (a.type === 'receivable') owedToMe += a.balance;
    if (a.type === 'payable') iOwe += a.balance;
  }

  const netPeople = owedToMe - iOwe;
  const netWorth = assets + owedToMe - iOwe;

  return { cashInHand, online, liquid, invested, assets, owedToMe, iOwe, netPeople, netWorth };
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

