import { describe, it, expect } from 'vitest';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  latestValuation,
  computeTotals,
  computeGoalProgress,
  getGoalStatus,
  computePeriodSummary,
  groupByCategory,
  computePersonSummary,
  getPersonHistory,
  getPersonSummary,
  getOpenDues,
  groupAccountsByClass,
  computeNetWorthChange,
  computeMonthStats,
  filterTransactions,
  getAccountHistory,
  getPersonEntriesForTransfer,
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

    expect(totals.iOwn).toBe(200000_00); // assets (185000_00) + owedToMe (15000_00)
    expect(totals.cashInHand).toBe(5000_00);
    expect(totals.online).toBe(60000_00); // bank + wallet
    expect(totals.liquid).toBe(65000_00); // cash + bank + wallet
    expect(totals.invested).toBe(100000_00);
    expect(totals.assets).toBe(185000_00); // cash+bank+wallet+crypto+invested (no receivable/payable)
    expect(totals.owedToMe).toBe(15000_00);
    expect(totals.iOwe).toBe(8000_00);
    expect(totals.netPeople).toBe(7000_00);
    expect(totals.netWorth).toBe(192000_00); // iOwn - iOwe (or assets + owedToMe - iOwe)
    expect(totals.netWorth).toBe(totals.iOwn - totals.iOwe);
  });

  it('netWorth equals iOwn - iOwe', () => {
    const accounts = [
      { id: '1', type: 'bank' as const, liquid: true, inHand: false, goalTarget: null, balance: 50000_00 },
      { id: '2', type: 'receivable' as const, liquid: false, inHand: false, goalTarget: null, balance: 10000_00 },
      { id: '3', type: 'payable' as const, liquid: false, inHand: false, goalTarget: null, balance: 15000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.iOwn).toBe(60000_00); // bank + receivable
    expect(totals.iOwe).toBe(15000_00);
    expect(totals.netWorth).toBe(45000_00);
    expect(totals.netWorth).toBe(totals.iOwn - totals.iOwe);
  });

  it('liquid respects the per-account flag', () => {
    const accounts = [
      { id: '1', type: 'bank' as const, liquid: true, inHand: false, goalTarget: null, balance: 30000_00 },
      { id: '2', type: 'cash' as const, liquid: false, inHand: true, goalTarget: null, balance: 10000_00 },
      { id: '3', type: 'other_asset' as const, liquid: true, inHand: false, goalTarget: null, balance: 5000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.liquid).toBe(35000_00); // only id: '1' and id: '3'
  });

  it('a non-liquid bank is excluded from liquid but included in iOwn', () => {
    const accounts = [
      { id: 'fixed-deposit', type: 'bank' as const, liquid: false, inHand: false, goalTarget: null, balance: 100000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.liquid).toBe(0);
    expect(totals.online).toBe(100000_00);
    expect(totals.iOwn).toBe(100000_00);
    expect(totals.netWorth).toBe(100000_00);
  });

  it('payable reduces netWorth', () => {
    const baseAccounts = [
      { id: '1', type: 'bank' as const, liquid: true, inHand: false, goalTarget: null, balance: 50000_00 },
    ];
    const baseTotals = computeTotals(baseAccounts);
    expect(baseTotals.netWorth).toBe(50000_00);
    expect(baseTotals.iOwn).toBe(50000_00);
    expect(baseTotals.iOwe).toBe(0);

    const withDebt = [
      ...baseAccounts,
      { id: 'loan', type: 'payable' as const, liquid: false, inHand: false, goalTarget: null, balance: 20000_00 },
    ];
    const debtTotals = computeTotals(withDebt);
    expect(debtTotals.iOwn).toBe(50000_00); // unchanged
    expect(debtTotals.iOwe).toBe(20000_00);
    expect(debtTotals.netWorth).toBe(30000_00); // reduced by 20000_00
  });

  it('keeps invested as type invested only while crypto is in iOwn', () => {
    const accounts = [
      { id: 'crypto-1', type: 'crypto' as const, liquid: false, inHand: false, goalTarget: null, balance: 40000_00 },
      { id: 'mutual-fund', type: 'invested' as const, liquid: false, inHand: false, goalTarget: null, balance: 60000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.invested).toBe(60000_00); // invested type only
    expect(totals.iOwn).toBe(100000_00);   // both crypto + invested are assets in iOwn
    expect(totals.assets).toBe(100000_00);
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

  it('treats unfilled bank goal as debt in iOwe and deducts it from netWorth', () => {
    // Bank account with goalTarget = 1,00,000 (100000_00), current balance = 20,000 (20000_00)
    // Left amount = 80,000 (80000_00). Existing balance (20,000) is in iOwn.
    // Net worth deduction = total goal (-1,00,000) + existing balance (20,000) = -80,000 (the remaining debt)
    const accounts = [
      { id: 'bank-loan', type: 'bank' as const, liquid: true, inHand: false, goalTarget: 100000_00, balance: 20000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.iOwn).toBe(20000_00);
    expect(totals.iOwe).toBe(80000_00);
    expect(totals.netWorth).toBe(-80000_00);
  });

  it('does not add debt when bank goal is fully reached', () => {
    const accounts = [
      { id: 'bank-loan', type: 'bank' as const, liquid: true, inHand: false, goalTarget: 100000_00, balance: 100000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.iOwn).toBe(100000_00);
    expect(totals.iOwe).toBe(0);
    expect(totals.netWorth).toBe(100000_00);
  });

  it('combines bank goal debt with payable debts in iOwe', () => {
    const accounts = [
      { id: 'bank-loan', type: 'bank' as const, liquid: true, inHand: false, goalTarget: 50000_00, balance: 10000_00 },
      { id: 'person-debt', type: 'payable' as const, liquid: false, inHand: false, goalTarget: null, balance: 15000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.iOwe).toBe(55000_00);
    expect(totals.netPeople).toBe(-15000_00);
    expect(totals.netWorth).toBe(-55000_00);
  });

  it('does not treat unfilled goals on non-bank accounts as debt', () => {
    const accounts = [
      { id: 'cash-goal', type: 'cash' as const, liquid: true, inHand: true, goalTarget: 10000_00, balance: 2000_00 },
    ];
    const totals = computeTotals(accounts);
    expect(totals.iOwe).toBe(0);
    expect(totals.netWorth).toBe(2000_00);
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

describe('getGoalStatus', () => {
  it('returns null when target is null', () => {
    expect(getGoalStatus(500_00, null)).toBeNull();
  });

  it('returns null when target is 0 or negative', () => {
    expect(getGoalStatus(500_00, 0)).toBeNull();
    expect(getGoalStatus(500_00, -1000)).toBeNull();
  });

  it('computes 1% and remaining 9900 for goal 10000 with balance 100', () => {
    const result = getGoalStatus(100, 10000)!;
    expect(result.percent).toBe(1);
    expect(result.remaining).toBe(9900);
    expect(result.reached).toBe(false);
  });

  it('handles balance 0', () => {
    const result = getGoalStatus(0, 10000)!;
    expect(result.percent).toBe(0);
    expect(result.remaining).toBe(10000);
    expect(result.reached).toBe(false);
  });

  it('handles negative balance: percent 0, remaining greater than target', () => {
    const result = getGoalStatus(-500, 10000)!;
    expect(result.percent).toBe(0);
    expect(result.remaining).toBe(10500);
    expect(result.reached).toBe(false);
  });

  it('handles balance exactly equal to goal', () => {
    const result = getGoalStatus(10000, 10000)!;
    expect(result.percent).toBe(100);
    expect(result.remaining).toBe(0);
    expect(result.reached).toBe(true);
  });

  it('handles balance above goal: percent 100, remaining 0, reached true', () => {
    const result = getGoalStatus(15000, 10000)!;
    expect(result.percent).toBe(100);
    expect(result.remaining).toBe(0);
    expect(result.reached).toBe(true);
  });

  it('handles 99.9% case: floors to 99, not reached', () => {
    // 999 * 100 / 1000 = 99.9%
    const result = getGoalStatus(999, 1000)!;
    expect(result.percent).toBe(99);
    expect(result.remaining).toBe(1);
    expect(result.reached).toBe(false);

    // Another example: 99990 of 100000 = 99.99%
    const result2 = getGoalStatus(99990, 100000)!;
    expect(result2.percent).toBe(99);
    expect(result2.remaining).toBe(10);
    expect(result2.reached).toBe(false);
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

describe('groupAccountsByClass', () => {
  const accounts: any[] = [
    { id: 'a1', name: 'Wallet Cash', type: 'cash', inHand: true, liquid: true, openingBalance: 50000 },
    { id: 'a2', name: 'HDFC Bank', type: 'bank', inHand: false, liquid: true, openingBalance: 1200000 },
    { id: 'a3', name: 'Paytm', type: 'wallet', inHand: false, liquid: true, openingBalance: 15000 },
    { id: 'a4', name: 'Bitcoin', type: 'crypto', inHand: false, liquid: false, openingBalance: 300000 },
    { id: 'a5', name: 'Mutual Funds', type: 'invested', inHand: false, liquid: false, openingBalance: 500000 },
    { id: 'a6', name: 'Gold Coin', type: 'other_asset', inHand: false, liquid: false, openingBalance: 80000 },
    { id: 'a7', name: 'Rahul (Lent)', type: 'receivable', inHand: false, liquid: false, openingBalance: 20000 },
  ];

  const balances = new Map([
    ['a1', 50000],
    ['a2', 1200000],
    ['a3', 15000],
    ['a4', 300000],
    ['a5', 500000],
    ['a6', 80000],
    ['a7', 20000],
  ]);

  it('groups regular accounts into classes and excludes receivable/payable', () => {
    const groups = groupAccountsByClass(accounts, balances);
    const groupIds = groups.map(g => g.id);
    expect(groupIds).toEqual(['cash_in_hand', 'bank', 'wallet', 'crypto_invested', 'other_asset']);

    const cryptoInvested = groups.find(g => g.id === 'crypto_invested')!;
    expect(cryptoInvested.accounts.length).toBe(2);
    expect(cryptoInvested.totalBalance).toBe(800000);

    const bank = groups.find(g => g.id === 'bank')!;
    expect(bank.accounts.length).toBe(1);
    expect(bank.totalBalance).toBe(1200000);

    const labels = groups.map(g => g.label);
    expect(labels).toEqual(['Cash & In-hand', 'Banks', 'Wallets/UPI', 'Crypto & Invested', 'Other']);
  });

  it('omits groups that have no accounts', () => {
    const onlyBank = [{ id: 'b1', name: 'HDFC', type: 'bank', inHand: false, liquid: true, openingBalance: 1000 }];
    const groups = groupAccountsByClass(onlyBank as any, new Map([['b1', 1000]]));
    expect(groups.length).toBe(1);
    expect(groups[0].label).toBe('Banks');
  });
});

describe('computeNetWorthChange', () => {
  it('returns null if no snapshots exist', () => {
    expect(computeNetWorthChange(100000, [])).toBeNull();
  });

  it('computes change amount and percentage vs 30 days ago', () => {
    const snapshots = [
      { date: '2026-10-15', netWorth: 20000000 }, // exactly 30 days prior to Nov 14/15
      { date: '2026-11-01', netWorth: 22000000 },
    ];
    const change = computeNetWorthChange(24000000, snapshots, '2026-11-15');
    expect(change).not.toBeNull();
    expect(change!.changeAmount).toBe(4000000);
    expect(change!.changePercent).toBe(20);
    expect(change!.isPositive).toBe(true);
  });
});

describe('computeMonthStats', () => {
  const txns: any[] = [
    { type: 'income', amount: 5000000, date: '2026-11-02', categoryId: 'salary' },
    { type: 'expense', amount: 100000, date: '2026-11-05', categoryId: 'groceries' },
    { type: 'expense', amount: 200000, date: '2026-11-12', categoryId: 'groceries' },
    { type: 'expense', amount: 150000, date: '2026-11-18', categoryId: 'dining' },
    { type: 'transfer', amount: 50000, date: '2026-11-20' }, // ignored in income/expense
    { type: 'expense', amount: 50000, date: '2026-10-31', categoryId: 'dining' }, // prior month
  ];

  it('computes month income, expense, and weekly distribution', () => {
    const stats = computeMonthStats(txns, '2026-11');
    expect(stats.income).toBe(5000000);
    expect(stats.expense).toBe(450000);
    expect(stats.net).toBe(4550000);
    expect(stats.topCategories[0]).toEqual({
      categoryId: 'groceries',
      amount: 300000,
      percentage: 67, // 300000 / 450000 = 66.6% -> 67%
    });
  });
});

describe('filterTransactions', () => {
  const txns: any[] = [
    { id: 't1', type: 'income', amount: 100, accountId: 'acc1', note: 'Freelance client A', date: '2026-11-01' },
    { id: 't2', type: 'expense', amount: 50, accountId: 'acc1', note: 'Coffee shop', date: '2026-11-02' },
    { id: 't3', type: 'transfer', amount: 20, accountId: 'acc1', toAccountId: 'acc2', note: 'Move to cash', date: '2026-10-15' },
  ];

  it('filters by type', () => {
    const expenses = filterTransactions(txns, { type: 'expense' });
    expect(expenses.map(t => t.id)).toEqual(['t2']);
  });

  it('filters by account', () => {
    const forAcc2 = filterTransactions(txns, { accountId: 'acc2' });
    expect(forAcc2.map(t => t.id)).toEqual(['t3']);
  });

  it('filters by month', () => {
    const oct = filterTransactions(txns, { month: '2026-10' });
    expect(oct.map(t => t.id)).toEqual(['t3']);
  });

  it('searches by note query', () => {
    const search = filterTransactions(txns, { query: 'coffee' });
    expect(search.map(t => t.id)).toEqual(['t2']);
  });
});

describe('getAccountHistory', () => {
  const account = {
    id: 'acc-1',
    openingBalance: 10000_00,
    createdAt: '2026-10-01T00:00:00Z',
  };

  it('opening balance only when no transactions', () => {
    const history = getAccountHistory(account, []);
    expect(history).toHaveLength(1);
    expect(history[0]).toEqual({
      id: undefined,
      date: '2026-10-01',
      note: 'Opening balance',
      categoryId: null,
      type: 'opening',
      signedAmount: 10000_00,
      counterpartyAccountId: null,
      runningBalance: 10000_00,
    });
  });

  it('mixed income, expense, and transfer in/out with running balance newest first', () => {
    const txns = [
      {
        id: 'tx-1',
        type: 'income' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 5000_00,
        note: 'Salary bonus',
        categoryId: 'cat-sal',
        date: '2026-10-02',
        createdAt: '2026-10-02T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'tx-2',
        type: 'expense' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 2000_00,
        note: 'Groceries',
        categoryId: 'cat-groc',
        date: '2026-10-03',
        createdAt: '2026-10-03T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'tx-3',
        type: 'transfer' as const,
        accountId: 'acc-2',
        toAccountId: 'acc-1',
        amount: 3000_00,
        note: 'Transfer from cash',
        categoryId: null,
        date: '2026-10-04',
        createdAt: '2026-10-04T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'tx-4',
        type: 'transfer' as const,
        accountId: 'acc-1',
        toAccountId: 'acc-3',
        amount: 4000_00,
        note: 'Transfer to investment',
        categoryId: null,
        date: '2026-10-05',
        createdAt: '2026-10-05T10:00:00Z',
        deletedAt: null,
      },
    ];

    const history = getAccountHistory(account, txns);
    // Newest first: tx-4, tx-3, tx-2, tx-1, opening
    expect(history).toHaveLength(5);

    // Row 0: newest (tx-4, transfer out)
    expect(history[0].id).toBe('tx-4');
    expect(history[0].signedAmount).toBe(-4000_00);
    expect(history[0].counterpartyAccountId).toBe('acc-3');
    expect(history[0].runningBalance).toBe(12000_00);

    // Row 1: tx-3 (transfer in)
    expect(history[1].id).toBe('tx-3');
    expect(history[1].signedAmount).toBe(3000_00);
    expect(history[1].counterpartyAccountId).toBe('acc-2');
    expect(history[1].runningBalance).toBe(16000_00);

    // Row 2: tx-2 (expense)
    expect(history[2].id).toBe('tx-2');
    expect(history[2].signedAmount).toBe(-2000_00);
    expect(history[2].counterpartyAccountId).toBeNull();
    expect(history[2].runningBalance).toBe(13000_00);

    // Row 3: tx-1 (income)
    expect(history[3].id).toBe('tx-1');
    expect(history[3].signedAmount).toBe(5000_00);
    expect(history[3].counterpartyAccountId).toBeNull();
    expect(history[3].runningBalance).toBe(15000_00);

    // Row 4: oldest (synthetic opening balance)
    expect(history[4].id).toBeUndefined();
    expect(history[4].type).toBe('opening');
    expect(history[4].signedAmount).toBe(10000_00);
    expect(history[4].runningBalance).toBe(10000_00);
  });

  it('transfer in vs transfer out signed amounts and counterparties', () => {
    const txns = [
      {
        id: 't-in',
        type: 'transfer' as const,
        accountId: 'acc-other',
        toAccountId: 'acc-1',
        amount: 2500_00,
        note: 'Deposit',
        categoryId: null,
        date: '2026-10-02',
        deletedAt: null,
      },
      {
        id: 't-out',
        type: 'transfer' as const,
        accountId: 'acc-1',
        toAccountId: 'acc-other',
        amount: 1500_00,
        note: 'Withdrawal',
        categoryId: null,
        date: '2026-10-03',
        deletedAt: null,
      },
    ];

    const history = getAccountHistory(account, txns);
    const tOutRow = history.find(r => r.id === 't-out')!;
    const tInRow = history.find(r => r.id === 't-in')!;

    expect(tOutRow.signedAmount).toBe(-1500_00);
    expect(tOutRow.counterpartyAccountId).toBe('acc-other');
    expect(tInRow.signedAmount).toBe(2500_00);
    expect(tInRow.counterpartyAccountId).toBe('acc-other');
  });

  it('excludes soft-deleted transactions', () => {
    const txns = [
      {
        id: 't-live',
        type: 'income' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 5000_00,
        note: 'Valid income',
        categoryId: null,
        date: '2026-10-02',
        deletedAt: null,
      },
      {
        id: 't-deleted',
        type: 'expense' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 9999_00,
        note: 'Deleted expense',
        categoryId: null,
        date: '2026-10-03',
        deletedAt: '2026-10-03T12:00:00Z',
      },
    ];

    const history = getAccountHistory(account, txns);
    expect(history.map(r => r.id)).toEqual(['t-live', undefined]);
    expect(history[0].runningBalance).toBe(15000_00);
  });

  it('maintains stable ordering for same-date rows tiebroken by createdAt', () => {
    const txns = [
      {
        id: 't-second',
        type: 'expense' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 1000_00,
        note: 'Afternoon coffee',
        categoryId: null,
        date: '2026-10-02',
        createdAt: '2026-10-02T15:00:00Z',
        deletedAt: null,
      },
      {
        id: 't-first',
        type: 'income' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 2000_00,
        note: 'Morning payment',
        categoryId: null,
        date: '2026-10-02',
        createdAt: '2026-10-02T09:00:00Z',
        deletedAt: null,
      },
    ];

    const history = getAccountHistory(account, txns);
    // Newest first: t-second (15:00), then t-first (09:00), then opening
    expect(history[0].id).toBe('t-second');
    expect(history[1].id).toBe('t-first');
    expect(history[2].id).toBeUndefined();

    // Opening: 10000_00 -> t-first (+2000_00) = 12000_00 -> t-second (-1000_00) = 11000_00
    expect(history[1].runningBalance).toBe(12000_00);
    expect(history[0].runningBalance).toBe(11000_00);
  });

  it('final running balance equals computeAccountBalance for the same input', () => {
    const txns = [
      {
        id: 't1',
        type: 'income' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 4500_00,
        note: 'Client work',
        categoryId: null,
        date: '2026-10-02',
        deletedAt: null,
      },
      {
        id: 't2',
        type: 'expense' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 1200_00,
        note: 'Subscription',
        categoryId: null,
        date: '2026-10-03',
        deletedAt: null,
      },
      {
        id: 't3',
        type: 'transfer' as const,
        accountId: 'acc-1',
        toAccountId: 'other',
        amount: 2000_00,
        note: 'Transfer',
        categoryId: null,
        date: '2026-10-04',
        deletedAt: null,
      },
      {
        id: 't-deleted',
        type: 'income' as const,
        accountId: 'acc-1',
        toAccountId: null,
        amount: 10000_00,
        note: 'Mistake',
        categoryId: null,
        date: '2026-10-04',
        deletedAt: '2026-10-05',
      },
    ];

    const history = getAccountHistory(account, txns);
    const derivedBalance = computeAccountBalance({ id: account.id, openingBalance: account.openingBalance, type: 'bank' }, txns);

    // Newest row's runningBalance must equal computeAccountBalance
    expect(history[0].runningBalance).toBe(derivedBalance);
    expect(history[0].runningBalance).toBe(10000_00 + 4500_00 - 1200_00 - 2000_00); // 11300_00
  });
});

describe('getPersonHistory', () => {
  const pAccount = {
    id: 'p1',
    type: 'receivable' as const,
    openingBalance: 5000_00,
    createdAt: '2026-10-01T10:00:00Z',
  };

  it('handles opening balance only', () => {
    const history = getPersonHistory(pAccount, []);
    expect(history).toHaveLength(1);
    expect(history[0]).toEqual({
      id: undefined,
      date: '2026-10-01',
      note: 'Opening balance',
      direction: 'out',
      kind: 'opening',
      amount: 5000_00,
      dueDate: null,
      runningBalance: 5000_00,
    });
  });

  it('computes opening + lent correctly', () => {
    const entries = [
      {
        id: 'e1',
        date: '2026-10-05',
        note: 'Extra loan',
        direction: 'out' as const,
        amount: 2000_00,
        dueDate: '2026-11-01',
        createdAt: '2026-10-05T12:00:00Z',
        deletedAt: null,
      },
    ];
    const history = getPersonHistory(pAccount, entries);
    expect(history).toHaveLength(2);
    // Newest first
    expect(history[0]).toEqual({
      id: 'e1',
      date: '2026-10-05',
      note: 'Extra loan',
      direction: 'out',
      kind: 'lent',
      amount: 2000_00,
      dueDate: '2026-11-01',
      runningBalance: 7000_00,
    });
    // Opening balance row last
    expect(history[1].kind).toBe('opening');
    expect(history[1].runningBalance).toBe(5000_00);
  });

  it('computes partial repayment correctly', () => {
    const entries = [
      {
        id: 'e1',
        date: '2026-10-05',
        note: 'Lent',
        direction: 'out' as const,
        amount: 2000_00,
        dueDate: null,
        createdAt: '2026-10-05T12:00:00Z',
        deletedAt: null,
      },
      {
        id: 'e2',
        date: '2026-10-10',
        note: 'Part repayment',
        direction: 'in' as const,
        amount: 3000_00,
        dueDate: null,
        createdAt: '2026-10-10T14:00:00Z',
        deletedAt: null,
      },
    ];
    const history = getPersonHistory(pAccount, entries);
    expect(history).toHaveLength(3);
    // Newest first is e2
    expect(history[0].id).toBe('e2');
    expect(history[0].kind).toBe('repaid');
    expect(history[0].runningBalance).toBe(4000_00); // 5000 + 2000 - 3000

    expect(history[1].id).toBe('e1');
    expect(history[1].runningBalance).toBe(7000_00);

    expect(history[2].kind).toBe('opening');
    expect(history[2].runningBalance).toBe(5000_00);
  });

  it('excludes soft-deleted entries', () => {
    const entries = [
      {
        id: 'e1',
        date: '2026-10-05',
        note: 'Deleted loan',
        direction: 'out' as const,
        amount: 2000_00,
        dueDate: null,
        createdAt: '2026-10-05T12:00:00Z',
        deletedAt: '2026-10-06T10:00:00Z',
      },
    ];
    const history = getPersonHistory(pAccount, entries);
    expect(history).toHaveLength(1);
    expect(history[0].kind).toBe('opening');
  });

  it('orders same-date entries by createdAt then id', () => {
    const entries = [
      {
        id: 'e2',
        date: '2026-10-05',
        note: 'Second',
        direction: 'out' as const,
        amount: 1000_00,
        dueDate: null,
        createdAt: '2026-10-05T14:00:00Z',
        deletedAt: null,
      },
      {
        id: 'e1',
        date: '2026-10-05',
        note: 'First',
        direction: 'out' as const,
        amount: 500_00,
        dueDate: null,
        createdAt: '2026-10-05T10:00:00Z',
        deletedAt: null,
      },
    ];
    const history = getPersonHistory(pAccount, entries);
    // Reversed (newest first): e2, then e1, then opening
    expect(history[0].id).toBe('e2');
    expect(history[0].runningBalance).toBe(6500_00); // 5000 + 500 + 1000
    expect(history[1].id).toBe('e1');
    expect(history[1].runningBalance).toBe(5500_00); // 5000 + 500
    expect(history[2].kind).toBe('opening');
  });

  it('handles payable direction mapping: in = borrowed, out = repaid', () => {
    const payableAcc = {
      type: 'payable' as const,
      openingBalance: 3000_00,
      createdAt: '2026-10-01',
    };
    const entries = [
      {
        id: 'e1',
        date: '2026-10-04',
        note: 'Borrowed more',
        direction: 'in' as const,
        amount: 2000_00,
        dueDate: null,
        createdAt: '2026-10-04',
        deletedAt: null,
      },
      {
        id: 'e2',
        date: '2026-10-08',
        note: 'Paid back',
        direction: 'out' as const,
        amount: 1500_00,
        dueDate: null,
        createdAt: '2026-10-08',
        deletedAt: null,
      },
    ];
    const history = getPersonHistory(payableAcc, entries);
    expect(history[0].id).toBe('e2');
    expect(history[0].kind).toBe('repaid');
    expect(history[0].runningBalance).toBe(3500_00); // 3000 + 2000 - 1500

    expect(history[1].id).toBe('e1');
    expect(history[1].kind).toBe('borrowed');
    expect(history[1].runningBalance).toBe(5000_00); // 3000 + 2000
  });

  it('guarantees final running balance === computed balance for both types', () => {
    const recEntries = [
      { id: '1', date: '2026-10-02', note: '', direction: 'out' as const, amount: 2000_00, dueDate: null, createdAt: '1', deletedAt: null },
      { id: '2', date: '2026-10-04', note: '', direction: 'in' as const, amount: 1500_00, dueDate: null, createdAt: '2', deletedAt: null },
    ];
    const recHistory = getPersonHistory(pAccount, recEntries);
    expect(recHistory[0].runningBalance).toBe(computeReceivableBalance(pAccount, recEntries));

    const payAcc = { type: 'payable' as const, openingBalance: 4000_00, createdAt: '2026-10-01' };
    const payEntries = [
      { id: '1', date: '2026-10-02', note: '', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '1', deletedAt: null },
      { id: '2', date: '2026-10-05', note: '', direction: 'out' as const, amount: 2500_00, dueDate: null, createdAt: '2', deletedAt: null },
    ];
    const payHistory = getPersonHistory(payAcc, payEntries);
    expect(payHistory[0].runningBalance).toBe(computePayableBalance(payAcc, payEntries));
  });
});

describe('getPersonSummary', () => {
  const pAccount = {
    type: 'receivable' as const,
    openingBalance: 5000_00,
  };
  const today = '2026-11-15';

  it('handles opening balance only', () => {
    const summary = getPersonSummary(pAccount, [], today);
    expect(summary.opening).toBe(5000_00);
    expect(summary.totalLentOrBorrowed).toBe(5000_00);
    expect(summary.totalRepaid).toBe(0);
    expect(summary.remaining).toBe(5000_00);
    expect(summary.status).toBe('pending');
    expect(summary.nextDueDate).toBeNull();
    expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
  });

  it('handles opening + lent', () => {
    const entries = [
      { direction: 'out' as const, amount: 2000_00, dueDate: '2026-11-20', deletedAt: null },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.totalLentOrBorrowed).toBe(7000_00);
    expect(summary.totalRepaid).toBe(0);
    expect(summary.remaining).toBe(7000_00);
    expect(summary.nextDueDate).toBe('2026-11-20');
    expect(summary.status).toBe('pending');
    expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
  });

  it('handles partial repayment', () => {
    const entries = [
      { direction: 'out' as const, amount: 2000_00, dueDate: '2026-11-25', deletedAt: null },
      { direction: 'in' as const, amount: 3000_00, dueDate: null, deletedAt: null },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.totalLentOrBorrowed).toBe(7000_00);
    expect(summary.totalRepaid).toBe(3000_00);
    expect(summary.remaining).toBe(4000_00);
    expect(summary.status).toBe('pending');
    expect(summary.nextDueDate).toBe('2026-11-25');
    expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
  });

  it('handles full settle: remaining 0, status settled', () => {
    const entries = [
      { direction: 'in' as const, amount: 5000_00, dueDate: null, deletedAt: null },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.remaining).toBe(0);
    expect(summary.status).toBe('settled');
    expect(summary.nextDueDate).toBeNull();
    expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
  });

  it('handles overpaid: remaining < 0, status settled, overpaid: true', () => {
    const entries = [
      { direction: 'in' as const, amount: 6000_00, dueDate: null, deletedAt: null },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.remaining).toBe(-1000_00);
    expect(summary.status).toBe('settled');
    expect(summary.overpaid).toBe(true);
    expect(summary.nextDueDate).toBeNull();
    expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
  });

  it('handles overdue: due date before today with remaining > 0', () => {
    const entries = [
      { direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-10', deletedAt: null }, // Nov 10 < Nov 15
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.remaining).toBe(6000_00);
    expect(summary.status).toBe('overdue');
    expect(summary.nextDueDate).toBe('2026-11-10');
  });

  it('is not overdue when settled even if due date passed', () => {
    const entries = [
      { direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-10', deletedAt: null },
      { direction: 'in' as const, amount: 6000_00, dueDate: null, deletedAt: null },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.remaining).toBe(0);
    expect(summary.status).toBe('settled');
    expect(summary.nextDueDate).toBeNull();
  });

  it('excludes soft-deleted entries from summary', () => {
    const entries = [
      { direction: 'in' as const, amount: 5000_00, dueDate: null, deletedAt: '2026-11-01' },
      { direction: 'out' as const, amount: 2000_00, dueDate: '2026-11-10', deletedAt: '2026-11-01' },
    ];
    const summary = getPersonSummary(pAccount, entries, today);
    expect(summary.remaining).toBe(5000_00);
    expect(summary.status).toBe('pending');
    expect(summary.totalRepaid).toBe(0);
  });

  it('re-uses computeReceivableBalance and computePayableBalance accurately', () => {
    const payAcc = { type: 'payable' as const, openingBalance: 10000_00 };
    const payEntries = [
      { direction: 'in' as const, amount: 2000_00, dueDate: null, deletedAt: null },
      { direction: 'out' as const, amount: 5000_00, dueDate: null, deletedAt: null },
    ];
    const paySummary = getPersonSummary(payAcc, payEntries, today);
    expect(paySummary.remaining).toBe(computePayableBalance(payAcc, payEntries));
    expect(paySummary.totalLentOrBorrowed).toBe(12000_00);
    expect(paySummary.totalRepaid).toBe(5000_00);
    expect(paySummary.totalLentOrBorrowed - paySummary.totalRepaid).toBe(paySummary.remaining);
  });

  describe('FIFO repayment allocation against open dues', () => {
    it('allocates repayments FIFO so repaid early entries do not trigger overdue (prompt example)', () => {
      // lent 1000 due Nov 1, repaid 1000, lent 500 due Dec 1, today Nov 18.
      // Correct: remaining 500, status 'pending', nextDueDate Dec 1.
      const acc = { type: 'receivable' as const, openingBalance: 0 };
      const entries = [
        { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '2026-11-01', deletedAt: null },
        { id: '2', date: '2026-11-05', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '2026-11-05', deletedAt: null },
        { id: '3', date: '2026-11-10', direction: 'out' as const, amount: 500_00, dueDate: '2026-12-01', createdAt: '2026-11-10', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(500_00);
      expect(summary.status).toBe('pending');
      expect(summary.nextDueDate).toBe('2026-12-01');
      expect(summary.totalLentOrBorrowed).toBe(1500_00);
      expect(summary.totalRepaid).toBe(1000_00);
      expect(summary.totalLentOrBorrowed - summary.totalRepaid).toBe(summary.remaining);
    });

    it('fully covers the first entry and partly covers the second', () => {
      // Lent 1000 due Nov 1, lent 1000 due Dec 1, repaid 1500, today Nov 18
      const acc = { type: 'receivable' as const, openingBalance: 0 };
      const entries = [
        { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '2026-11-01', deletedAt: null },
        { id: '2', date: '2026-11-02', direction: 'out' as const, amount: 1000_00, dueDate: '2026-12-01', createdAt: '2026-11-02', deletedAt: null },
        { id: '3', date: '2026-11-05', direction: 'in' as const, amount: 1500_00, dueDate: null, createdAt: '2026-11-05', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(500_00);
      expect(summary.status).toBe('pending');
      expect(summary.nextDueDate).toBe('2026-12-01');
    });

    it('only covers opening balance so a later overdue entry stays overdue', () => {
      // Opening 1000, lent 500 due Nov 1, repaid 1000, today Nov 18
      const acc = { type: 'receivable' as const, openingBalance: 1000_00 };
      const entries = [
        { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 500_00, dueDate: '2026-11-01', createdAt: '2026-11-01', deletedAt: null },
        { id: '2', date: '2026-11-05', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '2026-11-05', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(500_00);
      expect(summary.status).toBe('overdue');
      expect(summary.nextDueDate).toBe('2026-11-01');
    });

    it('considers fully repaid early entry with a past due date not overdue', () => {
      // Opening 0, lent 1000 due Nov 1, repaid 1000, today Nov 18
      const acc = { type: 'receivable' as const, openingBalance: 0 };
      const entries = [
        { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '2026-11-01', deletedAt: null },
        { id: '2', date: '2026-11-05', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '2026-11-05', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(0);
      expect(summary.status).toBe('settled');
      expect(summary.nextDueDate).toBeNull();
    });

    it('handles entry with no dueDate properly', () => {
      // Opening 0, lent 500 with dueDate: null, repaid 0, today Nov 18
      const acc = { type: 'receivable' as const, openingBalance: 0 };
      const entries = [
        { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 500_00, dueDate: null, createdAt: '2026-11-01', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(500_00);
      expect(summary.status).toBe('pending');
      expect(summary.nextDueDate).toBeNull();
    });

    it('keeps overpaid case unchanged', () => {
      // Opening 1000, repaid 1500, today Nov 18
      const acc = { type: 'receivable' as const, openingBalance: 1000_00 };
      const entries = [
        { id: '1', date: '2026-11-05', direction: 'in' as const, amount: 1500_00, dueDate: null, createdAt: '2026-11-05', deletedAt: null },
      ];
      const summary = getPersonSummary(acc, entries, '2026-11-18');
      expect(summary.remaining).toBe(-500_00);
      expect(summary.status).toBe('settled');
      expect(summary.overpaid).toBe(true);
      expect(summary.nextDueDate).toBeNull();
    });
  });
});

describe('getOpenDues', () => {
  it('repaid entry excluded', () => {
    // Lent 1000 due Nov 1, repaid 1000
    const acc = { type: 'receivable' as const, openingBalance: 0 };
    const entries = [
      { id: '1', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '1', deletedAt: null },
      { id: '2', date: '2026-11-05', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '2', deletedAt: null },
    ];
    const dues = getOpenDues(acc, entries);
    expect(dues).toHaveLength(0);
  });

  it('partly repaid entry shows only the outstanding amount', () => {
    // Lent 1000 due Nov 1, repaid 400 -> outstanding 600
    const acc = { type: 'receivable' as const, openingBalance: 0 };
    const entries = [
      { id: 'e-1', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '1', deletedAt: null },
      { id: 'e-2', date: '2026-11-05', direction: 'in' as const, amount: 400_00, dueDate: null, createdAt: '2', deletedAt: null },
    ];
    const dues = getOpenDues(acc, entries);
    expect(dues).toEqual([
      { entryId: 'e-1', dueDate: '2026-11-01', outstanding: 600_00 },
    ]);
  });

  it('entry without dueDate excluded', () => {
    // Lent 1000 without dueDate
    const acc = { type: 'receivable' as const, openingBalance: 0 };
    const entries = [
      { id: 'e-no-due', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: null, createdAt: '1', deletedAt: null },
    ];
    const dues = getOpenDues(acc, entries);
    expect(dues).toHaveLength(0);
  });

  it('soft-deleted excluded', () => {
    // Lent 1000 due Nov 1, but soft-deleted
    const acc = { type: 'receivable' as const, openingBalance: 0 };
    const entries = [
      { id: 'e-deleted', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '1', deletedAt: '2026-11-02' },
    ];
    const dues = getOpenDues(acc, entries);
    expect(dues).toHaveLength(0);

    // Soft-deleted repayment does not cover open due
    const entries2 = [
      { id: 'e-valid', date: '2026-11-01', direction: 'out' as const, amount: 1000_00, dueDate: '2026-11-01', createdAt: '1', deletedAt: null },
      { id: 'e-repay-del', date: '2026-11-02', direction: 'in' as const, amount: 1000_00, dueDate: null, createdAt: '2', deletedAt: '2026-11-03' },
    ];
    const dues2 = getOpenDues(acc, entries2);
    expect(dues2).toEqual([
      { entryId: 'e-valid', dueDate: '2026-11-01', outstanding: 1000_00 },
    ]);
  });

  it('settled person returns empty', () => {
    // Opening 1000, repaid 1000 -> remaining 0
    const acc = { type: 'payable' as const, openingBalance: 1000_00 };
    const entries = [
      { id: '1', date: '2026-11-02', direction: 'out' as const, amount: 1000_00, dueDate: null, createdAt: '1', deletedAt: null },
    ];
    const dues = getOpenDues(acc, entries);
    expect(dues).toHaveLength(0);
  });

  it('sorts multiple open dues chronologically by dueDate', () => {
    // Payable: borrowed 500 due Dec 5, borrowed 300 due Nov 20, repaid 100
    const acc = { type: 'payable' as const, openingBalance: 0 };
    const entries = [
      { id: 'e-dec', date: '2026-11-01', direction: 'in' as const, amount: 500_00, dueDate: '2026-12-05', createdAt: '1', deletedAt: null },
      { id: 'e-nov', date: '2026-11-02', direction: 'in' as const, amount: 300_00, dueDate: '2026-11-20', createdAt: '2', deletedAt: null },
      { id: 'e-rep', date: '2026-11-03', direction: 'out' as const, amount: 100_00, dueDate: null, createdAt: '3', deletedAt: null },
    ];
    // FIFO allocates 100 to e-dec (first entry), so e-dec has 400 remaining. e-nov has 300 remaining.
    // Sorted by dueDate: e-nov (Nov 20) then e-dec (Dec 5).
    const dues = getOpenDues(acc, entries);
    expect(dues).toEqual([
      { entryId: 'e-nov', dueDate: '2026-11-20', outstanding: 300_00 },
      { entryId: 'e-dec', dueDate: '2026-12-05', outstanding: 400_00 },
    ]);
  });
});

describe('getPersonEntriesForTransfer', () => {
  const accounts = [
    { id: 'acc-bank', name: 'HDFC Savings', type: 'bank' as const },
    { id: 'acc-cash', name: 'Wallet Cash', type: 'cash' as const },
    { id: 'acc-rahul', name: 'Rahul Sharma', type: 'receivable' as const },
    { id: 'acc-aman', name: 'Aman Deep', type: 'payable' as const },
    { id: 'acc-priya', name: 'Priya Patel', type: 'receivable' as const },
  ];

  it('returns empty array for regular account to regular account transfer', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-bank',
      toAccountId: 'acc-cash',
      amount: 5000_00,
      date: '2026-11-19',
      note: 'ATM cash withdrawal',
      deletedAt: null,
    };
    expect(getPersonEntriesForTransfer(t, accounts)).toEqual([]);
  });

  it('returns empty array for non-transfer transaction types', () => {
    const t = {
      type: 'expense' as const,
      accountId: 'acc-bank',
      toAccountId: null,
      amount: 1000_00,
      date: '2026-11-19',
      note: 'Dinner',
      deletedAt: null,
    };
    expect(getPersonEntriesForTransfer(t, accounts)).toEqual([]);
  });

  it('returns empty array for soft-deleted transfer', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-bank',
      toAccountId: 'acc-rahul',
      amount: 5000_00,
      date: '2026-11-19',
      note: '',
      deletedAt: '2026-11-19T10:00:00Z',
    };
    expect(getPersonEntriesForTransfer(t, accounts)).toEqual([]);
  });

  it('generates "out" entry when transferring to a receivable person (I lent money)', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-bank',
      toAccountId: 'acc-rahul',
      amount: 5000_00,
      date: '2026-11-19',
      note: 'Medical loan',
      deletedAt: null,
    };
    const entries = getPersonEntriesForTransfer(t, accounts);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      personAccountId: 'acc-rahul',
      direction: 'out', // lent -> increases what they owe me
      amount: 5000_00,
      note: 'Medical loan (Transfer from HDFC Savings)',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  });

  it('generates "in" entry when transferring from a receivable person (they repaid me)', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-rahul',
      toAccountId: 'acc-bank',
      amount: 2000_00,
      date: '2026-11-19',
      note: 'Partial repayment',
      deletedAt: null,
    };
    const entries = getPersonEntriesForTransfer(t, accounts);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      personAccountId: 'acc-rahul',
      direction: 'in', // repaid -> decreases what they owe me
      amount: 2000_00,
      note: 'Partial repayment (Transfer to HDFC Savings)',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  });

  it('generates "out" entry when transferring to a payable person (I repaid my debt)', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-bank',
      toAccountId: 'acc-aman',
      amount: 3000_00,
      date: '2026-11-19',
      note: '',
      deletedAt: null,
    };
    const entries = getPersonEntriesForTransfer(t, accounts);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      personAccountId: 'acc-aman',
      direction: 'out', // repaid -> decreases what I owe them
      amount: 3000_00,
      note: 'Transfer from HDFC Savings',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  });

  it('generates "in" entry when transferring from a payable person (I borrowed money)', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-aman',
      toAccountId: 'acc-cash',
      amount: 1500_00,
      date: '2026-11-19',
      note: 'Cash advance',
      deletedAt: null,
    };
    const entries = getPersonEntriesForTransfer(t, accounts);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      personAccountId: 'acc-aman',
      direction: 'in', // borrowed -> increases what I owe them
      amount: 1500_00,
      note: 'Cash advance (Transfer to Wallet Cash)',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  });

  it('generates entries for both accounts when transferring person to person', () => {
    const t = {
      type: 'transfer' as const,
      accountId: 'acc-rahul', // receivable
      toAccountId: 'acc-aman',  // payable
      amount: 1000_00,
      date: '2026-11-19',
      note: 'Rahul paid Aman for me',
      deletedAt: null,
    };
    const entries = getPersonEntriesForTransfer(t, accounts);
    expect(entries).toHaveLength(2);
    // Source: Rahul (receivable) -> "in" (he repaid)
    expect(entries[0]).toEqual({
      personAccountId: 'acc-rahul',
      direction: 'in',
      amount: 1000_00,
      note: 'Rahul paid Aman for me (Transfer to Aman Deep)',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
    // Destination: Aman (payable) -> "out" (he was repaid)
    expect(entries[1]).toEqual({
      personAccountId: 'acc-aman',
      direction: 'out',
      amount: 1000_00,
      note: 'Rahul paid Aman for me (Transfer from Rahul Sharma)',
      date: '2026-11-19',
      dueDate: null,
      interestRate: null,
      interestType: null,
    });
  });
});



