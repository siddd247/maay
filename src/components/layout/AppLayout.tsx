import React, { Suspense, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  useSpring,
  LazyMotion,
  domAnimation,
  type MotionValue,
} from 'framer-motion';
import {
  LayoutDashboard,
  CreditCard,
  CheckSquare,
  ListTodo,
  Moon,
  Calendar,
  Settings,
  Sparkles,
} from 'lucide-react';
import PageSkeletonFallback from '../ui/PageSkeletonFallback';
import { useReducedMotionSafe, ScrollContainerContext, SPRINGS, DURATIONS, EASINGS } from '../../lib/motion';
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

/**
 * DockNavItem: Framer-style dock hover magnification on sidebar items
 * Neighbors scale by distance with a spring. Layout and hit areas stay stable.
 */
function DockNavItem({
  to,
  label,
  Icon,
  mouseY,
  shouldReduce,
}: {
  to: string;
  label: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  mouseY: MotionValue<number>;
  shouldReduce: boolean;
}) {
  const itemRef = useRef<HTMLAnchorElement>(null);

  const distance = useTransform(mouseY, (val) => {
    const bounds = itemRef.current?.getBoundingClientRect();
    if (!bounds || val === Infinity) return Infinity;
    return val - bounds.top - bounds.height / 2;
  });

  const scale = useTransform(distance, [-70, 0, 70], [1, 1.18, 1]);
  const springScale = useSpring(scale, SPRINGS.dock);

  return (
    <li>
      <NavLink
        ref={itemRef}
        to={to}
        end={to === '/'}
        className={({ isActive }) =>
          `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.div
                layoutId="sidebar-active-indicator"
                className={styles.navActiveIndicator}
                transition={SPRINGS.spring}
              />
            )}
            <motion.div
              className={styles.navIconDisc}
              style={{ scale: shouldReduce ? 1 : springScale }}
            >
              <Icon size={18} strokeWidth={1.5} />
            </motion.div>
            <span className={styles.navLabel}>{label}</span>
          </>
        )}
      </NavLink>
    </li>
  );
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotionSafe();

  const mouseY = useMotionValue(Infinity);
  const contentShellRef = useRef<HTMLElement>(null);
  const scrollPositions = useRef<Record<string, number>>({});

  // Preserve scroll position per route
  useEffect(() => {
    const currentPath = location.pathname;
    const shell = contentShellRef.current;
    if (!shell) return;

    // Restore saved scroll position
    const saved = scrollPositions.current[currentPath] || 0;
    shell.scrollTop = saved;

    const handleScroll = () => {
      scrollPositions.current[currentPath] = shell.scrollTop;
    };

    shell.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      shell.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname]);

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const pageVariants = {
    initial: shouldReduceMotion
      ? { opacity: 0 }
      : isMobile
      ? { opacity: 0, x: 16 }
      : { opacity: 0, y: 8 },
    animate: {
      opacity: 1,
      x: 0,
      y: 0,
      transition: {
        duration: DURATIONS.base,
        ease: EASINGS.standard,
      },
    },
    exit: shouldReduceMotion
      ? { opacity: 0, transition: { duration: 0.12 } }
      : isMobile
      ? { opacity: 0, x: -16, transition: { duration: 0.12 } }
      : { opacity: 0, transition: { duration: 0.12 } },
  };

  return (
    <LazyMotion features={domAnimation}>
      <div className={styles.appContainer}>
        {/* ── Fixed-width Sidebar (clamp 220-260px) ── */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarTop}>
            {/* Brand Row */}
            <div className={styles.brandRow}>
              <div className={styles.brandLeft} onClick={() => navigate('/')}>
                <div className={styles.brandIconDisc}>
                  <Sparkles size={18} strokeWidth={1.5} color="#E9E3D8" />
                </div>
                <span className={styles.brandName}>maay</span>
              </div>
            </div>

            {/* Nav List with Dock hover magnification enclosed in inner darker rounded panel */}
            <div className={styles.sidebarNavPanel}>
              <ul
                className={styles.navList}
                onMouseMove={(e) => mouseY.set(e.clientY)}
                onMouseLeave={() => mouseY.set(Infinity)}
              >
                {NAV_ITEMS.map(({ to, label, Icon }) => (
                  <DockNavItem
                    key={to}
                    to={to}
                    label={label}
                    Icon={Icon}
                    mouseY={mouseY}
                    shouldReduce={shouldReduceMotion}
                  />
                ))}
              </ul>
            </div>
          </div>

          {/* ── Profile Block at Bottom ── */}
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
        <main className={styles.contentShell} ref={contentShellRef}>
          <ScrollContainerContext.Provider value={contentShellRef}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                variants={pageVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className={styles.pageMotionWrapper}
              >
                <Suspense fallback={<PageSkeletonFallback />}>
                  <Outlet />
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </ScrollContainerContext.Provider>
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
    </LazyMotion>
  );
}
