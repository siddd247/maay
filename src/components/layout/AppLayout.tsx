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

  return (
    <div className={styles.appContainer}>
      {/* ── Fixed-width Sidebar (clamp 220-260px) ── */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          {/* Brand Row */}
          <div className={styles.brandRow}>
            <div className={styles.brandLeft} onClick={() => navigate('/')}>
              <div className={styles.brandIconDisc}>
                <Sparkles size={18} strokeWidth={1.5} color="var(--color-charcoal)" />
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

        {/* ── Profile Block at Bottom (clean, no payflow profile card) ── */}
        <div className={styles.sidebarFooter}>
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

      {/* ── Main Content Shell fills rest with min-width: 0 ── */}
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
