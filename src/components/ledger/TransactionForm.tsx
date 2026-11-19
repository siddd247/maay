import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Transaction, type Account, type Category, type TxnType, type PersonEntry } from '../../db';
import { parseToPaise } from '../../logic/money';
import { logicalDay } from '../../logic/dates';
import { getPersonEntriesForTransfer } from '../../logic/ledger';
import { AmountField, TextField, Select, DateField } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

const DEMO_FALLBACK_ACCOUNTS: Account[] = [
  {
    id: 'd-acc-2',
    name: 'HDFC Savings',
    type: 'bank',
    openingBalance: 6000000,
    liquid: true,
    inHand: false,
    goalTarget: 10000000,
    sortOrder: 1,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-acc-1',
    name: 'Wallet Cash',
    type: 'cash',
    openingBalance: 850000,
    liquid: true,
    inHand: true,
    goalTarget: null,
    sortOrder: 2,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-acc-3',
    name: 'Mutual Funds Portfolio',
    type: 'invested',
    openingBalance: 17350000,
    liquid: false,
    inHand: false,
    goalTarget: 25000000,
    sortOrder: 3,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-p-1',
    name: 'Rahul Sharma',
    type: 'receivable',
    openingBalance: 500000,
    liquid: false,
    inHand: false,
    goalTarget: null,
    sortOrder: 4,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
  {
    id: 'd-p-2',
    name: 'Aman Deep',
    type: 'payable',
    openingBalance: 200000,
    liquid: false,
    inHand: false,
    goalTarget: null,
    sortOrder: 5,
    createdAt: '2026-10-01',
    updatedAt: '2026-10-01',
    deletedAt: null,
  },
];

interface TransactionFormProps {
  transaction?: Transaction | null;
  defaultType?: TxnType;
  initialDate?: string;
  availableAccounts?: Account[];
  onSave: () => void;
  onSaveAndAddAnother?: () => void;
  onCancel: () => void;
}

export default function TransactionForm({
  transaction,
  defaultType,
  initialDate,
  availableAccounts,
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
  const [accounts, setAccounts] = useState<Account[]>(() => availableAccounts ?? []);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const typeOrder: Record<string, number> = {
      bank: 1,
      cash: 2,
      wallet: 3,
      invested: 4,
      crypto: 5,
      other_asset: 6,
      receivable: 7,
      payable: 8,
    };
    const sortFn = (a: Account, b: Account) => {
      const orderDiff = (typeOrder[a.type] ?? 99) - (typeOrder[b.type] ?? 99);
      if (orderDiff !== 0) return orderDiff;
      return a.name.localeCompare(b.name);
    };

    if (availableAccounts && availableAccounts.length > 0) {
      const sorted = [...availableAccounts].sort(sortFn);
      setAccounts(sorted);
      setAccountId((current) => current || sorted[0]?.id || '');
      if (type === 'transfer') {
        setToAccountId((current) => {
          if (current && current !== sorted[0]?.id) return current;
          return sorted.length > 1 ? sorted[1].id : '';
        });
      }
      return;
    }

    db.accounts
      .filter((a) => !a.deletedAt)
      .toArray()
      .then((accs) => {
        let baseAccs = accs;
        if (
          baseAccs.length === 0 &&
          (import.meta.env.VITE_DEMO === '1' ||
            (typeof window !== 'undefined' && window.location.search.includes('demo=1')))
        ) {
          baseAccs = DEMO_FALLBACK_ACCOUNTS;
        }

        const sorted = [...baseAccs].sort(sortFn);
        setAccounts(sorted);
        setAccountId((current) => current || (sorted.length > 0 ? sorted[0].id : ''));
        if (type === 'transfer') {
          setToAccountId((current) => {
            if (current && current !== (sorted[0]?.id ?? '')) return current;
            return sorted.length > 1 ? sorted[1].id : '';
          });
        }
      });
  }, [type, availableAccounts]);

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
    let txnId: string;

    if (transaction) {
      txnId = transaction.id;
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
      txnId = uuidv4();
      const newTxn: Transaction = {
        id: txnId,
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

    // Synchronize PersonEntry records for transfers involving person accounts
    // 1. Remove previous linked PersonEntries for this transaction
    const existingLinked = await db.personEntries.filter((e) => (e as any).transferTxnId === txnId).toArray();
    for (const e of existingLinked) {
      await db.personEntries.delete(e.id);
    }

    // 2. Generate new PersonEntries if transfer involving person account(s)
    if (type === 'transfer' && toAccountId) {
      const generated = getPersonEntriesForTransfer(
        {
          type,
          accountId,
          toAccountId,
          amount: amtPaise,
          date,
          note: note.trim(),
          deletedAt: null,
        },
        accounts,
      );

      for (const g of generated) {
        const pe: PersonEntry = {
          id: uuidv4(),
          personAccountId: g.personAccountId,
          direction: g.direction,
          amount: g.amount,
          note: g.note,
          date: g.date,
          dueDate: null,
          interestRate: null,
          interestType: null,
          transferTxnId: txnId,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.personEntries.add(pe);
      }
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

  const formatAccountLabel = (a: Account) => {
    switch (a.type) {
      case 'bank': return `${a.name} (Bank)`;
      case 'cash': return `${a.name} (Cash)`;
      case 'wallet': return `${a.name} (Wallet)`;
      case 'invested': return `${a.name} (Investment)`;
      case 'crypto': return `${a.name} (Crypto)`;
      case 'other_asset': return `${a.name} (Asset)`;
      case 'receivable': return `${a.name} (Person · Owes you)`;
      case 'payable': return `${a.name} (Person · You owe)`;
      default: return `${a.name} (${a.type})`;
    }
  };

  // For transfer: all accounts (banks, cash, wallets, crypto, invested, other assets, and people)
  const fromAccountOptions = [
    ...(!accountId ? [{ value: '', label: 'Select source account...' }] : []),
    ...accounts.map((a) => ({
      value: a.id,
      label: formatAccountLabel(a),
    })),
  ];

  const toAccountOptions = [
    ...(!toAccountId ? [{ value: '', label: 'Select destination account...' }] : []),
    ...accounts
      .filter((a) => a.id !== accountId)
      .map((a) => ({
        value: a.id,
        label: formatAccountLabel(a),
      })),
  ];

  // For income/expense: regular asset accounts
  const regularAccounts = accounts.filter((a) => a.type !== 'receivable' && a.type !== 'payable');
  const regularAccountOptions = [
    ...(!accountId ? [{ value: '', label: 'Select account...' }] : []),
    ...(regularAccounts.length > 0 ? regularAccounts : accounts).map((a) => ({
      value: a.id,
      label: formatAccountLabel(a),
    })),
  ];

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
            const newType = id as TxnType;
            setType(newType);
            setCategoryId('');
            setError('');
            if (newType !== 'transfer') {
              const curAcc = accounts.find((a) => a.id === accountId);
              if (curAcc && (curAcc.type === 'receivable' || curAcc.type === 'payable')) {
                const reg = accounts.find((a) => a.type !== 'receivable' && a.type !== 'payable');
                if (reg) setAccountId(reg.id);
              }
            } else {
              if (!toAccountId || toAccountId === accountId) {
                const other = accounts.find((a) => a.id !== accountId);
                if (other) setToAccountId(other.id);
              }
            }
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
            options={fromAccountOptions}
            value={accountId}
            onChange={(e) => {
              const newSource = e.target.value;
              setAccountId(newSource);
              if (newSource === toAccountId) {
                const alt = accounts.find((a) => a.id !== newSource);
                if (alt) setToAccountId(alt.id);
              }
            }}
          />
          <Select
            label="To Destination Account"
            options={toAccountOptions}
            value={toAccountId}
            onChange={(e) => setToAccountId(e.target.value)}
          />
        </div>
      ) : (
        <Select
          label="Account"
          options={regularAccountOptions}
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
