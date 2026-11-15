import React from 'react';
import { ChevronRight } from 'lucide-react';
import styles from './ListRow.module.css';

export interface ListRowProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  showChevron?: boolean;
  onClick?: () => void;
  className?: string;
}

export default function ListRow({
  icon,
  title,
  subtitle,
  trailing,
  showChevron = false,
  onClick,
  className = '',
  ...rest
}: ListRowProps) {
  const isClickable = Boolean(onClick);

  return (
    <div
      className={`${styles.row} ${isClickable ? styles.clickable : ''} ${className}`}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } } : undefined}
      {...rest}
    >
      {icon && <div className={styles.iconDisc}>{icon}</div>}

      <div className={styles.mainCol}>
        <span className={styles.title}>{title}</span>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </div>

      {(trailing || showChevron) && (
        <div className={styles.trailing}>
          {trailing}
          {showChevron && <ChevronRight size={16} strokeWidth={1.5} className={styles.chevron} />}
        </div>
      )}
    </div>
  );
}
