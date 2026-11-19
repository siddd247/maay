import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useReducedMotionSafe, SPRINGS, DURATIONS, EASINGS } from '../../lib/motion';
import styles from './Sheet.module.css';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export default function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className = '',
}: SheetProps) {
  const shouldReduce = useReducedMotionSafe();
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className={styles.overlay}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: DURATIONS.fast, ease: EASINGS.standard }}
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              aria-describedby={description ? undefined : undefined}
            >
              <motion.div
                className={`${styles.content} ${className}`}
                initial={
                  shouldReduce
                    ? { opacity: 0 }
                    : isMobile
                    ? { y: '100%' }
                    : { opacity: 0, x: 24 }
                }
                animate={
                  shouldReduce
                    ? { opacity: 1 }
                    : isMobile
                    ? { y: 0 }
                    : { opacity: 1, x: 0 }
                }
                exit={
                  shouldReduce
                    ? { opacity: 0 }
                    : isMobile
                    ? { y: '100%' }
                    : { opacity: 0, x: 24 }
                }
                transition={
                  isMobile
                    ? SPRINGS.sheet
                    : { duration: DURATIONS.base, ease: EASINGS.standard }
                }
                drag={isMobile && !shouldReduce ? 'y' : false}
                dragConstraints={{ top: 0 }}
                dragElastic={{ top: 0, bottom: 0.4 }}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 100 || info.velocity.y > 400) {
                    onOpenChange(false);
                  }
                }}
              >
                <div className={styles.dragHandle} />

                {(title || description) && (
                  <div className={styles.header}>
                    <div className={styles.headerTitleCol}>
                      {title && <Dialog.Title className={styles.title}>{title}</Dialog.Title>}
                      {description && (
                        <Dialog.Description className={styles.description}>
                          {description}
                        </Dialog.Description>
                      )}
                    </div>
                    <Dialog.Close asChild>
                      <button type="button" className={styles.closeBtn} aria-label="Close">
                        <X size={15} strokeWidth={2} />
                      </button>
                    </Dialog.Close>
                  </div>
                )}

                <div className={styles.body}>{children}</div>

                {footer && <div className={styles.footer}>{footer}</div>}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
