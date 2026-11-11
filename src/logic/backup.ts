import { db } from '../db';

/**
 * Export all data from all tables as a JSON string.
 */
export async function exportAllData(): Promise<string> {
  const tables = db.tables;
  const data: Record<string, unknown[]> = {};

  for (const table of tables) {
    data[table.name] = await table.toArray();
  }

  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }, null, 2);
}

/**
 * Import data from a JSON string, replacing all existing data.
 * Returns the number of records imported.
 */
export async function importAllData(json: string): Promise<number> {
  const parsed = JSON.parse(json);

  if (!parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Invalid backup file format');
  }

  let count = 0;

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      const rows = parsed.data[table.name];
      if (Array.isArray(rows) && rows.length > 0) {
        await table.clear();
        await table.bulkAdd(rows);
        count += rows.length;
      }
    }
  });

  return count;
}

/**
 * Download a string as a file in the browser.
 */
export function downloadAsFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

