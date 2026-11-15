import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router';
import { Check, Clock, CreditCard, CheckSquare, Moon, Download, Bell } from 'lucide-react';
import styles from './NotificationsPopover.module.css';

export interface NotificationItem {
  id: string;
  title: string;
  subtitle: string;
  time: string;
  type: 'todo' | 'payment' | 'task' | 'sleep' | 'backup';
  link: string;
  timestamp: string; // ISO
}

interface NotificationsPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  items: NotificationItem[];
  onMarkAllAsRead: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export default function NotificationsPopover({
  isOpen,
  onClose,
  items,
  onMarkAllAsRead,
  triggerRef,
}: NotificationsPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Focus trap & Escape key
  useEffect(() => {
    if (!isOpen) return;

    // Focus popover container
    popoverRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        triggerRef.current?.focus();
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose, triggerRef]);

  const handleItemClick = (link: string) => {
    onClose();
    navigate(link);
    triggerRef.current?.focus();
  };

  const getItemIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'todo':
        return <Clock size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
      case 'payment':
        return <CreditCard size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
      case 'task':
        return <CheckSquare size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
      case 'sleep':
        return <Moon size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
      case 'backup':
        return <Download size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
      default:
        return <Bell size={15} strokeWidth={1.5} color="var(--color-charcoal)" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={popoverRef}
          tabIndex={-1}
          role="dialog"
          aria-label="Notifications"
          className={styles.popover}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.15, ease: [0.19, 1, 0.22, 1] }}
        >
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.titleRow}>
              <h3 className={styles.headerTitle}>Notifications</h3>
              {items.length > 0 && (
                <span className={styles.badgeCount}>{items.length}</span>
              )}
            </div>
            {items.length > 0 && (
              <button
                className={styles.markReadBtn}
                onClick={onMarkAllAsRead}
              >
                Mark all as read
              </button>
            )}
          </div>

          {/* List or Empty State */}
          <div className={styles.content}>
            {items.length > 0 ? (
              <div className={styles.itemList}>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={styles.itemRow}
                    onClick={() => handleItemClick(item.link)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleItemClick(item.link);
                      }
                    }}
                  >
                    <div className={styles.iconDisc}>{getItemIcon(item.type)}</div>
                    <div className={styles.itemInfo}>
                      <span className={styles.itemTitle}>{item.title}</span>
                      <span className={styles.itemSub}>{item.subtitle}</span>
                    </div>
                    <span className={styles.itemTime}>{item.time}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.emptyState}>
                <div className={styles.emptyIconDisc}>
                  <Check size={20} strokeWidth={2} color="var(--color-green)" />
                </div>
                <span className={styles.emptyTitle}>You're all caught up</span>
                <span className={styles.emptySub}>No pending alerts or due actions</span>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

