import { formatPaise } from '../logic/money';
import styles from './Dashboard.module.css';

// Placeholder data — will be replaced with live Dexie queries in Stage 6
const PLACEHOLDER = {
  netWorth: 2_50_000_00, // ₹2,50,000
  liquid: 1_80_000_00,
  inHand: 12_500_00,
  online: 1_67_500_00,
  tasksDone: 4,
  tasksTotal: 7,
  streak: 12,
  sleepHours: 7.5,
  sleepCycles: 5,
  overdueTodos: 2,
  upcomingTodos: 3,
  owedToMe: 15_000_00,
  iOwe: 5_000_00,
};

function ProgressRing({ done, total }: { done: number; total: number }) {
  const pct = total === 0 ? 0 : done / total;
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - pct);

  return (
    <svg className={styles.progressRing} viewBox="0 0 56 56">
      <circle
        cx="28" cy="28" r={r}
        fill="none" stroke="var(--color-cream)" strokeWidth="4"
      />
      <circle
        cx="28" cy="28" r={r}
        fill="none" stroke="var(--color-charcoal)" strokeWidth="4"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ transition: 'stroke-dashoffset 0.4s ease' }}
      />
      <text
        x="28" y="30"
        textAnchor="middle"
        fontSize="12"
        fontFamily="var(--font-display)"
        fill="var(--color-charcoal)"
      >
        {done}/{total}
      </text>
    </svg>
  );
}

export default function DashboardPage() {
  const nw = formatPaise(PLACEHOLDER.netWorth);
  const liq = formatPaise(PLACEHOLDER.liquid);
  const hand = formatPaise(PLACEHOLDER.inHand);
  const online = formatPaise(PLACEHOLDER.online);
  const owed = formatPaise(PLACEHOLDER.owedToMe);
  const iowe = formatPaise(PLACEHOLDER.iOwe);

  return (
    <div className={styles.dashboard}>
      <h1 className={styles.pageTitle}>Dashboard</h1>

      {/* Hero: Net Worth */}
      <div className={styles.heroCard}>
        <div className={styles.heroLabel}>Net Worth</div>
        <div className={styles.heroAmount}>
          {nw.whole}
          <span className={styles.heroDim}>{nw.decimal}</span>
        </div>
        <div className={styles.heroInner}>
          <div className={styles.heroSplit}>
            <div className={styles.heroSplitLabel}>Cash in Hand</div>
            <div className={styles.heroSplitAmount}>
              {hand.whole}
              <span className={styles.heroSplitDim}>{hand.decimal}</span>
            </div>
          </div>
          <div className={styles.heroSplit}>
            <div className={styles.heroSplitLabel}>Online</div>
            <div className={styles.heroSplitAmount}>
              {online.whole}
              <span className={styles.heroSplitDim}>{online.decimal}</span>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 'var(--sp-3)', fontSize: 12, opacity: 0.5 }}>
          Liquid: {liq.formatted}
        </div>
      </div>

      {/* Tasks */}
      <div className={styles.widget}>
        <div className={styles.widgetTitle}>Today's Tasks</div>
        <div className={styles.taskRow}>
          <ProgressRing done={PLACEHOLDER.tasksDone} total={PLACEHOLDER.tasksTotal} />
          <div>
            <div style={{ fontSize: 14 }}>
              {PLACEHOLDER.tasksDone} of {PLACEHOLDER.tasksTotal} done
            </div>
            <div className={styles.widgetSub}>
              {PLACEHOLDER.streak} day streak
            </div>
          </div>
        </div>
      </div>

      {/* Sleep */}
      <div className={styles.widget}>
        <div className={styles.widgetTitle}>Last Night</div>
        <div className={styles.widgetBig}>
          {PLACEHOLDER.sleepHours}
          <span className={styles.widgetBigDim}>h</span>
        </div>
        <div className={styles.widgetSub}>
          {PLACEHOLDER.sleepCycles} cycles
        </div>
      </div>

      {/* To-dos */}
      <div className={styles.widget}>
        <div className={styles.widgetTitle}>To-do</div>
        <div style={{ fontSize: 14 }}>
          <span style={{ color: 'var(--color-red)' }}>
            {PLACEHOLDER.overdueTodos} overdue
          </span>
          {' · '}
          {PLACEHOLDER.upcomingTodos} upcoming
        </div>
      </div>

      {/* Owed */}
      <div className={styles.widget}>
        <div className={styles.widgetTitle}>People</div>
        <div style={{ fontSize: 14 }}>
          <span style={{ color: 'var(--color-green)' }}>
            Owed to me: {owed.formatted}
          </span>
        </div>
        <div style={{ fontSize: 14, marginTop: 'var(--sp-2)' }}>
          <span style={{ color: 'var(--color-red)' }}>
            I owe: {iowe.formatted}
          </span>
        </div>
      </div>
    </div>
  );
}

