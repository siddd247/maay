import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Transaction, type Account, type Category, type TxnType } from '../../db';
import { parseToPaise } from '../../logic/money';
import { logicalDay } from '../../logic/dates';
import { AmountField, TextField, Select, DateField } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

interface TransactionFormProps {
  transaction?: Transaction | null;
  defaultType?: TxnType;
  initialDate?: string;
  onSave: () => void;
  onSaveAndAddAnother?: () => void;
  onCancel: () => void;
}

export default function TransactionForm({
  transaction,
  defaultType,
  initialDate,
  onSave,
  onSaveAndAddAnother,
  onCancel,
}: TransactionFormProps) {
  const [type, setType] = useState<TxnType>(() => transaction?.type ?? defaultType ?? 'expense');
  const [amount, setAmount] = useState(() => (transaction ? String(transaction.amount / 100) : ''));
  const [accountId, setAccountId] = useState(() => transaction?.accountId ?? '');
  const [toAccountId, setToAccountId] = useState(() => transaction?.toAccountId ?? '');
  const [categoryId, setCategoryId] = useState(() => transaction?.categoryId ?? '');
  const [note, setNote] = useState(() => transaction?.note ?? '');
  const [date, setDate] = useState(() => transaction?.date ?? initialDate ?? logicalDay());
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    db.accounts
      .filter((a) => !a.deletedAt && a.type !== 'receivable' && a.type !== 'payable')
      .toArray()
      .then((accs) => {
        setAccounts(accs);
        setAccountId((current) => current || (accs.length > 0 ? accs[0].id : ''));
      });
  }, []);

  useEffect(() => {
    if (type === 'transfer') return;
    db.categories
      .filter((c) => !c.deletedAt && c.type === type)
      .toArray()
      .then((cats) => setCategories(cats));
  }, [type]);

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
    setShowNewCatInput(false);
  };

  const validate = (): number | null => {
    const amtPaise = parseToPaise(amount);
    if (!amtPaise || amtPaise <= 0) {
      setError('Enter a valid positive amount');
      return null;
    }
    if (!accountId) {
      setError('Select an account');
      return null;
    }
    if (type === 'transfer' && !toAccountId) {
      setError('Select destination account');
      return null;
    }
    if (type === 'transfer' && accountId === toAccountId) {
      setError('Source and destination cannot be the same');
      return null;
    }
    setError('');
    return amtPaise;
  };

  const handleSave = async (andAddAnother: boolean = false) => {
    const amtPaise = validate();
    if (!amtPaise) return;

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

    if (andAddAnother) {
      setAmount('');
      setNote('');
      setError('');
      if (onSaveAndAddAnother) onSaveAndAddAnother();
    } else {
      onSave();
    }
  };

  const accountOptions = accounts.map((a) => ({
    value: a.id,
    label: `${a.name} (${a.type})`,
  }));

  const categoryOptions = [
    { value: '', label: 'Uncategorized' },
    ...categories.map((c) => ({
      value: c.id,
      label: c.name,
    })),
  ];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSave(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)' }}
    >
      {/* Type Selector */}
      <div>
        <SegmentedTabs
          tabs={[
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
            { id: 'transfer', label: 'Transfer' },
          ]}
          activeId={type}
          onChange={(id) => {
            setType(id as TxnType);
            setCategoryId('');
            setError('');
          }}
        />
      </div>

      {error && (
        <div
          style={{
            padding: '8px 12px',
            background: 'rgba(186, 50, 40, 0.08)',
            border: '1px solid rgba(186, 50, 40, 0.2)',
            borderRadius: 'var(--r-md)',
            color: 'var(--color-red)',
            fontSize: 12,
            fontWeight: 500,
          }}
        >
          {error}
        </div>
      )}

      {/* Big Amount Field */}
      <div>
        <AmountField
          label="Amount"
          value={amount}
          onChange={(val) => setAmount(val)}
          placeholder="0.00"
          autoFocus
        />
      </div>

      {/* Account(s) */}
      {type === 'transfer' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-12)' }}>
          <Select
            label="From Account"
            options={accountOptions}
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
          />
          <Select
            label="To Destination Account"
            options={accountOptions.filter((o) => o.value !== accountId)}
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
          />
        </div>
      ) : (
        <Select
          label="Account"
          options={accountOptions}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        />
      )}

      {/* Category (if not transfer) */}
      {type !== 'transfer' && (
        <div>
          {showNewCatInput ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <TextField
                label="New Category Name"
                placeholder="e.g. Groceries, Freelance"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                autoFocus
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--r-md)',
                    background: 'var(--color-charcoal)',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 500,
                    cursor: 'pointer',
                    border: 'none',
                  }}
                  onClick={handleCreateCategory}
                >
                  Create Category
                </button>
                <button
                  type="button"
                  style={{
                    padding: '6px 14px',
                    borderRadius: 'var(--r-md)',
                    background: 'var(--color-cream)',
                    color: 'var(--color-charcoal)',
                    fontSize: 12,
                    cursor: 'pointer',
                    border: 'none',
                  }}
                  onClick={() => setShowNewCatInput(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <Select
              label="Category"
              options={categoryOptions}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              onCreateNew={() => setShowNewCatInput(true)}
            />
          )}
        </div>
      )}

      {/* Date */}
      <DateField
        label="Date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />

      {/* Note */}
      <TextField
        label="Note (optional)"
        placeholder="e.g. Dinner split, Client invoice"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 'var(--space-8)',
          marginTop: 'var(--space-8)',
          paddingTop: 'var(--space-16)',
          borderTop: '1px solid rgba(42, 39, 36, 0.08)',
        }}
      >
        <button
          type="submit"
          style={{
            flex: '1 1 120px',
            padding: '10px 16px',
            background: 'var(--color-charcoal)',
            color: '#ffffff',
            borderRadius: 'var(--r-lg)',
            fontSize: 13,
            fontWeight: 500,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          {transaction ? 'Save Changes' : 'Save'}
        </button>

        {!transaction && (
          <button
            type="button"
            onClick={() => handleSave(true)}
            style={{
              flex: '1 1 140px',
              padding: '10px 16px',
              background: 'var(--color-cream)',
              color: 'var(--color-charcoal)',
              borderRadius: 'var(--r-lg)',
              fontSize: 13,
              fontWeight: 500,
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Save & add another
          </button>
        )}

        <button
          type="button"
          onClick={onCancel}
          style={{
            padding: '10px 16px',
            background: 'transparent',
            color: 'var(--color-text-muted)',
            borderRadius: 'var(--r-lg)',
            fontSize: 13,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
