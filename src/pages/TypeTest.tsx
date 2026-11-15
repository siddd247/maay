import React from 'react';
import styles from './TypeTest.module.css';

interface FontCandidate {
  id: string;
  name: string;
  family: string;
  notes: string;
}

const FONTS: FontCandidate[] = [
  {
    id: 'hanken-grotesk',
    name: 'Hanken Grotesk',
    family: "'Hanken Grotesk', sans-serif",
    notes: 'Geometric neo-grotesque. Flat-top 1, closed 4, native ₹ support.',
  },
  {
    id: 'instrument-sans',
    name: 'Instrument Sans',
    family: "'Instrument Sans', sans-serif",
    notes: 'Modern grotesque designed for screens. Open 4, curved 1, native ₹ support.',
  },
  {
    id: 'geist-sans',
    name: 'Geist Sans',
    family: "'Geist Sans', 'Geist', sans-serif",
    notes: 'Technical Vercel font. Flat-top 1, closed 4, fallback ₹ support.',
  },
  {
    id: 'dm-sans',
    name: 'DM Sans',
    family: "'DM Sans', sans-serif",
    notes: 'Geometric sans with rounded lowercase. Open 4, flat-top 1, native ₹ support.',
  },
  {
    id: 'figtree',
    name: 'Figtree',
    family: "'Figtree', sans-serif",
    notes: 'Friendly geometric sans with curved terminals. Open 4, curved 1, native ₹ support.',
  },
];

const SAMPLE_AMOUNTS = [
  { label: 'Salary deposit', amount: '₹1,24,500.00' },
  { label: 'Available funds', amount: '₹18,248.44' },
  { label: 'Grocery spend', amount: '₹3,410.50' },
  { label: 'UPI payment', amount: '₹850.00' },
  { label: 'Total Net Worth', amount: '₹98,248.12' },
];

export default function TypeTest() {
  return (
    <div className={styles.pageContainer}>
      <header className={styles.header}>
        <h1 className={styles.pageTitle}>Typography Comparison Test (/type-test)</h1>
        <p className={styles.pageDesc}>
          Testing 5 self-hosted font families across three typography roles: Digit (balances & amounts), Main (titles & headings), and Sub (subtitles & helper text).
        </p>
      </header>

      <div className={styles.grid}>
        {FONTS.map((f) => {
          const fontVars = {
            '--font-digit': f.family,
            '--font-title': f.family,
            '--font-sub': f.family,
          } as React.CSSProperties;

          return (
            <div key={f.id} className={styles.card} style={fontVars}>
              <div className={styles.cardHeader}>
                <span className={styles.fontName}>{f.name}</span>
                <span className={styles.fontBadge}>Self-hosted</span>
              </div>

              {/* Balance card section using Digit, Main, and Sub roles */}
              <div className={styles.balanceBlock}>
                <h2 className={styles.cardTitle}>Total Balance</h2>
                <span className={styles.cardSubtitle}>Available for use</span>
                <div className={styles.balanceAmount}>
                  ₹18,248<span className={styles.dimDecimals}>.44</span>
                </div>
              </div>

              {/* Second title test as requested */}
              <div className={styles.sectionBlock}>
                <h3 className={styles.sectionTitle}>Today's Routine</h3>
                <span className={styles.sectionSubtitle}>Available for use</span>
              </div>

              {/* 5-row amount column for tabular alignment check */}
              <div className={styles.amountTable}>
                {SAMPLE_AMOUNTS.map((row, idx) => {
                  const parts = row.amount.split('.');
                  return (
                    <div key={idx} className={styles.amountTableRow}>
                      <span className={styles.rowLabel}>{row.label}</span>
                      <span className={styles.rowValue}>
                        {parts[0]}
                        {parts[1] && <span className={styles.dimDecimals}>.{parts[1]}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Digit shape inspection: 0-9 & ₹ */}
              <div className={styles.sampleGlyphs}>
                <span className={styles.glyphsLabel}>Digit Shapes & Rupee (tnum)</span>
                <div className={styles.glyphsRow}>
                  <span>0</span>
                  <span>1</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5</span>
                  <span>6</span>
                  <span>7</span>
                  <span>8</span>
                  <span>9</span>
                  <span>₹</span>
                </div>
              </div>

              <div className={styles.specsList}>
                <div className={styles.specItem}>
                  <span>Description:</span>
                  <strong>{f.notes}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
