import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Transaction, type Account, type Category, type TxnType } from '../../db';
import { parseToPaise } from '../../logic/money';
import { logicalDay } from '../../logic/dates';
import styles from '../../pages/ledger/ledger.module.css';

interface TransactionFormProps {
  transaction?: Transaction | null;
  onSave: () => void;
  onCancel: () => void;
}

export default function TransactionForm({ transaction, onSave, onCancel }: TransactionFormProps) {
  const [type, setType] = useState<TxnType>('expense');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(logicalDay());
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Load accounts
    db.accounts
      .filter((a) => !a.deletedAt && a.type !== 'receivable' && a.type !== 'payable')
      .toArray()
      .then((accs) => {
        setAccounts(accs);
        if (accs.length > 0 && !accountId) {
          setAccountId(accs[0].id);
        }
      });
  }, []);

  useEffect(() => {
    // Load categories for current type
    if (type === 'transfer') {
      setCategories([]);
      return;
    }
    db.categories
      .filter((c) => !c.deletedAt && c.type === type)
      .toArray()
      .then((cats) => setCategories(cats));
  }, [type]);

  useEffect(() => {
    if (transaction) {
      setType(transaction.type);
      setAmount(String(transaction.amount / 100));
      setAccountId(transaction.accountId);
      setToAccountId(transaction.toAccountId ?? '');
      setCategoryId(transaction.categoryId ?? '');
      setNote(transaction.note);
      setDate(transaction.date);
    }
  }, [transaction]);

  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    const now = new Date().toISOString();
    const newCat: Category = {
      id: uuidv4(),
      name: newCatName.trim(),
      type: type as 'income' | 'expense',
      icon: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db.categories.add(newCat);
    setCategories((prev) => [...prev, newCat]);
    setCategoryId(newCat.id);
    setNewCatName('');
    setShowNewCat(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amtPaise = parseToPaise(amount);
    if (!amtPaise || amtPaise <= 0) {
      setError('Enter a valid positive amount');
      return;
    }
    if (!accountId) {
      setError('Select an account');
      return;
    }
    if (type === 'transfer' && !toAccountId) {
      setError('Select destination account');
      return;
    }
    if (type === 'transfer' && accountId === toAccountId) {
      setError('Source and destination cannot be the same');
      return;
    }

    const now = new Date().toISOString();

    if (transaction) {
      await db.transactions.update(transaction.id, {
        type,
        amount: amtPaise,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        categoryId: type !== 'transfer' ? categoryId || null : null,
        note: note.trim(),
        date,
        updatedAt: now,
      });
    } else {
      const newTxn: Transaction = {
        id: uuidv4(),
        type,
        amount: amtPaise,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        categoryId: type !== 'transfer' ? categoryId || null : null,
        note: note.trim(),
        date,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.transactions.add(newTxn);
    }

    onSave();
  };

  const handleDelete = async () => {
    if (!transaction) return;
    const now = new Date().toISOString();
    await db.transactions.update(transaction.id, { deletedAt: now, updatedAt: now });
    onSave();
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {transaction ? 'Edit Transaction' : 'New Transaction'}
      </h3>

      {/* Type Selector */}
      <div className={styles.tabs} style={{ marginBottom: 'var(--sp-4)' }}>
        {(['expense', 'income', 'transfer'] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`${styles.tab} ${type === t ? styles.tabActive : ''}`}
            onClick={() => {
              setType(t);
              setCategoryId('');
            }}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

      {/* Amount */}
      <div className={styles.field}>
        <label className={styles.label}>Amount (₹)</label>
        <input
          className={styles.input}
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          autoFocus
        />
      </div>

      {/* Account */}
      <div className={styles.field}>
        <label className={styles.label}>{type === 'transfer' ? 'From Account' : 'Account'}</label>
        <select
          className={styles.select}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {/* Destination Account (Transfers) */}
      {type === 'transfer' && (
        <div className={styles.field}>
          <label className={styles.label}>To Account</label>
          <select
            className={styles.select}
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
          >
            <option value="">Select destination...</option>
            {accounts
              .filter((a) => a.id !== accountId)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </div>
      )}

      {/* Category (Income/Expense only) */}
      {type !== 'transfer' && (
        <div className={styles.field}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-2)' }}>
            <label className={styles.label} style={{ margin: 0 }}>Category</label>
            <button
              type="button"
              className={styles.btnSmall}
              style={{ color: 'var(--color-text-muted)', fontSize: 12 }}
              onClick={() => setShowNewCat(!showNewCat)}
            >
              {showNewCat ? 'Cancel' : '+ New category'}
            </button>
          </div>

          {showNewCat ? (
            <div style={{ display: 'flex', gap: 'var(--sp-2)', marginBottom: 'var(--sp-2)' }}>
              <input
                className={styles.input}
                placeholder="Category name"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
              />
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSmall}`}
                onClick={handleCreateCategory}
              >
                Add
              </button>
            </div>
          ) : (
            <select
              className={styles.select}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Note */}
      <div className={styles.field}>
        <label className={styles.label}>Note (optional)</label>
        <input
          className={styles.input}
          placeholder="e.g. Lunch with team, Groceries"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {/* Date */}
      <div className={styles.field}>
        <label className={styles.label}>Date</label>
        <input
          type="date"
          className={styles.input}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {transaction ? 'Save Changes' : 'Add Transaction'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
        {transaction && (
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

