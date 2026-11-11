import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { db } from './db';
import PinLock from './components/pin/PinLock';
import AppLayout from './components/layout/AppLayout';
import DashboardPage from './pages/Dashboard';
import LedgerPage from './pages/Ledger';
import TasksPage from './pages/Tasks';
import TodosPage from './pages/Todos';
import SleepPage from './pages/Sleep';
import CalendarPage from './pages/Calendar';
import SettingsPage from './pages/Settings';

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

  // Still checking if PIN exists
  if (hasPinSet === null) return null;

  if (locked) {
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
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
