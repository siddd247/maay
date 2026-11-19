import { describe, it, expect } from 'vitest';
import { generateOriginalDataset } from './seed';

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
});
