import React from 'react';
import styles from './SectionCard.module.css';

export interface SectionCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  subtitle?: React.ReactNode;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  children: React.ReactNode;
  className?: string;
}

export default function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = '',
  ...rest
}: SectionCardProps) {
  return (
    <div className={`${styles.card} ${className}`} {...rest}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h3 className={styles.title}>{title}</h3>
          {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
        </div>

        {action && (
          <div className={styles.action}>
            {action.href ? (
              <a href={action.href} className={styles.actionLink}>
                {action.label}
              </a>
            ) : (
              <button
                type="button"
                className={styles.actionLink}
                onClick={action.onClick}
              >
                {action.label}
              </button>
            )}
          </div>
        )}
      </div>

      <div className={styles.body}>{children}</div>
    </div>
  );
}
