import React from 'react';
import { formatPaise } from '../../logic/money';
import styles from './Money.module.css';

export interface MoneyProps extends React.HTMLAttributes<HTMLSpanElement> {
  paise: number;
  showSign?: boolean;
  colorize?: boolean | 'green' | 'red' | 'charcoal' | 'muted';
  size?: 'hero' | 'stat' | 'title' | 'body' | 'caption';
  className?: string;
}

export default function Money({
  paise,
  showSign = false,
  colorize = false,
  size = 'body',
  className = '',
  ...rest
}: MoneyProps) {
  const { whole, decimal } = formatPaise(paise);

  let displayWhole = whole;
  if (showSign && paise > 0) {
    // formatPaise already adds "-" for negative paise, so only add "+" for positive
    displayWhole = `+${whole}`;
  }

  let colorClass = '';
  if (colorize === true) {
    if (paise > 0) colorClass = styles.green;
    else if (paise < 0) colorClass = styles.red;
    else colorClass = styles.charcoal;
  } else if (typeof colorize === 'string') {
    colorClass = styles[colorize] || '';
  }

  const sizeClass = styles[size] || styles.body;

  return (
    <span className={`${styles.money} ${sizeClass} ${colorClass} ${className}`} {...rest}>
      <span className={styles.whole}>{displayWhole}</span>
      <span className={styles.decimal}>{decimal}</span>
    </span>
  );
}
