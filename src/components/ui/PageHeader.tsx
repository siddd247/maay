import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { useReducedMotionSafe } from '../../lib/motion';
import styles from './PageHeader.module.css';

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  onBack?: () => void;
  className?: string;
}

/**
 * PageHeader: Large serif title header with subtle scroll parallax
 * (Fades and shifts up 6-8px as the user scrolls past)
 */
export default function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumb,
  onBack,
  className = '',
}: PageHeaderProps) {
  const shouldReduce = useReducedMotionSafe();
  const headerRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll();

  const y = useTransform(scrollY, [0, 90], [0, shouldReduce ? 0 : -8]);
  const opacity = useTransform(scrollY, [0, 110], [1, shouldReduce ? 1 : 0.88]);

  return (
    <motion.div
      ref={headerRef}
      style={{ y, opacity }}
      className={`${styles.headerWrapper} ${className}`}
    >
      {(onBack || breadcrumb) && (
        <div className={styles.topRow}>
          {onBack && (
            <button
              type="button"
              className={styles.backBtn}
              onClick={onBack}
              aria-label="Go back"
            >
              <ChevronLeft size={18} strokeWidth={2} />
            </button>
          )}
          {breadcrumb && <div className={styles.breadcrumb}>{breadcrumb}</div>}
        </div>
      )}

      <div className={styles.mainRow}>
        <div className={styles.titleCol}>
          <h1 className={styles.title} title={title}>
            {title}
          </h1>
          {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
        </div>

        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </motion.div>
  );
}
