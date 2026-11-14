import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LayoutDashboard,
  CreditCard,
  CheckSquare,
  ListTodo,
  Moon,
  Calendar,
  Settings,
  Sparkles,
  Menu,
  Plus,
} from 'lucide-react';
import { exportAllData, downloadAsFile } from '../../logic/backup';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/ledger', label: 'Ledger', Icon: CreditCard },
  { to: '/tasks', label: 'Daily Tasks', Icon: CheckSquare },
  { to: '/todos', label: 'To-do', Icon: ListTodo },
  { to: '/sleep', label: 'Sleep Tracker', Icon: Moon },
  { to: '/calendar', label: 'Calendar', Icon: Calendar },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [exporting, setExporting] = useState(false);

  const handleQuickBackup = async () => {
    try {
      setExporting(true);
      const json = await exportAllData();
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadAsFile(json, `maay-backup-${dateStr}.json`);
    } catch (e) {
      console.error('Backup error:', e);
    } finally {
      setTimeout(() => setExporting(false), 800);
    }
  };

  return (
    <div className={styles.appContainer}>
      {/* ── Inner Rounded Sidebar with Subtle Warm Gradient (#2A2724 to #36312D) ── */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          {/* Brand Row */}
          <div className={styles.brandRow}>
            <div className={styles.brandLeft} onClick={() => navigate('/')}>
              <div className={styles.brandIconDisc}>
                <Sparkles size={20} strokeWidth={1.5} color="var(--color-charcoal)" />
              </div>
              <span className={styles.brandName}>maay</span>
            </div>
            <button className={styles.menuToggleBtn} aria-label="Menu">
              <Menu size={18} strokeWidth={1.5} />
            </button>
          </div>

          {/* Nav List with 40px Circular Icon Discs */}
          <ul className={styles.navList}>
            {NAV_ITEMS.map(({ to, label, Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                  }
                >
                  <div className={styles.navIconDisc}>
                    <Icon size={18} strokeWidth={1.5} />
                  </div>
                  <span className={styles.navLabel}>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          {/* Dashed "Add a section" Button */}
          <button
            className={styles.addSectionBtn}
            onClick={() => navigate('/ledger')}
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>Add a section</span>
          </button>
        </div>

        {/* ── Profile Block at Bottom ── */}
        <div className={styles.sidebarFooter}>
          {/* Payflow Complete Profile / Vault Card */}
          <div className={styles.vaultCard}>
            <div className={styles.vaultTopRow}>
              <div className={styles.progressCircleWrapper}>
                <svg className={styles.progressRing} viewBox="0 0 36 36">
                  <path
                    className={styles.circleBg}
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className={styles.circleProgress}
                    strokeDasharray="40, 100"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className={styles.progressText}>40%</span>
              </div>
              <div className={styles.vaultInfo}>
                <div className={styles.vaultTitle}>Complete profile</div>
                <div className={styles.vaultSub}>Export backup to keep all records safe</div>
              </div>
            </div>

            <button
              className={styles.vaultActionBtn}
              onClick={handleQuickBackup}
              disabled={exporting}
            >
              {exporting ? 'Exporting...' : 'Export backup'}
            </button>
          </div>

          {/* User Profile Pill */}
          <div className={styles.profileRow} onClick={() => navigate('/settings')}>
            <div className={styles.profileAvatar}>M</div>
            <div className={styles.profileDetails}>
              <span className={styles.profileName}>Personal OS</span>
              <span className={styles.profileSub}>Local & Offline</span>
            </div>
            <Settings size={16} strokeWidth={1.5} className={styles.profileGear} />
          </div>
        </div>
      </aside>

      {/* ── Main Content Shell with Framer Motion Page Transition ── */}
      <main className={styles.contentShell}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
            className={styles.pageMotionWrapper}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* ── Mobile Responsive Bottom Tab Bar ── */}
      <nav className={styles.tabBar}>
        {NAV_ITEMS.slice(0, 5).map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `${styles.tabLink} ${isActive ? styles.tabLinkActive : ''}`
            }
          >
            <Icon size={20} strokeWidth={1.5} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
