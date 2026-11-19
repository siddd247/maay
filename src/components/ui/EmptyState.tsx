import React from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionSafe, EASINGS, DURATIONS } from '../../lib/motion';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title?: string;
  text?: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  children?: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * EmptyState: fades in with a slight delay (default 180ms)
 * so it never flashes before data loads from IndexedDB.
 */
export default function EmptyState({
  icon,
  title,
  text,
  action,
  children,
  className = '',
  delay = 0.18,
}: EmptyStateProps) {
  const shouldReduce = useReducedMotionSafe();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{
        delay: shouldReduce ? 0 : delay,
        duration: DURATIONS.base,
        ease: EASINGS.standard,
      }}
      className={`${styles.wrapper} ${className}`}
    >
      {icon && <div className={styles.iconDisc}>{icon}</div>}
      {(title || text) && (
        <div className={styles.contentCol}>
          {title && <h4 className={styles.title}>{title}</h4>}
          {text && <p className={styles.text}>{text}</p>}
        </div>
      )}
      {children}
      {action &&
        (action.href ? (
          <a href={action.href} className={styles.actionBtn}>
            {action.label}
          </a>
        ) : (
          <button type="button" className={styles.actionBtn} onClick={action.onClick}>
            {action.label}
          </button>
        ))}
    </motion.div>
  );
}
