import React from 'react';
import styles from './StatCard.module.css';

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: string;
  value: React.ReactNode;
  delta?: React.ReactNode;
  subLine?: React.ReactNode;
  variant?: 'light' | 'dark';
  className?: string;
}

export default function StatCard({
  label,
  value,
  delta,
  subLine,
  variant = 'light',
  className = '',
  ...rest
}: StatCardProps) {
  return (
    <div
      className={`${styles.card} ${styles[variant]} ${className}`}
      {...rest}
    >
      <div className={styles.topRow}>
        <span className={styles.label}>{label}</span>
        {delta && <div className={styles.delta}>{delta}</div>}
      </div>

      <div className={styles.valueRow}>
        <div className={styles.value}>{value}</div>
      </div>

      {subLine && <div className={styles.subLine}>{subLine}</div>}
    </div>
  );
}
