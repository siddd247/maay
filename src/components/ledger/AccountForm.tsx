import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Account, type AccountType } from '../../db';
import { parseToPaise } from '../../logic/money';
import styles from '../../pages/ledger/ledger.module.css';

interface AccountFormProps {
  account?: Account | null;
  onSave: () => void;
  onCancel: () => void;
}

const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'bank', label: 'Bank Account' },
  { value: 'cash', label: 'Cash' },
  { value: 'wallet', label: 'Wallet / UPI' },
  { value: 'invested', label: 'Investment (Mutual Funds, Stocks)' },
  { value: 'crypto', label: 'Crypto' },
  { value: 'other_asset', label: 'Other Asset' },
  { value: 'receivable', label: 'Person / Owed to Me' },
  { value: 'payable', label: 'Person / I Owe' },
];

export default function AccountForm({ account, onSave, onCancel }: AccountFormProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [openingBalance, setOpeningBalance] = useState('');
  const [liquid, setLiquid] = useState(true);
  const [inHand, setInHand] = useState(false);
  const [goalTarget, setGoalTarget] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (account) {
      setName(account.name);
      setType(account.type);
      setOpeningBalance(String(account.openingBalance / 100));
      setLiquid(account.liquid);
      setInHand(account.inHand);
      setGoalTarget(account.goalTarget ? String(account.goalTarget / 100) : '');
    }
  }, [account]);

  // Adjust defaults when type changes
  const handleTypeChange = (newType: AccountType) => {
    setType(newType);
    if (newType === 'cash') {
      setInHand(true);
      setLiquid(true);
    } else if (newType === 'bank' || newType === 'wallet') {
      setInHand(false);
      setLiquid(true);
    } else if (newType === 'receivable' || newType === 'payable') {
      setInHand(false);
      setLiquid(false); // lent money is NOT liquid by default per spec
    } else {
      setInHand(false);
      setLiquid(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Name is required');
      return;
    }

    const obPaise = openingBalance ? parseToPaise(openingBalance) : 0;
    if (obPaise === null) {
      setError('Invalid opening balance');
      return;
    }

    const gtPaise = goalTarget ? parseToPaise(goalTarget) : null;
    if (goalTarget && gtPaise === null) {
      setError('Invalid goal target');
      return;
    }

    const now = new Date().toISOString();

    if (account) {
      // Update
      await db.accounts.update(account.id, {
        name: name.trim(),
        type,
        openingBalance: obPaise,
        liquid,
        inHand,
        goalTarget: gtPaise,
        updatedAt: now,
      });
    } else {
      // Create
      const newAccount: Account = {
        id: uuidv4(),
        name: name.trim(),
        type,
        openingBalance: obPaise,
        liquid,
        inHand,
        goalTarget: gtPaise,
        sortOrder: 0,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.accounts.add(newAccount);
    }

    onSave();
  };

  const handleDelete = async () => {
    if (!account) return;
    const now = new Date().toISOString();
    // Soft delete per spec
    await db.accounts.update(account.id, { deletedAt: now, updatedAt: now });
    onSave();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {account ? 'Edit Account' : 'New Account'}
      </h3>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

      <div className={styles.field}>
        <label className={styles.label}>Account Name</label>
        <input
          className={styles.input}
          placeholder="e.g. HDFC Salary, Cash in Wallet"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Type</label>
        <select
          className={styles.select}
          value={type}
          onChange={(e) => handleTypeChange(e.target.value as AccountType)}
        >
          {ACCOUNT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Opening Balance (₹)</label>
        <input
          className={styles.input}
          placeholder="0.00"
          value={openingBalance}
          onChange={(e) => setOpeningBalance(e.target.value)}
          inputMode="decimal"
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Goal Target (₹, optional)</label>
        <input
          className={styles.input}
          placeholder="Optional target amount"
          value={goalTarget}
          onChange={(e) => setGoalTarget(e.target.value)}
          inputMode="decimal"
        />
      </div>

      <div className={styles.checkRow}>
        <input
          type="checkbox"
          id="liquid"
          checked={liquid}
          onChange={(e) => setLiquid(e.target.checked)}
        />
        <label htmlFor="liquid" className={styles.checkLabel}>
          Liquid (counts toward liquid total)
        </label>
      </div>

      <div className={styles.checkRow}>
        <input
          type="checkbox"
          id="inHand"
          checked={inHand}
          onChange={(e) => setInHand(e.target.checked)}
        />
        <label htmlFor="inHand" className={styles.checkLabel}>
          Cash in hand (physical cash)
        </label>
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {account ? 'Save Changes' : 'Create Account'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
        {account && (
          <button
            type="button"
            className={`${styles.btn} ${styles.btnDanger}`}
            style={{ marginLeft: 'auto' }}
            onClick={handleDelete}
          >
            Delete
          </button>
        )}
      </div>
    </form>
  );
}

