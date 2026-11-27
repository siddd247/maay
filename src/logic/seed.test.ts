import { describe, it, expect } from 'vitest';
import { generateOriginalDataset } from './seed';
import { RECOVERED_USER_DATA } from './recoveredData';
import {
  computeTotals,
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
} from './ledger';
import type { Account, Transaction, PersonEntry } from '../db';

describe('Original Dataset Seeder', () => {
  it('generates consistent, well-formed entities', () => {
    const dataset = generateOriginalDataset('2026-11-19');

    expect(dataset.accounts.length).toBeGreaterThanOrEqual(16);
    expect(dataset.categories.length).toBe(8);
    expect(dataset.transactions.length).toBe(8);
    expect(dataset.personEntries.length).toBe(2);
    expect(dataset.dailyTasks.length).toBe(5);
    expect(dataset.todos.length).toBe(6);
    expect(dataset.sleepSessions.length).toBeGreaterThanOrEqual(21);
    expect(dataset.netWorthSnapshots.length).toBe(31);

    // Verify all money amounts are integers
    for (const a of dataset.accounts) {
      expect(Number.isInteger(a.openingBalance)).toBe(true);
      expect(a.openingBalance).toBeGreaterThanOrEqual(0);
      if (a.goalTarget != null) {
        expect(Number.isInteger(a.goalTarget)).toBe(true);
      }
    }

    for (const t of dataset.transactions) {
      expect(Number.isInteger(t.amount)).toBe(true);
      expect(t.amount).toBeGreaterThan(0);
      // Valid account references
      const fromAcc = dataset.accounts.find((a) => a.id === t.accountId);
      expect(fromAcc).toBeDefined();
      if (t.toAccountId) {
        const toAcc = dataset.accounts.find((a) => a.id === t.toAccountId);
        expect(toAcc).toBeDefined();
      }
    }

    for (const pe of dataset.personEntries) {
      expect(Number.isInteger(pe.amount)).toBe(true);
      expect(pe.amount).toBeGreaterThan(0);
      const person = dataset.accounts.find((a) => a.id === pe.personAccountId);
      expect(person).toBeDefined();
    }
  });

  it('generates valid daily tasks and completions with logicalDay alignment', () => {
    const dataset = generateOriginalDataset('2026-11-19');

    expect(dataset.taskCompletions.length).toBeGreaterThan(0);
    for (const tc of dataset.taskCompletions) {
      expect(tc.logicalDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(typeof tc.completed).toBe('boolean');
    }
  });

  it('recovered authentic user dataset matches exact targets', () => {
    const { accounts, transactions, personEntries } = RECOVERED_USER_DATA.data;
    const mapped = (accounts as unknown as Account[])
      .filter((a) => !a.deletedAt)
      .map((a) => {
        let bal = 0;
        if (a.type === 'receivable') {
          bal = computeReceivableBalance(a, personEntries as unknown as PersonEntry[]);
        } else if (a.type === 'payable') {
          bal = computePayableBalance(a, personEntries as unknown as PersonEntry[]);
        } else {
          bal = computeAccountBalance(a, transactions as unknown as Transaction[]);
        }
        return { ...a, balance: bal };
      });

    const totals = computeTotals(mapped);
    expect(totals.liquid).toBe(840000); // ₹8,400.00
    expect(totals.iOwn).toBe(12150500); // ₹1,21,505.00
    expect(totals.iOwe).toBe(12581300); // ₹1,25,813.00
    expect(totals.netWorth).toBe(-970800); // -₹9,708.00
  });
});
