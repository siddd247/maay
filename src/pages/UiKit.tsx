import { useState, useMemo } from 'react';
import {
  Wallet,
  ArrowUpRight,
  Inbox,
  Coffee,
  ShoppingBag,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  PageShell,
  PageHeader,
  StatCard,
  StatRow,
  SegmentedTabs,
  Sheet,
  EmptyState,
  Chip,
  ListRow,
  SectionCard,
  Money,
  TextField,
  AmountField,
  Select,
  DateField,
  TimeField,
  Switch,
  Stepper,
} from '../components/ui';
import { formatDateFull } from '../logic/formatDate';
import styles from './UiKit.module.css';

export default function UiKitPage() {
  const [activeTab, setActiveTab] = useState('all');
  const today = useMemo(() => new Date(), []);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // Field states
  const [textVal, setTextVal] = useState('Monthly savings');
  const [amountVal, setAmountVal] = useState('45000.00');
  const [category, setCategory] = useState('groceries');
  const [dateVal, setDateVal] = useState('2026-11-15');
  const [timeVal, setTimeVal] = useState('09:30');
  const [switch1, setSwitch1] = useState(true);
  const [stepperVal, setStepperVal] = useState(45);

  const tabs = [
    { id: 'all', label: 'All Transactions', count: 18 },
    { id: 'income', label: 'Income', count: 4 },
    { id: 'expense', label: 'Expenses', count: 12 },
    { id: 'transfers', label: 'Transfers', count: 2 },
  ];

  const selectOptions = [
    { value: 'groceries', label: 'Groceries & Dining' },
    { value: 'rent', label: 'Rent & Living' },
    { value: 'utilities', label: 'Utilities' },
    { value: 'investments', label: 'Investments' },
  ];

  const asideContent = (
    <div className={styles.sidebarCard}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Sparkles size={18} color="var(--color-charcoal)" />
        <h4 className={styles.sidebarTitle}>Right Panel (12-Col Grid)</h4>
      </div>
      <p className={styles.sidebarText}>
        At &ge;1100px this panel occupies 4 columns of the 12-column grid and remains sticky. Below 1100px it stacks smoothly.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Switch
          label="Auto-categorize"
          description="Suggest categories based on previous entries"
          checked={switch1}
          onChange={setSwitch1}
        />
        <Stepper
          label="Daily Budget Target"
          value={stepperVal}
          onChange={setStepperVal}
          min={15}
          max={120}
          step={5}
          unit="min"
          helperText="Goal duration"
        />
      </div>

      <button
        type="button"
        className={styles.buttonSecondary}
        onClick={() => setIsSheetOpen(true)}
      >
        Open Form Drawer
      </button>
    </div>
  );

  return (
    <PageShell aside={asideContent}>
      {/* ── 1. Page Header ── */}
      <PageHeader
        title="UI Kit & Shared Components"
        subtitle={formatDateFull(today, true)}
        actions={
          <>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => alert('Exporting kit...')}
            >
              Export
            </button>
            <button
              type="button"
              className={styles.buttonPrimary}
              onClick={() => setIsSheetOpen(true)}
            >
              <Sliders size={15} />
              Open Drawer
            </button>
          </>
        }
      />

      {/* ── 2. StatRow (4 Columns & Dark/Light Variants) ── */}
      <StatRow>
        <StatCard
          label="Net Worth"
          value={<Money paise={148560000} />}
          delta={<Chip variant="success">+8.4%</Chip>}
          subLine="All accounts combined"
          variant="dark"
        />
        <StatCard
          label="Available Liquid"
          value={<Money paise={42589000} />}
          delta={<Chip variant="neutral">₹1,20,000 in hand</Chip>}
          subLine="Bank & cash"
          variant="light"
        />
        <StatCard
          label="Monthly Inflow"
          value={<Money paise={18500000} colorize="green" />}
          delta={<Chip variant="success">On track</Chip>}
          subLine="₹1,85,000 received"
          variant="light"
        />
        <StatCard
          label="I Owe"
          value={<Money paise={1898500} colorize="red" />}
          delta={<Chip variant="danger">2 due soon</Chip>}
          subLine="Total payables"
          variant="light"
        />
      </StatRow>

      {/* ── 3. Segmented Tabs ── */}
      <SegmentedTabs tabs={tabs} activeId={activeTab} onChange={setActiveTab} />

      {/* ── 4. SectionCard with ListRows & Form Fields ── */}
      <div className={styles.grid2Cols}>
        {/* Section 1: Recent Activity & ListRows */}
        <SectionCard
          title="Recent Activity"
          subtitle="Interactive rows with leading disc & trailing money"
          action={{ label: 'View all', onClick: () => setActiveTab('all') }}
        >
          <div className={styles.listWrapper}>
            <ListRow
              icon={<ShoppingBag size={18} />}
              title="Whole Foods Market"
              subtitle="Groceries · HDFC Salary"
              trailing={<Money paise={-425000} colorize="charcoal" />}
              showChevron
              onClick={() => alert('Clicked Whole Foods')}
            />
            <ListRow
              icon={<ArrowUpRight size={18} color="var(--color-green)" />}
              title="Freelance Design Invoice"
              subtitle="Consulting · ICICI Bank"
              trailing={<Money paise={8500000} colorize="green" showSign />}
              showChevron
              onClick={() => alert('Clicked Invoice')}
            />
            <ListRow
              icon={<Coffee size={18} />}
              title="Blue Tokai Coffee"
              subtitle="Dining · UPI Wallet"
              trailing={<Money paise={-38000} colorize="charcoal" />}
              showChevron
              onClick={() => alert('Clicked Coffee')}
            />
            <ListRow
              icon={<Wallet size={18} />}
              title="Self Transfer to Emergency Fund"
              subtitle="Transfer · Bank to Bank"
              trailing={<Money paise={2500000} />}
              showChevron
              onClick={() => alert('Clicked Transfer')}
            />
          </div>
        </SectionCard>

        {/* Section 2: Form Field Primitives */}
        <SectionCard
          title="Field Primitives"
          subtitle="Form controls with tabular numerals and clean inputs"
        >
          <div className={styles.formGrid}>
            <div className={styles.fullCol}>
              <AmountField
                label="Transaction Amount"
                value={amountVal}
                onChange={setAmountVal}
                helperText="Indian rupee grouping with paise"
              />
            </div>

            <TextField
              label="Description / Note"
              value={textVal}
              onChange={(e) => setTextVal(e.target.value)}
              placeholder="e.g. Grocery store run"
            />

            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={selectOptions}
              onCreateNew={() => alert('Action: Create New Category Modal')}
            />

            <DateField
              label="Date"
              value={dateVal}
              onChange={(e) => setDateVal(e.target.value)}
            />

            <TimeField
              label="Time"
              value={timeVal}
              onChange={(e) => setTimeVal(e.target.value)}
            />
          </div>
        </SectionCard>
      </div>

      {/* ── 5. EmptyState & Chips Gallery ── */}
      <div className={styles.grid2Cols}>
        <SectionCard title="Empty State Pattern" subtitle="Calm, focused, with single primary action">
          <EmptyState
            icon={<Inbox size={22} />}
            title="No Pending To-Dos"
            text="You have completed all scheduled items for today. Great job keeping your momentum!"
            action={{ label: '+ Add a new to-do', onClick: () => alert('New to-do created') }}
          />
        </SectionCard>

        <SectionCard title="Chip Variants & Badges" subtitle="Pill status tags with 11px typography">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className={styles.chipRow}>
              <Chip variant="neutral">Neutral Pill</Chip>
              <Chip variant="success">✓ Core Met</Chip>
              <Chip variant="warning">Due Tomorrow</Chip>
              <Chip variant="danger">Overdue 2d</Chip>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-charcoal)' }}>
                Money Typography Scale
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap' }}>
                <Money paise={12345678} size="hero" />
                <Money paise={4589000} size="stat" colorize="green" />
                <Money paise={185000} size="title" />
                <Money paise={-24000} size="body" colorize="red" showSign />
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* ── 6. Drawer / Bottom Sheet ── */}
      <Sheet
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        title="Add Entry"
        description="Desktop opens as a 440px right drawer; mobile opens as a bottom sheet."
        footer={
          <>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => setIsSheetOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.buttonPrimary}
              onClick={() => {
                alert('Saved entry!');
                setIsSheetOpen(false);
              }}
            >
              Save Entry
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AmountField
            label="Amount"
            value={amountVal}
            onChange={setAmountVal}
            placeholder="0.00"
          />
          <TextField
            label="Payee / Note"
            value={textVal}
            onChange={(e) => setTextVal(e.target.value)}
            placeholder="Enter note..."
          />
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={selectOptions}
            onCreateNew={() => alert('Create new category')}
          />
          <DateField
            label="Transaction Date"
            value={dateVal}
            onChange={(e) => setDateVal(e.target.value)}
          />
          <Switch
            label="Mark as Liquid"
            description="Include in available liquid totals"
            checked={switch1}
            onChange={setSwitch1}
          />
        </div>
      </Sheet>
    </PageShell>
  );
}
