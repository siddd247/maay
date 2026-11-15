import React from 'react';
import styles from './PageShell.module.css';

export interface PageShellProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  header?: React.ReactNode;
  top?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}

export default function PageShell({
  children,
  header,
  top,
  aside,
  className = '',
  ...rest
}: PageShellProps) {
  return (
    <div className={`${styles.shell} ${className}`} {...rest}>
      {header}
      {top}
      {aside ? (
        <div className={styles.withAside}>
          <div className={styles.mainContent}>{children}</div>
          <aside className={styles.asideContent}>{aside}</aside>
        </div>
      ) : (
        children
      )}
    </div>
  );
}
