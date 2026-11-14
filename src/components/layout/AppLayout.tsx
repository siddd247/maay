import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { exportAllData, downloadAsFile } from '../../logic/backup';
import styles from './AppLayout.module.css';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: '⌂' },
  { to: '/ledger', label: 'Ledger & Cards', icon: '💳' },
  { to: '/tasks', label: 'Daily Tasks', icon: '✓' },
  { to: '/todos', label: 'To-do List', icon: '☐' },
  { to: '/sleep', label: 'Sleep Tracker', icon: '☽' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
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
      setTimeout(() => setExporting(false), 1000);
    }
  };

  return (
    <div className={styles.appContainer}>
      {/* Desktop Payflow Dark Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          <div className={styles.brandRow}>
            <div className={styles.brandLeft}>
              <div className={styles.brandIcon}>✦</div>
              <div className={styles.brandName}>maay</div>
            </div>
            <button className={styles.menuToggleBtn} aria-label="Menu">
              <span className={styles.hamburgerBar}></span>
              <span className={styles.hamburgerBar}></span>
            </button>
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
                  <span className={styles.navLabel}>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>

          <button
            className={styles.addSectionBtn}
            onClick={() => navigate('/ledger')}
          >
            <span style={{ fontSize: 13 }}>⊞</span> Add a section
          </button>
        </div>

        <div className={styles.sidebarFooter}>
          {/* Payflow "Complete Profile" White Widget -> Weekly Backup Status */}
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
                    strokeDasharray="80, 100"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className={styles.progressText}>80%</span>
              </div>
              <div className={styles.vaultInfo}>
                <div className={styles.vaultTitle}>Weekly Backup</div>
                <div className={styles.vaultSub}>Export offline copy to keep records safe</div>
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
          <div className={styles.profileCard} onClick={() => navigate('/settings')}>
            <div className={styles.profileAvatar}>M</div>
            <div className={styles.profileInfo}>
              <span className={styles.profileName}>Personal OS</span>
              <span className={styles.profileSub}>Local · Offline-first</span>
            </div>
            <span className={styles.profileGear}>⚙</span>
          </div>
        </div>
      </aside>

      {/* Main Content nested in silky off-white rounded shell */}
      <main className={styles.contentShell}>
        <div key={location.pathname} className={styles.pageFadeWrapper}>
          <Outlet />
        </div>
      </main>

      {/* Mobile Tab Bar with tactile haptic press */}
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
