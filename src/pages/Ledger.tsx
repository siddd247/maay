import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Account, type Transaction } from '../db';
import {
  computeAccountBalance,
  computeReceivableBalance,
  computePayableBalance,
  computeTotals,
  computeGoalProgress,
  type AccountWithBalance,
} from '../logic/ledger';
import { formatPaise } from '../logic/money';
import AccountForm from '../components/ledger/AccountForm';
import TransactionForm from '../components/ledger/TransactionForm';
import PersonEntryForm from '../components/ledger/PersonEntryForm';
import BottomSheet from '../components/sheet/BottomSheet';
import styles from './ledger/ledger.module.css';

type Tab = 'accounts' | 'transactions' | 'people';

export default function LedgerPage() {
  const [activeTab, setActiveTab] = useState<Tab>('accounts');
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [showTxnForm, setShowTxnForm] = useState(false);
  const [editingTxn, setEditingTxn] = useState<Transaction | null>(null);

  const [activePerson, setActivePerson] = useState<Account | null>(null);
  const [showPersonEntryForm, setShowPersonEntryForm] = useState(false);

  // Live DB queries
  const rawAccounts = useLiveQuery(() => db.accounts.filter(a => !a.deletedAt).toArray(), []) ?? [];
  const rawTransactions = useLiveQuery(() => db.transactions.filter(t => !t.deletedAt).reverse().sortBy('date'), []) ?? [];
  const rawCategories = useLiveQuery(() => db.categories.filter(c => !c.deletedAt).toArray(), []) ?? [];
  const rawPersonEntries = useLiveQuery(() => db.personEntries.filter(e => !e.deletedAt).toArray(), []) ?? [];

  const categoryMap = useMemo(() => {
    return new Map(rawCategories.map(c => [c.id, c.name]));
  }, [rawCategories]);

  const accountMap = useMemo(() => {
    return new Map(rawAccounts.map(a => [a.id, a.name]));
  }, [rawAccounts]);

  // Derived account balances
  const accountsWithBalance: AccountWithBalance[] = useMemo(() => {
    return rawAccounts.map(acc => {
      let balance = 0;
      if (acc.type === 'receivable') {
        const entries = rawPersonEntries.filter(e => e.personAccountId === acc.id);
        balance = computeReceivableBalance(acc, entries);
      } else if (acc.type === 'payable') {
        const entries = rawPersonEntries.filter(e => e.personAccountId === acc.id);
        balance = computePayableBalance(acc, entries);
      } else {
        balance = computeAccountBalance(acc, rawTransactions);
      }
      return {
        id: acc.id,
        type: acc.type,
        liquid: acc.liquid,
        inHand: acc.inHand,
        goalTarget: acc.goalTarget,
        balance,
      };
    });
  }, [rawAccounts, rawTransactions, rawPersonEntries]);

  const balanceLookup = useMemo(() => {
    return new Map(accountsWithBalance.map(a => [a.id, a.balance]));
  }, [accountsWithBalance]);

  const totals = useMemo(() => {
    return computeTotals(accountsWithBalance);
  }, [accountsWithBalance]);

  const regularAccounts = rawAccounts.filter(a => a.type !== 'receivable' && a.type !== 'payable');
  const peopleAccounts = rawAccounts.filter(a => a.type === 'receivable' || a.type === 'payable');

  // Form close handlers
  const handleAccountSaved = () => {
    setShowAccountForm(false);
    setEditingAccount(null);
  };

  const handleTxnSaved = () => {
    setShowTxnForm(false);
    setEditingTxn(null);
  };

  const handlePersonEntrySaved = () => {
    setShowPersonEntryForm(false);
  };

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Ledger</h1>
        <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
          {activeTab === 'accounts' && (
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => {
                setEditingAccount(null);
                setShowAccountForm(true);
              }}
            >
              + Add Account
            </button>
          )}
          {activeTab === 'transactions' && (
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => {
                setEditingTxn(null);
                setShowTxnForm(true);
              }}
            >
              + Add Transaction
            </button>
          )}
          {activeTab === 'people' && (
            <button
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => {
                setEditingAccount(null);
                setShowAccountForm(true);
              }}
            >
              + Add Person
            </button>
          )}
        </div>
      </div>

      {/* Top Summaries */}
      <div className={styles.summaryRow}>
        <div className={`${styles.summaryCard} ${styles.summaryCardDark}`}>
          <div className={styles.summaryLabel}>Net Worth</div>
          <div className={styles.summaryValue}>
            {formatPaise(totals.netWorth).whole}
            <span className={styles.summaryDim}>{formatPaise(totals.netWorth).decimal}</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Liquid Total</div>
          <div className={styles.summaryValue}>
            {formatPaise(totals.liquid).whole}
            <span className={styles.summaryDim}>{formatPaise(totals.liquid).decimal}</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>In Hand / Online</div>
          <div style={{ fontSize: 13, marginTop: 4, fontWeight: 500 }}>
            <span>{formatPaise(totals.cashInHand).formatted}</span>
            <span style={{ color: 'var(--color-text-muted)', margin: '0 4px' }}>/</span>
            <span>{formatPaise(totals.online).formatted}</span>
          </div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>People (Net)</div>
          <div className={`${styles.summaryValue} ${totals.netPeople >= 0 ? styles.positive : styles.negative}`}>
            {formatPaise(totals.netPeople).whole}
            <span className={styles.summaryDim}>{formatPaise(totals.netPeople).decimal}</span>
          </div>
        </div>
      </div>

      {/* iOS Segmented Control */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'accounts' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('accounts')}
        >
          Accounts ({regularAccounts.length})
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'transactions' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('transactions')}
        >
          Transactions ({rawTransactions.length})
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'people' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('people')}
        >
          People ({peopleAccounts.length})
        </button>
      </div>

      {/* iOS Bottom Sheet Modals for Forms */}
      <BottomSheet
        open={showAccountForm}
        onOpenChange={(open) => {
          setShowAccountForm(open);
          if (!open) setEditingAccount(null);
        }}
        title={editingAccount ? 'Edit Account' : 'New Account'}
      >
        <AccountForm
          account={editingAccount}
          onSave={handleAccountSaved}
          onCancel={() => {
            setShowAccountForm(false);
            setEditingAccount(null);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={showTxnForm}
        onOpenChange={(open) => {
          setShowTxnForm(open);
          if (!open) setEditingTxn(null);
        }}
        title={editingTxn ? 'Edit Transaction' : 'New Transaction'}
      >
        <TransactionForm
          transaction={editingTxn}
          onSave={handleTxnSaved}
          onCancel={() => {
            setShowTxnForm(false);
            setEditingTxn(null);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={showPersonEntryForm && activePerson !== null}
        onOpenChange={(open) => {
          setShowPersonEntryForm(open);
        }}
        title={activePerson ? `Record Entry: ${activePerson.name}` : 'Record Entry'}
      >
        {activePerson && (
          <PersonEntryForm
            personAccount={activePerson}
            onSave={handlePersonEntrySaved}
            onCancel={() => setShowPersonEntryForm(false)}
          />
        )}
      </BottomSheet>

      {/* ACCOUNTS TAB - iOS Grouped Inset List */}
      {activeTab === 'accounts' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>All Accounts</span>
          </div>
          {regularAccounts.length === 0 ? (
            <div className={styles.empty}>
              No accounts yet. Tap "+ Add Account" to get started.
            </div>
          ) : (
            regularAccounts.map(account => {
              const balance = balanceLookup.get(account.id) ?? account.openingBalance;
              const formatted = formatPaise(balance);
              const goal = computeGoalProgress(balance, account.goalTarget);

              return (
                <div
                  key={account.id}
                  className={styles.listItem}
                  onClick={() => {
                    setEditingAccount(account);
                    setShowAccountForm(true);
                  }}
                >
                  <div className={styles.listItemLeft}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                      <span className={styles.listItemName}>{account.name}</span>
                      <span className={styles.chip}>{account.type}</span>
                      {account.inHand && <span className={styles.chip}>in-hand</span>}
                      {account.liquid && <span className={styles.chip}>liquid</span>}
                    </div>
                    {goal && (
                      <div>
                        <div className={styles.listItemSub}>
                          Target: {formatPaise(goal.target).formatted} ({Math.round(goal.fraction * 100)}%)
                        </div>
                        <div className={styles.goalBar} style={{ width: 140 }}>
                          <div
                            className={styles.goalFill}
                            style={{ width: `${goal.fraction * 100}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className={styles.listItemRight}>
                    <span className={styles.listItemAmount}>
                      {formatted.whole}
                      <span className={styles.listItemAmountDim}>{formatted.decimal}</span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TRANSACTIONS TAB */}
      {activeTab === 'transactions' && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionTitle}>Transactions History</span>
          </div>
          {rawTransactions.length === 0 ? (
            <div className={styles.empty}>
              No transactions yet. Tap "+ Add Transaction" to log income or expenses.
            </div>
          ) : (
            rawTransactions.map(txn => {
              const formatted = formatPaise(txn.amount);
              const accName = accountMap.get(txn.accountId) ?? 'Unknown';
              const toAccName = txn.toAccountId ? accountMap.get(txn.toAccountId) ?? 'Unknown' : '';
              const catName = txn.categoryId ? categoryMap.get(txn.categoryId) : 'Uncategorized';

              return (
                <div
                  key={txn.id}
                  className={styles.listItem}
                  onClick={() => {
                    setEditingTxn(txn);
                    setShowTxnForm(true);
                  }}
                >
                  <div className={styles.listItemLeft}>
                    <div className={styles.listItemName}>
                      {txn.type === 'transfer' ? `Transfer: ${accName} → ${toAccName}` : txn.note || catName}
                    </div>
                    <div className={styles.listItemSub}>
                      {txn.date} · {accName} {txn.type !== 'transfer' && catName ? `· ${catName}` : ''}
                    </div>
                  </div>
                  <div className={styles.listItemRight}>
                    <span
                      className={`${styles.listItemAmount} ${
                        txn.type === 'income'
                          ? styles.positive
                          : txn.type === 'expense'
                          ? styles.negative
                          : ''
                      }`}
                    >
                      {txn.type === 'income' ? '+' : txn.type === 'expense' ? '-' : ''}
                      {formatted.whole}
                      <span className={styles.listItemAmountDim}>{formatted.decimal}</span>
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PEOPLE TAB */}
      {activeTab === 'people' && (
        <div>
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionTitle}>People & Entities</span>
            </div>
            {peopleAccounts.length === 0 ? (
              <div className={styles.empty}>
                No people/debts logged yet. Tap "+ Add Person" to track loans or money owed.
              </div>
            ) : (
              peopleAccounts.map(account => {
                const balance = balanceLookup.get(account.id) ?? account.openingBalance;
                const formatted = formatPaise(balance);
                const isReceivable = account.type === 'receivable';

                return (
                  <div key={account.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                    <div className={styles.listItem}>
                      <div className={styles.listItemLeft}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                          <span className={styles.listItemName}>{account.name}</span>
                          <span className={styles.chip}>
                            {isReceivable ? 'owed to me' : 'I owe'}
                          </span>
                        </div>
                        <div className={styles.listItemSub}>
                          {isReceivable ? 'Receivable balance' : 'Payable balance'}
                        </div>
                      </div>
                      <div className={styles.listItemRight}>
                        <div
                          className={`${styles.listItemAmount} ${
                            isReceivable ? styles.positive : styles.negative
                          }`}
                        >
                          {formatted.whole}
                          <span className={styles.listItemAmountDim}>{formatted.decimal}</span>
                        </div>
                        <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 4 }}>
                          <button
                            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSmall}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePerson(account);
                              setShowPersonEntryForm(true);
                            }}
                          >
                            + Log Entry
                          </button>
                          <button
                            className={`${styles.btn} ${styles.btnSmall}`}
                            style={{ color: 'var(--color-text-muted)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingAccount(account);
                              setShowAccountForm(true);
                            }}
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Show recent entries for this person */}
                    {rawPersonEntries
                      .filter(e => e.personAccountId === account.id)
                      .slice(0, 3)
                      .map(e => (
                        <div
                          key={e.id}
                          style={{
                            padding: '8px 20px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 12,
                            color: 'var(--color-text-muted)',
                            background: 'rgba(0,0,0,0.015)',
                          }}
                        >
                          <span>
                            {e.date} · {e.note || (e.direction === 'out' ? 'Lent / Paid' : 'Repaid / Received')}
                            {e.dueDate ? ` (Due: ${e.dueDate})` : ''}
                          </span>
                          <span style={{ fontWeight: 500 }}>{formatPaise(e.amount).formatted}</span>
                        </div>
                      ))}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
