import React from 'react';
import styles from './StatCard.module.css';

export interface StatRowProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export default function StatRow({ children, className = '', ...rest }: StatRowProps) {
  const count = React.Children.count(children);
  let colClass = styles.colsDefault;
  if (count === 1) colClass = styles.cols1;
  else if (count === 2) colClass = styles.cols2;
  else if (count === 3) colClass = styles.cols3;
  else if (count === 4) colClass = styles.cols4;
  else if (count === 5) colClass = styles.cols5;

  return (
    <div className={`${styles.row} ${colClass} ${className}`} {...rest}>
      {children}
    </div>
  );
}
