import { useRef, useState } from 'react';
import { exportAllData, importAllData, downloadAsFile } from '../logic/backup';
import { db } from '../db';
import { hashPin, isValidPin } from '../logic/pin';
import styles from './Settings.module.css';

export default function SettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  const handleExport = async () => {
    try {
      const json = await exportAllData();
      const date = new Date().toISOString().slice(0, 10);
      downloadAsFile(json, `maay-backup-${date}.json`);
      await db.appSettings.put({ key: 'lastBackupExport', value: new Date().toISOString() });
      setMsg('Backup downloaded');
    } catch {
      setMsg('Export failed');
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await importAllData(text);
      setMsg(`Restored ${count} records`);
    } catch {
      setMsg('Invalid backup file');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleChangePin = async () => {
    if (!isValidPin(pinInput)) {
      setPinMsg('Enter 4-6 digits');
      return;
    }
    const hash = await hashPin(pinInput);
    await db.appSettings.put({ key: 'pinHash', value: hash });
    setPinInput('');
    setPinMsg('PIN updated');
  };

  const handleResetPin = async () => {
    await db.appSettings.delete('pinHash');
    setPinMsg('PIN removed — you will set a new one on next launch');
  };

  return (
    <div className={styles.page}>
      <h1 className={styles.pageTitle}>Settings</h1>

      {/* Backup */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Backup & Restore</h2>
        <div className={styles.btnRow}>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleExport}>
            Export Backup
          </button>
          <button
            className={`${styles.btn} ${styles.btnSecondary}`}
            onClick={() => fileRef.current?.click()}
          >
            Import Backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            className={styles.fileInput}
            onChange={handleImport}
          />
        </div>
        {msg && <div className={styles.message}>{msg}</div>}
      </div>

      {/* PIN */}
      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>PIN Lock</h2>
        <div className={styles.btnRow}>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="New PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            style={{
              padding: 'var(--sp-3) var(--sp-4)',
              borderRadius: 'var(--r-md)',
              border: '1px solid var(--color-cream)',
              width: 120,
            }}
          />
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleChangePin}>
            Update PIN
          </button>
          <button className={`${styles.btn} ${styles.btnDanger}`} onClick={handleResetPin}>
            Remove PIN
          </button>
        </div>
        {pinMsg && <div className={styles.message}>{pinMsg}</div>}
      </div>
    </div>
  );
}

