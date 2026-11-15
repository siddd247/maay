import React from 'react';
import { ChevronLeft } from 'lucide-react';
import styles from './PageHeader.module.css';

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumb?: React.ReactNode;
  onBack?: () => void;
  className?: string;
}

export default function PageHeader({
  title,
  subtitle,
  actions,
  breadcrumb,
  onBack,
  className = '',
}: PageHeaderProps) {
  return (
    <div className={`${styles.headerWrapper} ${className}`}>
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
    </div>
  );
}
