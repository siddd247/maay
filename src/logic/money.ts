/**
 * Format paise (integer) as INR with Indian grouping.
 * Example: 12345678 → "₹1,23,456.78"
 * The decimal part gets dimmed via CSS.
 */
export function formatPaise(paise: number): { whole: string; decimal: string; formatted: string } {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;

  const rupeesStr = indianGrouping(rupees);
  const decimalStr = String(p).padStart(2, '0');
  const sign = negative ? '-' : '';

  return {
    whole: `${sign}₹${rupeesStr}`,
    decimal: `.${decimalStr}`,
    formatted: `${sign}₹${rupeesStr}.${decimalStr}`,
  };
}

/**
 * Indian number grouping: first group of 3, then groups of 2.
 * 1234567 → "12,34,567"
 */
function indianGrouping(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;

  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  const groups: string[] = [];

  for (let i = rest.length; i > 0; i -= 2) {
    groups.unshift(rest.slice(Math.max(0, i - 2), i));
  }

  return groups.join(',') + ',' + last3;
}

/**
 * Parse an INR string (user input) into paise.
 * Accepts: "123", "123.45", "1,23,456.78", "₹123"
 * Returns integer paise or null if invalid.
 */
export function parseToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return null;

  const parts = cleaned.split('.');
  const rupees = parseInt(parts[0], 10);
  let p = 0;
  if (parts[1]) {
    p = parseInt(parts[1].padEnd(2, '0'), 10);
  }
  if (isNaN(rupees) || isNaN(p)) return null;

  const sign = rupees < 0 || cleaned.startsWith('-') ? -1 : 1;
  return sign * (Math.abs(rupees) * 100 + p);
}

/**
 * Compact Indian currency formatting for large numbers.
 * Examples:
 * 123400 (₹1,234) -> "₹1,234"
 * 24500000 (₹2,45,000) -> "₹2.45L"
 * 1500000000 (₹1,50,00,000) -> "₹1.5Cr"
 * Negative numbers: -24500000 -> "-₹2.45L"
 */
export function formatPaiseCompact(paise: number): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = absPaise / 100;
  const sign = isNegative ? '-' : '';

  if (rupees >= 10_000_000) {
    // Crores
    const cr = (rupees / 10_000_000).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}₹${cr}Cr`;
  }
  if (rupees >= 100_000) {
    // Lakhs
    const lk = (rupees / 100_000).toFixed(2).replace(/\.?0+$/, '');
    return `${sign}₹${lk}L`;
  }
  // Under 1 lakh
  return `${sign}₹${indianGrouping(Math.round(rupees))}`;
}

