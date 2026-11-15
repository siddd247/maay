import React from 'react';
import styles from './Chip.module.css';

export interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'neutral' | 'success' | 'warning' | 'danger';
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export default function Chip({
  variant = 'neutral',
  children,
  icon,
  className = '',
  ...rest
}: ChipProps) {
  return (
    <span className={`${styles.chip} ${styles[variant]} ${className}`} {...rest}>
      {icon && <span className={styles.icon}>{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
