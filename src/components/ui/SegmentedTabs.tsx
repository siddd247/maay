import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotionSafe, SPRINGS } from '../../lib/motion';
import styles from './SegmentedTabs.module.css';

export interface TabItem {
  id: string;
  label: string;
  count?: number | string;
}

export interface SegmentedTabsProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export default function SegmentedTabs({
  tabs,
  activeId,
  onChange,
  className = '',
}: SegmentedTabsProps) {
  const shouldReduceMotion = useReducedMotionSafe();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIndex = (index + 1) % tabs.length;
      onChange(tabs[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIndex = (index - 1 + tabs.length) % tabs.length;
      onChange(tabs[prevIndex].id);
      tabRefs.current[prevIndex]?.focus();
    }
  };

  return (
    <div className={`${styles.trackWrapper} ${className}`}>
      <div className={styles.track} role="tablist">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(el) => { tabRefs.current[idx] = el; }}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              type="button"
              className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
              onClick={() => onChange(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              {isActive && (
                <motion.div
                  layoutId="segmentedTabActiveThumb"
                  className={styles.slidingThumb}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : SPRINGS.spring
                  }
                  style={{ inset: 4 }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={styles.badge} style={{ position: 'relative', zIndex: 1 }}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
