import React from 'react';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  className?: string;
}

export default function EmptyState({
  icon,
  title,
  text,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`${styles.wrapper} ${className}`}>
      <div className={styles.iconDisc}>{icon}</div>
      <div className={styles.contentCol}>
        <h4 className={styles.title}>{title}</h4>
        <p className={styles.text}>{text}</p>
      </div>
      {action && (
        action.href ? (
          <a href={action.href} className={styles.actionBtn}>
            {action.label}
          </a>
        ) : (
          <button type="button" className={styles.actionBtn} onClick={action.onClick}>
            {action.label}
          </button>
        )
      )}
    </div>
  );
}
