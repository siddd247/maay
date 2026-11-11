import { NavLink, Outlet } from 'react-router';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: '⌂' },
  { to: '/ledger', label: 'Ledger', icon: '₹' },
  { to: '/tasks', label: 'Tasks', icon: '✓' },
  { to: '/todos', label: 'To-do', icon: '☐' },
  { to: '/sleep', label: 'Sleep', icon: '☽' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function AppLayout() {
  return (
    <>
      {/* Desktop Sidebar */}
      <nav className={styles.sidebar}>
        <div className={styles.logo}>Maay</div>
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
                <span className={styles.navIcon}>{icon}</span>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Main Content */}
      <main className={styles.main}>
        <Outlet />
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className={styles.tabBar}>
        {NAV_ITEMS.slice(0, 3).map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `${styles.tabLink} ${isActive ? styles.tabLinkActive : ''}`
            }
          >
            <span className={styles.tabIcon}>{icon}</span>
            {label}
          </NavLink>
        ))}
        <button className={styles.actionButton} aria-label="Quick add">
          +
        </button>
        {NAV_ITEMS.slice(3, 6).map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `${styles.tabLink} ${isActive ? styles.tabLinkActive : ''}`
            }
          >
            <span className={styles.tabIcon}>{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}

