import { useState, useEffect, useCallback, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { importAllData } from './logic/backup';
import { RECOVERED_USER_DATA } from './logic/recoveredData';
import PinLock from './components/pin/PinLock';
import AppLayout from './components/layout/AppLayout';

// Lazy-load route pages for fast code-splitting
const DashboardPage = lazy(() => import('./pages/Dashboard'));
const LedgerPage = lazy(() => import('./pages/Ledger'));
const TasksPage = lazy(() => import('./pages/Tasks'));
const TodosPage = lazy(() => import('./pages/Todos'));
const SleepPage = lazy(() => import('./pages/Sleep'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const TypeTestPage = lazy(() => import('./pages/TypeTest'));
const UiKitPage = lazy(() => import('./pages/UiKit'));

const DEFAULT_LOCK_TIMEOUT_MINUTES = 30; // 30 minutes default (increased from 5m)

export default function App() {
  const [locked, setLocked] = useState(true);
  const [hasPinSet, setHasPinSet] = useState<boolean | null>(null);

  // Inactivity auto-lock timeout setting (in minutes, 0 = Never)
  const timeoutSetting = useLiveQuery(() => db.appSettings.get('lockTimeoutMinutes'), []);
  const lockTimeoutMinutes =
    timeoutSetting?.value !== undefined
      ? parseInt(timeoutSetting.value, 10)
      : DEFAULT_LOCK_TIMEOUT_MINUTES;

  useEffect(() => {
    // If database contains generic demo data or is missing the user's authentic entries, restore them automatically
    const ensureAuthenticData = async () => {
      try {
        const [demoAcc, demoTodo, demoSnapshot, realPnbAcc, newJkAcc, datasetVersion] = await Promise.all([
          db.accounts.get('acc-hdfc'),
          db.todos.get('todo-car-insurance'),
          db.netWorthSnapshots.get('nw-2026-10-20'),
          db.accounts.get('db44be1a-5325-4d79-a4f0-8cac7577ec82'),
          db.accounts.get('6271bef0-f9ec-41f2-bc52-0cd14550442f'),
          db.appSettings.get('datasetVersion'),
        ]);

        if (demoAcc || demoTodo || demoSnapshot || !realPnbAcc || !newJkAcc || datasetVersion?.value !== '2026-11-27') {
          await importAllData(JSON.stringify(RECOVERED_USER_DATA));
          await db.appSettings.put({ key: 'datasetVersion', value: '2026-11-27' });
          console.info('[Maay] Automatically restored authentic user entries and updated dataset version.');
        }
      } catch (err) {
        console.error('[Maay] Failed to auto-restore user data:', err);
      }
    };
    ensureAuthenticData();

    db.appSettings.get('pinHash').then((setting) => {
      const has = !!setting;
      setHasPinSet(has);
      if (!has) {
        // First time — show PIN setup (PinLock handles it)
        setLocked(true);
      }
    });
  }, []);

  // Lock after inactivity
  useEffect(() => {
    if (locked || lockTimeoutMinutes === 0) return;

    const timeoutMs = lockTimeoutMinutes * 60 * 1000;
    let timer: ReturnType<typeof setTimeout>;

    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setLocked(true), timeoutMs);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, reset));
    reset();

    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [locked, lockTimeoutMinutes]);

  const handleUnlock = useCallback(() => {
    setLocked(false);
    setHasPinSet(true);
  }, []);

  // Pre-warm lazy route chunks in background after unlocking so tab switching is instantaneous
  useEffect(() => {
    if (!locked) {
      import('./pages/Dashboard');
      import('./pages/Ledger');
      import('./pages/Tasks');
      import('./pages/Todos');
      import('./pages/Sleep');
      import('./pages/Calendar');
      import('./pages/Settings');
    }
  }, [locked]);

  // Still checking if PIN exists
  if (hasPinSet === null) return null;

  if (locked && !window.location.pathname.includes('/type-test') && !window.location.pathname.includes('/ui-kit')) {
    return <PinLock onUnlock={handleUnlock} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="ledger" element={<LedgerPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="todos" element={<TodosPage />} />
          <Route path="sleep" element={<SleepPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="type-test" element={<TypeTestPage />} />
          <Route path="ui-kit" element={<UiKitPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
