import { describe, it, expect } from 'vitest';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  latestValuation,
  computeTotals,
  computeGoalProgress,
  computePeriodSummary,
  groupByCategory,
  computePersonSummary,
} from './ledger';

/* ── Helpers for building test data ── */

const txn = (
  overrides: Partial<{ type: 'income' | 'expense' | 'transfer'; accountId: string; toAccountId: string | null; amount: number; deletedAt: string | null }>,
) => ({
  type: 'income' as const,
  accountId: 'a1',
  toAccountId: null,
  amount: 0,
  deletedAt: null,
  ...overrides,
});

const entry = (
  overrides: Partial<{ direction: 'in' | 'out'; amount: number; deletedAt: string | null }>,
) => ({
  direction: 'out' as const,
  amount: 0,
  deletedAt: null,
  ...overrides,
});

/* ═══════════════════════════════════════════════════ */

describe('computeAccountBalance', () => {
  const acc = { id: 'a1', openingBalance: 100_00, type: 'bank' as const };

  it('returns opening balance with no transactions', () => {
    expect(computeAccountBalance(acc, [])).toBe(100_00);
  });

  it('adds income', () => {
    const txns = [txn({ type: 'income', accountId: 'a1', amount: 50_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(150_00);
  });

  it('subtracts expense', () => {
    const txns = [txn({ type: 'expense', accountId: 'a1', amount: 30_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(70_00);
  });

  it('handles transfer out', () => {
    const txns = [txn({ type: 'transfer', accountId: 'a1', toAccountId: 'a2', amount: 25_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(75_00);
  });

  it('handles transfer in', () => {
    const txns = [txn({ type: 'transfer', accountId: 'a2', toAccountId: 'a1', amount: 40_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(140_00);
  });

  it('ignores deleted transactions', () => {
    const txns = [
      txn({ type: 'income', accountId: 'a1', amount: 500_00, deletedAt: '2024-01-01' }),
    ];
    expect(computeAccountBalance(acc, txns)).toBe(100_00);
  });

  it('ignores transactions for other accounts', () => {
    const txns = [txn({ type: 'income', accountId: 'a2', amount: 999_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(100_00);
  });

  it('handles multiple mixed transactions', () => {
    const txns = [
      txn({ type: 'income', accountId: 'a1', amount: 200_00 }),
      txn({ type: 'expense', accountId: 'a1', amount: 50_00 }),
      txn({ type: 'transfer', accountId: 'a1', toAccountId: 'a2', amount: 30_00 }),
      txn({ type: 'transfer', accountId: 'a3', toAccountId: 'a1', amount: 10_00 }),
    ];
    // 100 + 200 - 50 - 30 + 10 = 230
    expect(computeAccountBalance(acc, txns)).toBe(230_00);
  });

  it('can go negative', () => {
    const txns = [txn({ type: 'expense', accountId: 'a1', amount: 200_00 })];
    expect(computeAccountBalance(acc, txns)).toBe(-100_00);
  });
});

describe('computeReceivableBalance', () => {
  const acc = { openingBalance: 0 };

  it('returns opening balance with no entries', () => {
    expect(computeReceivableBalance(acc, [])).toBe(0);
  });

  it('increases on out (I lent money)', () => {
    const entries = [entry({ direction: 'out', amount: 500_00 })];
    expect(computeReceivableBalance(acc, entries)).toBe(500_00);
  });

  it('decreases on in (they repaid)', () => {
    const entries = [
      entry({ direction: 'out', amount: 500_00 }),
      entry({ direction: 'in', amount: 200_00 }),
    ];
    expect(computeReceivableBalance(acc, entries)).toBe(300_00);
  });

  it('ignores deleted entries', () => {
    const entries = [
      entry({ direction: 'out', amount: 500_00, deletedAt: '2024-01-01' }),
    ];
    expect(computeReceivableBalance(acc, entries)).toBe(0);
  });

  it('includes opening balance', () => {
    const a = { openingBalance: 1000_00 };
    const entries = [entry({ direction: 'in', amount: 300_00 })];
    expect(computeReceivableBalance(a, entries)).toBe(700_00);
  });
});

describe('computePayableBalance', () => {
  const acc = { openingBalance: 0 };

  it('returns opening balance with no entries', () => {
    expect(computePayableBalance(acc, [])).toBe(0);
  });

  it('increases on in (I borrowed)', () => {
    const entries = [entry({ direction: 'in', amount: 300_00 })];
    expect(computePayableBalance(acc, entries)).toBe(300_00);
  });

  it('decreases on out (I repaid)', () => {
    const entries = [
      entry({ direction: 'in', amount: 300_00 }),
      entry({ direction: 'out', amount: 100_00 }),
    ];
    expect(computePayableBalance(acc, entries)).toBe(200_00);
  });

  it('ignores deleted entries', () => {
    const entries = [
      entry({ direction: 'in', amount: 300_00, deletedAt: '2024-01-01' }),
    ];
    expect(computePayableBalance(acc, entries)).toBe(0);
  });
});

describe('latestValuation', () => {
  it('returns null for empty snapshots', () => {
    expect(latestValuation([])).toBeNull();
  });

  it('returns the most recent value', () => {
    const snaps = [
      { date: '2024-01-01', value: 100_00 },
      { date: '2024-03-01', value: 300_00 },
      { date: '2024-02-01', value: 200_00 },
    ];
    expect(latestValuation(snaps)).toBe(300_00);
  });

  it('handles single snapshot', () => {
    expect(latestValuation([{ date: '2024-01-01', value: 42_00 }])).toBe(42_00);
  });
});

describe('computeTotals', () => {
  it('computes all totals correctly', () => {
    const accounts = [
      { id: '1', type: 'cash' as const, liquid: true, inHand: true, goalTarget: null, balance: 5000_00 },
      { id: '2', type: 'bank' as const, liquid: true, inHand: false, goalTarget: null, balance: 50000_00 },
      { id: '3', type: 'wallet' as const, liquid: true, inHand: false, goalTarget: null, balance: 10000_00 },
      { id: '4', type: 'crypto' as const, liquid: false, inHand: false, goalTarget: null, balance: 20000_00 },
      { id: '5', type: 'invested' as const, liquid: false, inHand: false, goalTarget: null, balance: 100000_00 },
      { id: '6', type: 'receivable' as const, liquid: false, inHand: false, goalTarget: null, balance: 15000_00 },
      { id: '7', type: 'payable' as const, liquid: false, inHand: false, goalTarget: null, balance: 8000_00 },
    ];

    const totals = computeTotals(accounts);

    expect(totals.cashInHand).toBe(5000_00);
    expect(totals.online).toBe(60000_00); // bank + wallet
    expect(totals.liquid).toBe(65000_00); // cash + bank + wallet
    expect(totals.invested).toBe(100000_00);
    expect(totals.assets).toBe(185000_00); // cash+bank+wallet+crypto+invested (no receivable/payable)
    expect(totals.owedToMe).toBe(15000_00);
    expect(totals.iOwe).toBe(8000_00);
    expect(totals.netPeople).toBe(7000_00);
    expect(totals.netWorth).toBe(192000_00); // assets + owedToMe - iOwe
  });

  it('handles empty accounts', () => {
    const totals = computeTotals([]);
    expect(totals.netWorth).toBe(0);
    expect(totals.cashInHand).toBe(0);
  });

  it('handles receivable flagged as liquid', () => {
    const accounts = [
      { id: '1', type: 'receivable' as const, liquid: true, inHand: false, goalTarget: null, balance: 10000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.liquid).toBe(10000_00);
    expect(totals.owedToMe).toBe(10000_00);
    expect(totals.netWorth).toBe(10000_00);
  });
});

describe('computeGoalProgress', () => {
  it('returns null when no target', () => {
    expect(computeGoalProgress(500_00, null)).toBeNull();
  });

  it('returns null for zero target', () => {
    expect(computeGoalProgress(500_00, 0)).toBeNull();
  });

  it('computes fraction correctly', () => {
    const result = computeGoalProgress(250_00, 1000_00)!;
    expect(result.fraction).toBe(0.25);
    expect(result.reached).toBe(false);
  });

  it('clamps at 1 when exceeded', () => {
    const result = computeGoalProgress(1500_00, 1000_00)!;
    expect(result.fraction).toBe(1);
    expect(result.reached).toBe(true);
  });

  it('clamps at 0 for negative balance', () => {
    const result = computeGoalProgress(-100_00, 1000_00)!;
    expect(result.fraction).toBe(0);
    expect(result.reached).toBe(false);
  });

  it('marks reached at exact target', () => {
    const result = computeGoalProgress(1000_00, 1000_00)!;
    expect(result.reached).toBe(true);
    expect(result.fraction).toBe(1);
  });
});

describe('computePeriodSummary', () => {
  it('returns zeros for empty transactions', () => {
    const r = computePeriodSummary([]);
    expect(r.income).toBe(0);
    expect(r.expense).toBe(0);
    expect(r.net).toBe(0);
  });

  it('sums income and expense separately', () => {
    const txns = [
      txn({ type: 'income', amount: 500_00 }),
      txn({ type: 'income', amount: 300_00 }),
      txn({ type: 'expense', amount: 200_00 }),
    ];
    const r = computePeriodSummary(txns);
    expect(r.income).toBe(800_00);
    expect(r.expense).toBe(200_00);
    expect(r.net).toBe(600_00);
  });

  it('ignores transfers', () => {
    const txns = [
      txn({ type: 'transfer', amount: 999_00 }),
      txn({ type: 'income', amount: 100_00 }),
    ];
    const r = computePeriodSummary(txns);
    expect(r.income).toBe(100_00);
    expect(r.expense).toBe(0);
  });

  it('ignores deleted', () => {
    const txns = [
      txn({ type: 'income', amount: 100_00, deletedAt: '2024-01-01' }),
    ];
    const r = computePeriodSummary(txns);
    expect(r.income).toBe(0);
  });
});

describe('groupByCategory', () => {
  it('groups expense amounts by categoryId', () => {
    const txns = [
      txn({ type: 'expense', amount: 100_00, categoryId: 'food' } as never),
      txn({ type: 'expense', amount: 200_00, categoryId: 'food' } as never),
      txn({ type: 'expense', amount: 50_00, categoryId: 'transport' } as never),
    ];
    // Need to add categoryId to our test helper
    const t = txns.map((t) => ({ ...t, categoryId: (t as Record<string, unknown>).categoryId as string }));
    const map = groupByCategory(t, 'expense');
    expect(map.get('food')).toBe(300_00);
    expect(map.get('transport')).toBe(50_00);
  });

  it('puts null category under __uncategorized__', () => {
    const txns = [
      { type: 'expense' as const, categoryId: null, amount: 100_00, deletedAt: null },
    ];
    const map = groupByCategory(txns, 'expense');
    expect(map.get('__uncategorized__')).toBe(100_00);
  });

  it('only counts the requested type', () => {
    const txns = [
      { type: 'income' as const, categoryId: 'salary', amount: 500_00, deletedAt: null },
      { type: 'expense' as const, categoryId: 'food', amount: 100_00, deletedAt: null },
    ];
    const map = groupByCategory(txns, 'income');
    expect(map.get('salary')).toBe(500_00);
    expect(map.has('food')).toBe(false);
  });
});

describe('computePersonSummary', () => {
  it('computes receivable summary', () => {
    const entries = [
      entry({ direction: 'out', amount: 500_00 }),  // I lent
      entry({ direction: 'out', amount: 300_00 }),  // I lent more
      entry({ direction: 'in', amount: 200_00 }),   // they repaid
    ];
    const r = computePersonSummary(entries, 'receivable');
    expect(r.totalLent).toBe(800_00);
    expect(r.totalRepaid).toBe(200_00);
    expect(r.balance).toBe(600_00);
    expect(r.entries).toBe(3);
  });

  it('computes payable summary', () => {
    const entries = [
      entry({ direction: 'in', amount: 400_00 }),   // I borrowed
      entry({ direction: 'out', amount: 150_00 }),  // I repaid
    ];
    const r = computePersonSummary(entries, 'payable');
    expect(r.totalLent).toBe(400_00);  // for payable, "lent" = borrowed
    expect(r.totalRepaid).toBe(150_00);
    expect(r.balance).toBe(250_00);
    expect(r.entries).toBe(2);
  });

  it('ignores deleted entries', () => {
    const entries = [
      entry({ direction: 'out', amount: 500_00, deletedAt: '2024-01-01' }),
    ];
    const r = computePersonSummary(entries, 'receivable');
    expect(r.balance).toBe(0);
    expect(r.entries).toBe(0);
  });

  it('handles empty entries', () => {
    const r = computePersonSummary([], 'receivable');
    expect(r.balance).toBe(0);
    expect(r.entries).toBe(0);
  });
});

