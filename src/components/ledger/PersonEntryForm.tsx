import { useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { db, type Account, type PersonEntry } from '../../db';
import { parseToPaise } from '../../logic/money';
import { logicalDay } from '../../logic/dates';
import styles from '../../pages/ledger/ledger.module.css';

interface PersonEntryFormProps {
  personAccount: Account;
  entry?: PersonEntry | null;
  onSave: () => void;
  onCancel: () => void;
}

export default function PersonEntryForm({
  personAccount,
  entry,
  onSave,
  onCancel,
}: PersonEntryFormProps) {
  const isReceivable = personAccount.type === 'receivable';

  // For receivable: "out" = I lent, "in" = they repaid
  // For payable: "in" = I borrowed, "out" = I repaid
  const defaultDir = isReceivable ? 'out' : 'in';

  const [direction, setDirection] = useState<'in' | 'out'>(defaultDir);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(logicalDay());
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (entry) {
      setDirection(entry.direction);
      setAmount(String(entry.amount / 100));
      setNote(entry.note);
      setDate(entry.date);
      setDueDate(entry.dueDate ?? '');
    }
  }, [entry]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amtPaise = parseToPaise(amount);
    if (!amtPaise || amtPaise <= 0) {
      setError('Enter a valid positive amount');
      return;
    }

    const now = new Date().toISOString();

    if (entry) {
      await db.personEntries.update(entry.id, {
        direction,
        amount: amtPaise,
        note: note.trim(),
        date,
        dueDate: dueDate || null,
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
        interestRate: null,
        interestType: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.personEntries.add(newEntry);
    }

    onSave();
  };

  const dirLabel1 = isReceivable ? 'I gave / lent' : 'I borrowed';
  const dirLabel2 = isReceivable ? 'They repaid' : 'I repaid';

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h3 className={styles.sectionTitle} style={{ marginBottom: 'var(--sp-4)' }}>
        {entry ? 'Edit Entry' : `Record with ${personAccount.name}`}
      </h3>

      {/* Direction selector */}
      <div className={styles.tabs} style={{ marginBottom: 'var(--sp-4)' }}>
        <button
          type="button"
          className={`${styles.tab} ${direction === (isReceivable ? 'out' : 'in') ? styles.tabActive : ''}`}
          onClick={() => setDirection(isReceivable ? 'out' : 'in')}
        >
          {dirLabel1}
        </button>
        <button
          type="button"
          className={`${styles.tab} ${direction === (isReceivable ? 'in' : 'out') ? styles.tabActive : ''}`}
          onClick={() => setDirection(isReceivable ? 'in' : 'out')}
        >
          {dirLabel2}
        </button>
      </div>

      {error && <div style={{ color: 'var(--color-red)', marginBottom: 'var(--sp-3)', fontSize: 13 }}>{error}</div>}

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

      <div className={styles.field}>
        <label className={styles.label}>Note (optional)</label>
        <input
          className={styles.input}
          placeholder="e.g. Dinner split, Personal loan"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Date</label>
        <input
          type="date"
          className={styles.input}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </div>

      <div className={styles.field}>
        <label className={styles.label}>Due Date (optional)</label>
        <input
          type="date"
          className={styles.input}
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
      </div>

      <div className={styles.formActions}>
        <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
          {entry ? 'Save Changes' : 'Record'}
        </button>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

