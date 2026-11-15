import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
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
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={`${styles.content} ${className}`} aria-describedby={description ? undefined : undefined}>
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
