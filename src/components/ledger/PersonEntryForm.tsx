import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Account, type PersonEntry } from '../../db';
import { parseToPaise } from '../../logic/money';
import { logicalDay } from '../../logic/dates';
import { AmountField, TextField, DateField, Switch, Select } from '../ui/Fields';
import SegmentedTabs from '../ui/SegmentedTabs';

interface PersonEntryFormProps {
  personAccount: Account;
  entry?: PersonEntry | null;
  defaultDirection?: 'in' | 'out';
  defaultAmount?: string;
  onSave: () => void;
  onCancel: () => void;
}

export default function PersonEntryForm({
  personAccount,
  entry,
  defaultDirection,
  defaultAmount,
  onSave,
  onCancel,
}: PersonEntryFormProps) {
  const isReceivable = personAccount.type === 'receivable';

  // For receivable: "out" = I lent/gave, "in" = they repaid
  // For payable: "in" = I borrowed, "out" = I repaid
  const initialDir = defaultDirection ?? (isReceivable ? 'out' : 'in');

  const [direction, setDirection] = useState<'in' | 'out'>(() => entry?.direction ?? initialDir);
  const [amount, setAmount] = useState(() => (entry ? String(entry.amount / 100) : defaultAmount ?? ''));
  const [note, setNote] = useState(() => entry?.note ?? '');
  const [date, setDate] = useState(() => entry?.date ?? logicalDay());
  const [dueDate, setDueDate] = useState(() => entry?.dueDate ?? '');
  const [addInterest, setAddInterest] = useState(() => entry?.interestRate != null);
  const [interestRate, setInterestRate] = useState(() => (entry?.interestRate != null ? String(entry.interestRate) : ''));
  const [interestType, setInterestType] = useState(() => entry?.interestType || 'simple');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amtPaise = parseToPaise(amount);
    if (!amtPaise || amtPaise <= 0) {
      setError('Enter a valid positive amount');
      return;
    }

    const now = new Date().toISOString();
    const parsedRate = addInterest && interestRate ? parseFloat(interestRate) : null;

    if (entry) {
      await db.personEntries.update(entry.id, {
        direction,
        amount: amtPaise,
        note: note.trim(),
        date,
        dueDate: dueDate || null,
        interestRate: parsedRate,
        interestType: addInterest ? interestType : null,
        updatedAt: now,
      });
    } else {
      const newEntry: PersonEntry = {
        id: uuidv4(),
        personAccountId: personAccount.id,
        direction,
        amount: amtPaise,
        note: note.trim(),
        date,
        dueDate: dueDate || null,
        interestRate: parsedRate,
        interestType: addInterest ? interestType : null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.personEntries.add(newEntry);
    }

    onSave();
  };

  const dirTabs = isReceivable
    ? [
        { id: 'out', label: 'I gave / lent' },
        { id: 'in', label: 'They repaid' },
      ]
    : [
        { id: 'in', label: 'I borrowed' },
        { id: 'out', label: 'I repaid' },
      ];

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
      {/* Direction selector */}
      <div>
        <SegmentedTabs
          tabs={dirTabs}
          activeId={direction}
          onChange={(id) => setDirection(id as 'in' | 'out')}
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

      <AmountField
        label="Amount"
        placeholder="0.00"
        value={amount}
        onChange={(val) => setAmount(val)}
        autoFocus
      />

      <TextField
        label="Note (optional)"
        placeholder="e.g. Dinner split, Personal loan, Partial settlement"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      <DateField
        label="Date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />

      <DateField
        label="Due Date (optional)"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
      />

      {/* Interest switch & fields (hidden unless enabled) */}
      <div
        style={{
          padding: 'var(--space-16)',
          background: 'rgba(233, 227, 216, 0.25)',
          borderRadius: 'var(--r-lg)',
          border: '1px solid rgba(42, 39, 36, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>Add interest (optional)</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-muted)' }}>Keep track of agreed interest terms</div>
          </div>
          <Switch checked={addInterest} onChange={setAddInterest} />
        </div>

        {addInterest && (
          <div style={{ display: 'flex', gap: 'var(--space-12)', marginTop: 4 }}>
            <div style={{ flex: 1 }}>
              <TextField
                label="Annual Rate (%)"
                placeholder="e.g. 10"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
              />
            </div>
            <div style={{ flex: 1 }}>
              <Select
                label="Interest Type"
                options={[
                  { value: 'simple', label: 'Simple Interest' },
                  { value: 'compound', label: 'Compound' },
                ]}
                value={interestType}
                onChange={(e) => setInterestType(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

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
          {entry ? 'Save Changes' : 'Record Entry'}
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
