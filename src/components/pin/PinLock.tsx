import { useState, useCallback, useEffect, useRef } from 'react';
import { hashPin, isValidPin } from '../../logic/pin';
import { db } from '../../db';
import styles from './PinLock.module.css';

interface PinLockProps {
  onUnlock: () => void;
}

export default function PinLock({ onUnlock }: PinLockProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isSetup, setIsSetup] = useState<boolean | null>(null);
  const [confirmPin, setConfirmPin] = useState<string | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  // Check if PIN exists
  useEffect(() => {
    db.appSettings.get('pinHash').then((setting) => {
      setIsSetup(!!setting);
    });
  }, []);

  const tryVerify = useCallback(async (candidate: string) => {
    if (!isValidPin(candidate)) return;
    const stored = await db.appSettings.get('pinHash');
    if (!stored) return;
    const hash = await hashPin(candidate);
    if (hash === stored.value) {
      onUnlock();
    } else if (candidate.length === 6) {
      setPin('');
      setError('Wrong PIN');
    }
  }, [onUnlock]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (pin.length >= 6) return;
      const next = pin + digit;
      setPin(next);
      setError('');

      if (isSetup && next.length >= 4) {
        tryVerify(next);
      }
    },
    [pin, isSetup, tryVerify],
  );

  const handleBackspace = useCallback(() => {
    setPin((p) => p.slice(0, -1));
    setError('');
  }, []);

  const handleSetup = useCallback(async () => {
    if (!isValidPin(pin)) {
      setError('Enter 4-6 digits');
      return;
    }

    if (confirmPin === null) {
      setConfirmPin(pin);
      setPin('');
      return;
    }

    if (pin !== confirmPin) {
      setError('PINs do not match');
      setConfirmPin(null);
      setPin('');
      return;
    }

    const hash = await hashPin(pin);
    await db.appSettings.put({ key: 'pinHash', value: hash });
    onUnlock();
  }, [pin, confirmPin, onUnlock]);

  // Global physical keyboard listener (0-9, Backspace, Enter)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is inside an input/textarea
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!isSetup) {
          handleSetup();
        } else if (pin.length >= 4) {
          tryVerify(pin);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleDigit, handleBackspace, handleSetup, tryVerify, isSetup, pin]);

  if (isSetup === null) return null; // loading

  const title = isSetup ? 'Maay' : 'Set PIN';
  const subtitle = isSetup
    ? 'Enter your PIN'
    : confirmPin !== null
      ? 'Confirm your PIN'
      : 'Choose a 4-6 digit PIN';

  const maxDots = 6;

  return (
    <div
      className={styles.lockScreen}
      onClick={() => hiddenInputRef.current?.focus()}
      tabIndex={0}
      style={{ outline: 'none' }}
    >
      {/* Hidden input to support virtual mobile numeric keypad if tapped */}
      <input
        ref={hiddenInputRef}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={6}
        value={pin}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
          setPin(digits);
          setError('');
          if (isSetup && digits.length >= 4) {
            tryVerify(digits);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            if (!isSetup) handleSetup();
            else if (pin.length >= 4) tryVerify(pin);
          }
        }}
        style={{
          position: 'absolute',
          opacity: 0,
          pointerEvents: 'none',
          width: 1,
          height: 1,
        }}
      />

      <div className={styles.title}>{title}</div>
      <div className={styles.subtitle}>{subtitle}</div>

      <div className={styles.dots}>
        {Array.from({ length: maxDots }, (_, i) => (
          <div
            key={i}
            className={`${styles.dot} ${i < pin.length ? styles.dotFilled : ''}`}
          />
        ))}
      </div>

      <div className={styles.error}>{error}</div>

      <div className={styles.keypad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            className={styles.key}
            onClick={(e) => {
              e.stopPropagation();
              handleDigit(d);
            }}
          >
            {d}
          </button>
        ))}
        {!isSetup ? (
          <button
            type="button"
            className={`${styles.key} ${styles.keyGhost}`}
            onClick={(e) => {
              e.stopPropagation();
              handleSetup();
            }}
          >
            Done
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          className={styles.key}
          onClick={(e) => {
            e.stopPropagation();
            handleDigit('0');
          }}
        >
          0
        </button>
        <button
          type="button"
          className={`${styles.key} ${styles.keyGhost}`}
          onClick={(e) => {
            e.stopPropagation();
            handleBackspace();
          }}
        >
          ←
        </button>
      </div>

      <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginTop: 'var(--sp-2)' }}>
        Type on keyboard or use keypad
      </div>
    </div>
  );
}
