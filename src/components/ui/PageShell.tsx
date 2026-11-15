import React from 'react';
import styles from './PageShell.module.css';

export interface PageShellProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}

export default function PageShell({
  children,
  aside,
  className = '',
  ...rest
}: PageShellProps) {
  if (aside) {
    return (
      <div className={`${styles.shell} ${className}`} {...rest}>
        <div className={styles.withAside}>
          <div className={styles.mainContent}>{children}</div>
          <aside className={styles.asideContent}>{aside}</aside>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.shell} ${className}`} {...rest}>
      {children}
    </div>
  );
}
