import { useState, useCallback } from 'react';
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

  // Check if PIN exists
  useState(() => {
    db.appSettings.get('pinHash').then((setting) => {
      setIsSetup(!!setting);
    });
  });

  const handleDigit = useCallback(
    (digit: string) => {
      if (pin.length >= 6) return;
      const next = pin + digit;
      setPin(next);
      setError('');

      if (isSetup && next.length >= 4) {
        // Try to verify on each digit from 4-6
        tryVerify(next);
      }
    },
    [pin, isSetup, confirmPin],
  );

  const tryVerify = async (candidate: string) => {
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
  };

  const handleBackspace = useCallback(() => {
    setPin((p) => p.slice(0, -1));
    setError('');
  }, []);

  const handleSetup = async () => {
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
  };

  if (isSetup === null) return null; // loading

  const title = isSetup ? 'Maay' : 'Set PIN';
  const subtitle = isSetup
    ? 'Enter your PIN'
    : confirmPin !== null
      ? 'Confirm your PIN'
      : 'Choose a 4-6 digit PIN';

  const maxDots = 6;

  return (
    <div className={styles.lockScreen}>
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
            className={styles.key}
            onClick={() => handleDigit(d)}
          >
            {d}
          </button>
        ))}
        {!isSetup ? (
          <button
            className={`${styles.key} ${styles.keyGhost}`}
            onClick={handleSetup}
          >
            Done
          </button>
        ) : (
          <div />
        )}
        <button
          className={styles.key}
          onClick={() => handleDigit('0')}
        >
          0
        </button>
        <button
          className={`${styles.key} ${styles.keyGhost}`}
          onClick={handleBackspace}
        >
          ←
        </button>
      </div>
    </div>
  );
}

