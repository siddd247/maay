import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Account, type AccountType } from '../../db';
import { parseToPaise } from '../../logic/money';
import { TextField, AmountField, Select, Switch } from '../ui/Fields';

interface AccountFormProps {
  account?: Account | null;
  defaultType?: AccountType;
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

function getDefaultFlags(t: AccountType) {
  if (t === 'cash') return { inHand: true, liquid: true };
  if (t === 'bank' || t === 'wallet') return { inHand: false, liquid: true };
  return { inHand: false, liquid: false };
}

export default function AccountForm({
  account,
  defaultType = 'bank',
  onSave,
  onCancel,
}: AccountFormProps) {
  const initialFlags = account
    ? { liquid: account.liquid, inHand: account.inHand }
    : getDefaultFlags(defaultType);

  const [name, setName] = useState(() => account?.name ?? '');
  const [type, setType] = useState<AccountType>(() => account?.type ?? defaultType);
  const [openingBalance, setOpeningBalance] = useState(() => (account ? String(account.openingBalance / 100) : ''));
  const [liquid, setLiquid] = useState(initialFlags.liquid);
  const [inHand, setInHand] = useState(initialFlags.inHand);
  const [goalTarget, setGoalTarget] = useState(() => (account?.goalTarget ? String(account.goalTarget / 100) : ''));
  const [error, setError] = useState('');

  const handleTypeChange = (newType: AccountType) => {
    setType(newType);
    const flags = getDefaultFlags(newType);
    setLiquid(flags.liquid);
    setInHand(flags.inHand);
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
      const newAccount: Account = {
        id: uuidv4(),
        name: name.trim(),
        type,
        openingBalance: obPaise,
        liquid,
        inHand,
        goalTarget: gtPaise,
        sortOrder: Date.now(),
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.accounts.add(newAccount);
    }

    onSave();
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        }
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-20)' }}
    >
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

      <TextField
        label="Account / Entity Name"
        placeholder={type === 'receivable' || type === 'payable' ? 'e.g. Rahul Sharma' : 'e.g. HDFC Salary, Main Cash'}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />

      <Select
        label="Account Type"
        options={ACCOUNT_TYPES}
        value={type}
        onChange={(e) => handleTypeChange(e.target.value as AccountType)}
      />

      <AmountField
        label="Opening Balance"
        placeholder="0.00"
        value={openingBalance}
        onChange={(val) => setOpeningBalance(val)}
      />

      {/* Switches for Liquid & In-Hand */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-12)',
          padding: 'var(--space-16)',
          background: 'rgba(233, 227, 216, 0.25)',
          borderRadius: 'var(--r-lg)',
          border: '1px solid rgba(42, 39, 36, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>Liquid Cash</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Counts toward your immediately available cash</div>
          </div>
          <Switch checked={liquid} onChange={setLiquid} />
        </div>

        <div style={{ height: 1, background: 'rgba(42, 39, 36, 0.06)' }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>Physical Cash in Hand</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Flagged as physical wallet or locker cash</div>
          </div>
          <Switch checked={inHand} onChange={setInHand} />
        </div>
      </div>

      {type !== 'receivable' && type !== 'payable' && (
        <AmountField
          label="Savings Target Goal (optional)"
          placeholder="e.g. 50,000"
          value={goalTarget}
          onChange={(val) => setGoalTarget(val)}
        />
      )}

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-8)',
          marginTop: 'var(--space-8)',
          paddingTop: 'var(--space-16)',
          borderTop: '1px solid rgba(42, 39, 36, 0.08)',
        }}
      >
        <button
          type="submit"
          style={{
            flex: 1,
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
          {account ? 'Save Changes' : 'Create Account'}
        </button>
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
