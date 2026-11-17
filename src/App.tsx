import { useState, useEffect, useCallback, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { db } from './db';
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

const LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export default function App() {
  const [locked, setLocked] = useState(true);
  const [hasPinSet, setHasPinSet] = useState<boolean | null>(null);

  useEffect(() => {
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
    if (locked) return;

    let timer: ReturnType<typeof setTimeout>;

    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setLocked(true), LOCK_TIMEOUT_MS);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, reset));
    reset();

    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [locked]);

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
