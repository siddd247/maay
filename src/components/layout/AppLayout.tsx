import { NavLink, Outlet, useLocation } from 'react-router';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: '⌘' },
  { to: '/ledger', label: 'Ledger', icon: '₹' },
  { to: '/tasks', label: 'Daily Tasks', icon: '✓' },
  { to: '/todos', label: 'To-do', icon: '☐' },
  { to: '/sleep', label: 'Sleep Tracker', icon: '☽' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function AppLayout() {
  const location = useLocation();

  return (
    <div className={styles.appContainer}>
      {/* Desktop Payflow Dark Sidebar */}
      <aside className={styles.sidebar}>
        <div>
          <div className={styles.brandRow}>
            <div className={styles.brandIcon}>✦</div>
            <div className={styles.brandName}>maay</div>
          </div>

          <ul className={styles.navList}>
            {NAV_ITEMS.map(({ to, label, icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
                  }
                >
                  <span className={styles.navIconCircle}>{icon}</span>
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.sidebarFooter}>
          <div className={styles.profileCard}>
            <div className={styles.profileAvatar}>M</div>
            <div className={styles.profileInfo}>
              <span className={styles.profileName}>Personal OS</span>
              <span className={styles.profileSub}>Local & Offline</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content nested in light rounded shell with gentle page entry animation */}
      <main className={styles.contentShell}>
        <div key={location.pathname} className={styles.pageFadeWrapper}>
          <Outlet />
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <nav className={styles.tabBar}>
        {NAV_ITEMS.slice(0, 5).map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `${styles.tabLink} ${isActive ? styles.tabLinkActive : ''}`
            }
          >
            <span className={styles.tabIcon}>{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
