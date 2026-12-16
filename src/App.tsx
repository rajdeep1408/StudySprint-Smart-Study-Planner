import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardTab } from './components/DashboardTab';
import { EditSessionModal } from './components/EditSessionModal';
import { Header } from './components/Header';
import { HistoryTab } from './components/HistoryTab';
import { InsightsRewardsTab } from './components/InsightsRewardsTab';
import { LogTab } from './components/LogTab';
import { ToastContainer } from './components/ToastContainer';
import { WelcomeNameModal } from './components/WelcomeNameModal';
import {
  AppTab,
  ColorThemeId,
  ExamItem,
  PersistedAppData,
  StudySession,
  TimerChannelState,
  TimerConfig,
  TimerMode,
  TimerRuntimeState,
  ToastMessage,
} from './types/study';
import {
  computeBadges,
  computeDailyMinimum,
  computeStreak,
  computeStudySuggestions,
  computeSubjectTargetProgress,
  computeWeeklyRecap,
  getAverageConfidenceInWindow,
  getExtraAlerts,
  getInactivityAlerts,
  getSubjectBreakdownLast7Days,
  getThisWeekMinutes,
  getWeakestSubject,
} from './utils/analytics';
import { formatTimerClock, getLocalDateKey } from './utils/dateUtils';
import {
  createSampleData,
  hasSeenWelcome,
  loadAppData,
  loadTimerRuntime,
  loadUserName,
  markWelcomeSeen,
  saveAppData,
  saveThemePrefs,
  saveTimerRuntime,
  saveUserName,
} from './utils/storage';
import { getEffectiveThemeMode, getMetaThemeColor } from './utils/themes';
import { DEFAULT_SUBJECTS } from './utils/validation';

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.6);
    });
  } catch {
    // Ignore audio restrictions
  }
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([160, 80, 160]);
    }
  } catch {
    // Ignore vibration restrictions
  }
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function stopChannelAt(
  channel: TimerChannelState,
  now: number
): TimerChannelState {
  if (channel.status !== 'running') return channel;
  const remaining = channel.endTimestamp
    ? Math.max(0, channel.endTimestamp - now)
    : channel.remainingMs;
  return {
    ...channel,
    status: 'paused',
    remainingMs: remaining,
    endTimestamp: null,
  };
}

export default function App() {
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [currentHour, setCurrentHour] = useState<number>(() =>
    new Date().getHours()
  );
  const [userName, setUserName] = useState<string | null>(() => loadUserName());
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(
    () => !hasSeenWelcome()
  );
  const [data, setData] = useState<PersistedAppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [prefillLogSubject, setPrefillLogSubject] = useState<
    string | undefined
  >(undefined);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmModal, setConfirmModal] = useState<
    'sample' | 'clear' | null
  >(null);

  const [timerState, setTimerState] = useState<TimerRuntimeState>(() =>
    loadTimerRuntime(DEFAULT_SUBJECTS[0], data.timerConfig)
  );

  const effectiveTheme = getEffectiveThemeMode(data.colorTheme, data.theme);

  // Sync colorTheme, light/dark mode class, and browser theme-color on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', data.colorTheme);
    root.classList.toggle('dark', effectiveTheme === 'dark');
    root.style.colorScheme = effectiveTheme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        getMetaThemeColor(data.colorTheme, data.theme)
      );
    }

    saveThemePrefs(data.colorTheme, data.theme);
  }, [data.colorTheme, data.theme, effectiveTheme]);

  // Persist app data
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Persist timer runtime state
  useEffect(() => {
    saveTimerRuntime(timerState);
  }, [timerState]);

  // Recompute "today" & local greeting hour automatically as clock/midnight changes
  useEffect(() => {
    const syncToday = () => {
      const nowDate = new Date();
      const currentKey = getLocalDateKey(nowDate);
      const hour = nowDate.getHours();
      setTodayKey((prev) => (prev === currentKey ? prev : currentKey));
      setCurrentHour((prev) => (prev === hour ? prev : hour));
    };
    const interval = window.setInterval(syncToday, 30_000);
    document.addEventListener('visibilitychange', syncToday);
    window.addEventListener('focus', syncToday);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncToday);
      window.removeEventListener('focus', syncToday);
    };
  }, []);

  const DEFAULT_TOAST_DURATION_MS = 6500;
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = makeId('toast');
    const durationMs = toast.durationMs ?? DEFAULT_TOAST_DURATION_MS;
    setToasts((prev) => [...prev.slice(-3), { id, ...toast, durationMs }]);
  }, []);

  useEffect(() => {
    const activeIds = new Set(toasts.map((t) => t.id));

    for (const [id, timerId] of toastTimersRef.current.entries()) {
      if (!activeIds.has(id)) {
        window.clearTimeout(timerId);
        toastTimersRef.current.delete(id);
      }
    }

    for (const toast of toasts) {
      if (!toastTimersRef.current.has(toast.id)) {
        const duration = toast.durationMs ?? DEFAULT_TOAST_DURATION_MS;
        const timerId = window.setTimeout(() => {
          dismissToast(toast.id);
        }, duration);
        toastTimersRef.current.set(toast.id, timerId);
      }
    }
  }, [toasts, dismissToast]);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  // Config & timer refs so ticker interval cleans up cleanly per active timer and never duplicates
  const soundEnabledRef = useRef(data.timerConfig.soundEnabled);
  soundEnabledRef.current = data.timerConfig.soundEnabled;
  const focusMinutesRef = useRef(data.timerConfig.focusMinutes);
  focusMinutesRef.current = data.timerConfig.focusMinutes;
  const breakMinutesRef = useRef(data.timerConfig.breakMinutes);
  breakMinutesRef.current = data.timerConfig.breakMinutes;
  const timerStateRef = useRef(timerState);
  timerStateRef.current = timerState;
  const lastChimedEndRef = useRef<number | null>(null);

  const activeRunningTimer: TimerMode | null =
    timerState.focus.status === 'running'
      ? 'focus'
      : timerState.break.status === 'running'
        ? 'break'
        : null;

  // Timestamp-based Pomodoro ticker enforcing at most one running timer at any time
  useEffect(() => {
    if (!activeRunningTimer) return;

    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const now = Date.now();
      const latestChannel = timerStateRef.current[activeRunningTimer];

      if (
        latestChannel.status === 'running' &&
        latestChannel.endTimestamp &&
        now >= latestChannel.endTimestamp &&
        lastChimedEndRef.current !== latestChannel.endTimestamp
      ) {
        lastChimedEndRef.current = latestChannel.endTimestamp;
        if (soundEnabledRef.current) {
          playGentleChime();
        }
      }

      setTimerState((prev) => {
        if (cancelled) return prev;
        const channel = prev[activeRunningTimer];
        const otherMode: TimerMode =
          activeRunningTimer === 'focus' ? 'break' : 'focus';
        const stoppedOther = stopChannelAt(prev[otherMode], now);
        const otherChanged = stoppedOther !== prev[otherMode];

        if (channel.status !== 'running' || !channel.endTimestamp) {
          if (!otherChanged) return prev;
          return {
            ...prev,
            [otherMode]: stoppedOther,
          };
        }

        const left = channel.endTimestamp - now;
        let nextChannel = channel;
        let nextCompletedFocusMinutes = prev.completedFocusMinutes;
        let channelChanged = false;

        if (left <= 0) {
          if (activeRunningTimer === 'focus') {
            nextCompletedFocusMinutes = Math.max(
              1,
              Math.round(channel.totalDurationMs / 60_000)
            );
          }
          const defaultMinutes =
            activeRunningTimer === 'focus'
              ? focusMinutesRef.current
              : breakMinutesRef.current;
          const resetDurationMs = Math.max(1, defaultMinutes) * 60_000;
          nextChannel = {
            status: 'idle',
            totalDurationMs: resetDurationMs,
            remainingMs: resetDurationMs,
            endTimestamp: null,
          };
          channelChanged = true;
        } else if (left !== channel.remainingMs) {
          nextChannel = { ...channel, remainingMs: left };
          channelChanged = true;
        }

        if (!channelChanged && !otherChanged) return prev;
        return {
          ...prev,
          completedFocusMinutes: nextCompletedFocusMinutes,
          [activeRunningTimer]: nextChannel,
          [otherMode]: stoppedOther,
        };
      });
    };

    tick();
    const id = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [activeRunningTimer]);

  // Derived analytics (pure single-source-of-truth selectors)
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const s of data.sessions) set.add(s.subject);
    for (const e of data.exams) set.add(e.subject);
    for (const k of Object.keys(data.subjectTargets)) set.add(k);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data.sessions, data.exams, data.subjectTargets]);

  const thisWeekMinutes = useMemo(
    () => getThisWeekMinutes(data.sessions, todayKey),
    [data.sessions, todayKey]
  );

  const subjectBreakdown = useMemo(
    () => getSubjectBreakdownLast7Days(data.sessions, todayKey),
    [data.sessions, todayKey]
  );

  const avgConfidenceLast7Days = useMemo(
    () => getAverageConfidenceInWindow(data.sessions, todayKey, 7),
    [data.sessions, todayKey]
  );

  const weakestSubject = useMemo(
    () => getWeakestSubject(data.sessions),
    [data.sessions]
  );

  const inactivityAlerts = useMemo(
    () => getInactivityAlerts(data.sessions, todayKey),
    [data.sessions, todayKey]
  );

  const extraAlerts = useMemo(
    () =>
      getExtraAlerts(
        data.sessions,
        data.exams,
        data.subjectTargets,
        todayKey
      ),
    [data.sessions, data.exams, data.subjectTargets, todayKey]
  );

  const dailyMinimum = useMemo(
    () => computeDailyMinimum(thisWeekMinutes, data.weeklyGoalHours, todayKey),
    [thisWeekMinutes, data.weeklyGoalHours, todayKey]
  );

  const streak = useMemo(
    () => computeStreak(data.sessions, todayKey),
    [data.sessions, todayKey]
  );

  const badges = useMemo(
    () => computeBadges(data.sessions, data.weeklyGoalHours, todayKey),
    [data.sessions, data.weeklyGoalHours, todayKey]
  );

  const weeklyRecap = useMemo(
    () => computeWeeklyRecap(data.sessions, data.weeklyGoalHours, todayKey),
    [data.sessions, data.weeklyGoalHours, todayKey]
  );

  const suggestions = useMemo(
    () =>
      computeStudySuggestions(
        data.sessions,
        data.exams,
        data.subjectTargets,
        todayKey
      ),
    [data.sessions, data.exams, data.subjectTargets, todayKey]
  );

  const subjectTargetProgress = useMemo(
    () =>
      computeSubjectTargetProgress(
        data.sessions,
        data.subjectTargets,
        todayKey
      ),
    [data.sessions, data.subjectTargets, todayKey]
  );

  // Detect newly earned badges and celebrate ONCE per badge ID
  useEffect(() => {
    const newlyEarned = badges.filter(
      (b) => b.earned && !data.seenBadges.includes(b.id)
    );
    if (newlyEarned.length === 0) return;

    setData((prev) => ({
      ...prev,
      seenBadges: Array.from(
        new Set([...prev.seenBadges, ...newlyEarned.map((b) => b.id)])
      ),
    }));

    for (const badge of newlyEarned) {
      pushToast({
        kind: 'badge',
        title: `Badge Unlocked: ${badge.title}`,
        subtitle: badge.description,
      });
    }
  }, [badges, data.seenBadges, pushToast]);

  // Handlers
  const handleCompleteWelcome = (name: string) => {
    saveUserName(name);
    markWelcomeSeen();
    setUserName(name);
    setWelcomeOpen(false);
  };

  const handleSkipWelcome = () => {
    saveUserName(null);
    markWelcomeSeen();
    setUserName(null);
    setWelcomeOpen(false);
  };

  const handleUpdateUserName = (nextName: string | null) => {
    saveUserName(nextName);
    markWelcomeSeen();
    setUserName(nextName);
  };

  const handleToggleTheme = () => {
    setData((prev) => {
      if (prev.colorTheme === 'midnight') return prev;
      const nextTheme = prev.theme === 'dark' ? 'light' : 'dark';
      saveThemePrefs(prev.colorTheme, nextTheme);
      return {
        ...prev,
        theme: nextTheme,
      };
    });
  };

  const handleSelectColorTheme = (colorTheme: ColorThemeId) => {
    setData((prev) => {
      saveThemePrefs(colorTheme, prev.theme);
      return {
        ...prev,
        colorTheme,
      };
    });
  };

  const handleUpdateWeeklyGoal = (hours: number) => {
    setData((prev) => ({ ...prev, weeklyGoalHours: hours }));
  };

  const handleAddSession = (input: Omit<StudySession, 'id'>) => {
    setData((prev) => {
      const maxExisting = prev.sessions.reduce(
        (max, s) =>
          typeof s.createdAt === 'number' && s.createdAt > max
            ? s.createdAt
            : max,
        0
      );
      const createdAt = Math.max(Date.now(), maxExisting + 1);
      const newSession: StudySession = {
        id: makeId('sess'),
        ...input,
        createdAt,
      };
      return {
        ...prev,
        sessions: [newSession, ...prev.sessions],
      };
    });
    pushToast({
      kind: 'info',
      title: 'Session logged',
      subtitle: `${input.subject} · ${input.durationMinutes}m`,
    });
  };

  const handleUpdateSession = (updated: StudySession) => {
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === updated.id
          ? { ...updated, createdAt: updated.createdAt ?? s.createdAt }
          : s
      ),
    }));
    setEditingSession(null);
    pushToast({
      kind: 'info',
      title: 'Session updated',
      subtitle: `${updated.subject} · ${updated.durationMinutes}m`,
    });
  };

  const handleDeleteSession = (id: string) => {
    const target = data.sessions.find((s) => s.id === id);
    if (!target) return;
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.filter((s) => s.id !== id),
    }));
    pushToast({
      kind: 'undo',
      title: `Deleted ${target.subject} session`,
      subtitle: `${target.date} · ${target.durationMinutes}m`,
      undoPayload: target,
    });
  };

  const handleUndoDelete = (toast: ToastMessage) => {
    const payload = toast.undoPayload;
    if (!payload) return;
    setData((prev) => {
      if (prev.sessions.some((s) => s.id === payload.id)) return prev;
      return {
        ...prev,
        sessions: [payload, ...prev.sessions],
      };
    });
    dismissToast(toast.id);
  };

  const handleAddExam = (exam: Omit<ExamItem, 'id'>) => {
    setData((prev) => ({
      ...prev,
      exams: [...prev.exams, { id: makeId('exam'), ...exam }],
    }));
  };

  const handleUpdateExam = (updated: ExamItem) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.map((e) => (e.id === updated.id ? updated : e)),
    }));
  };

  const handleDeleteExam = (id: string) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== id),
    }));
  };

  const handleSetSubjectTarget = (subject: string, hours: number) => {
    setData((prev) => ({
      ...prev,
      subjectTargets: {
        ...prev.subjectTargets,
        [subject]: hours,
      },
    }));
  };

  const handleRemoveSubjectTarget = (subject: string) => {
    setData((prev) => {
      const next = { ...prev.subjectTargets };
      delete next[subject];
      return { ...prev, subjectTargets: next };
    });
  };

  // Independent Focus & Break timer handlers
  const handleUpdateTimerConfig = (next: TimerConfig) => {
    setData((prev) => ({ ...prev, timerConfig: next }));
    setTimerState((prev) => ({
      ...prev,
      focus:
        prev.focus.status === 'idle'
          ? {
              ...prev.focus,
              totalDurationMs: next.focusMinutes * 60_000,
              remainingMs: next.focusMinutes * 60_000,
            }
          : prev.focus,
      break:
        prev.break.status === 'idle'
          ? {
              ...prev.break,
              totalDurationMs: next.breakMinutes * 60_000,
              remainingMs: next.breakMinutes * 60_000,
            }
          : prev.break,
    }));
  };

  const handleSwitchTimerMode = (mode: TimerMode) => {
    setTimerState((prev) => (prev.mode === mode ? prev : { ...prev, mode }));
  };

  const handleStartTimer = () => {
    const now = Date.now();
    lastChimedEndRef.current = null;
    setTimerState((prev) => {
      const currentMode = prev.mode;
      const otherMode: TimerMode = currentMode === 'focus' ? 'break' : 'focus';
      const channel = prev[currentMode];
      const remaining =
        channel.remainingMs > 0 ? channel.remainingMs : channel.totalDurationMs;
      return {
        ...prev,
        completedFocusMinutes:
          currentMode === 'focus' ? null : prev.completedFocusMinutes,
        [currentMode]: {
          ...channel,
          status: 'running',
          remainingMs: remaining,
          endTimestamp: now + remaining,
        },
        [otherMode]: stopChannelAt(prev[otherMode], now),
      };
    });
  };

  const handlePauseTimer = () => {
    const now = Date.now();
    setTimerState((prev) => {
      const channel = prev[prev.mode];
      if (channel.status !== 'running') return prev;
      const remaining = channel.endTimestamp
        ? Math.max(0, channel.endTimestamp - now)
        : channel.remainingMs;
      return {
        ...prev,
        [prev.mode]: {
          ...channel,
          status: 'paused',
          remainingMs: remaining,
          endTimestamp: null,
        },
      };
    });
  };

  const handleResetTimer = (mode?: TimerMode) => {
    setTimerState((prev) => {
      const targetMode = mode ?? prev.mode;
      if (prev[targetMode].status === 'running') {
        lastChimedEndRef.current = null;
      }
      const mins =
        targetMode === 'focus'
          ? data.timerConfig.focusMinutes
          : data.timerConfig.breakMinutes;
      return {
        ...prev,
        mode: targetMode,
        completedFocusMinutes:
          targetMode === 'focus' ? null : prev.completedFocusMinutes,
        [targetMode]: {
          status: 'idle',
          totalDurationMs: mins * 60_000,
          remainingMs: mins * 60_000,
          endTimestamp: null,
        },
      };
    });
  };

  const handleStartFocusForSubject = (
    subject: string,
    suggestedMinutes: number
  ) => {
    const now = Date.now();
    const durationMs = Math.max(1, suggestedMinutes) * 60_000;
    lastChimedEndRef.current = null;
    setTimerState((prev) => ({
      ...prev,
      mode: 'focus',
      subject,
      completedFocusMinutes: null,
      focus: {
        status: 'running',
        totalDurationMs: durationMs,
        remainingMs: durationMs,
        endTimestamp: now + durationMs,
      },
      break: stopChannelAt(prev.break, now),
    }));
    setPrefillLogSubject(subject);
    setActiveTab('log');
  };

  const handleGoToLog = (subject?: string) => {
    setPrefillLogSubject(subject);
    setActiveTab('log');
  };

  const handleConfirmAction = () => {
    if (confirmModal === 'sample') {
      const freshSample = createSampleData(
        todayKey,
        data.theme,
        data.colorTheme
      );
      setData(freshSample);
      saveAppData(freshSample);
      pushToast({
        kind: 'info',
        title: 'Sample data loaded',
        subtitle: 'All dates adjusted relative to today.',
      });
    } else if (confirmModal === 'clear') {
      setData((prev) => ({
        sessions: [],
        weeklyGoalHours: 12,
        exams: [],
        subjectTargets: {},
        seenBadges: [],
        timerConfig: prev.timerConfig,
        theme: prev.theme,
        colorTheme: prev.colorTheme,
      }));
      pushToast({
        kind: 'info',
        title: 'All study data cleared',
      });
    }
    setConfirmModal(null);
  };

  const timerRunningLabel = activeRunningTimer
    ? formatTimerClock(timerState[activeRunningTimer].remainingMs)
    : null;

  return (
    <div
      id="top"
      className="flex min-h-screen flex-col bg-canvas text-ink md:block md:pl-64"
    >
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        theme={effectiveTheme}
        isDarkOnlyTheme={data.colorTheme === 'midnight'}
        onToggleTheme={handleToggleTheme}
        onQuickLog={() => handleGoToLog()}
        timerRunningLabel={timerRunningLabel}
      />

      <div className="flex-1 bg-canvas text-ink md:min-h-screen">
        <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 sm:px-6 sm:pt-7 md:pb-10">
          {activeTab === 'dashboard' ? (
            <DashboardTab
              todayKey={todayKey}
              currentHour={currentHour}
              userName={userName}
              sessions={data.sessions}
              exams={data.exams}
              badges={badges}
              thisWeekMinutes={thisWeekMinutes}
              weeklyGoalHours={data.weeklyGoalHours}
              onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
              subjectBreakdown={subjectBreakdown}
              avgConfidenceLast7Days={avgConfidenceLast7Days}
              weakestSubject={weakestSubject}
              inactivityAlerts={inactivityAlerts}
              extraAlerts={extraAlerts}
              dailyMinimum={dailyMinimum}
              streak={streak}
              suggestions={suggestions}
              onStartFocusForSubject={handleStartFocusForSubject}
              onGoToLog={handleGoToLog}
              onSelectTab={setActiveTab}
            />
          ) : null}

          {activeTab === 'log' ? (
            <LogTab
              todayKey={todayKey}
              availableSubjects={availableSubjects}
              prefillSubject={prefillLogSubject}
              onAddSession={handleAddSession}
              timerConfig={data.timerConfig}
              timerState={timerState}
              onUpdateTimerConfig={handleUpdateTimerConfig}
              onSwitchTimerMode={handleSwitchTimerMode}
              onStartTimer={handleStartTimer}
              onPauseTimer={handlePauseTimer}
              onResetTimer={handleResetTimer}
              onChangeTimerSubject={(subject) =>
                setTimerState((prev) => ({ ...prev, subject }))
              }
              onDismissCompletedTimer={() =>
                setTimerState((prev) => ({ ...prev, completedFocusMinutes: null }))
              }
            />
          ) : null}

          {activeTab === 'history' ? (
            <HistoryTab
              todayKey={todayKey}
              sessions={data.sessions}
              availableSubjects={availableSubjects}
              onEditSession={(session) => setEditingSession(session)}
              onDeleteSession={handleDeleteSession}
              exams={data.exams}
              onAddExam={handleAddExam}
              onUpdateExam={handleUpdateExam}
              onDeleteExam={handleDeleteExam}
              subjectTargets={data.subjectTargets}
              subjectTargetProgress={subjectTargetProgress}
              onSetSubjectTarget={handleSetSubjectTarget}
              onRemoveSubjectTarget={handleRemoveSubjectTarget}
            />
          ) : null}

          {activeTab === 'insights' ? (
            <InsightsRewardsTab
              recap={weeklyRecap}
              badges={badges}
              sessions={data.sessions}
              fullBackupData={data}
              userName={userName}
              onUpdateUserName={handleUpdateUserName}
              theme={effectiveTheme}
              colorTheme={data.colorTheme}
              onToggleTheme={handleToggleTheme}
              onSelectColorTheme={handleSelectColorTheme}
              onImportBackup={(imported) => {
                saveThemePrefs(imported.colorTheme, imported.theme);
                setData(imported);
              }}
              onRequestLoadSample={() => setConfirmModal('sample')}
              onRequestClearAll={() => setConfirmModal('clear')}
            />
          ) : null}
        </main>
      </div>

      <WelcomeNameModal
        open={welcomeOpen}
        onContinue={handleCompleteWelcome}
        onSkip={handleSkipWelcome}
      />

      <EditSessionModal
        key={editingSession?.id ?? 'closed'}
        session={editingSession}
        todayKey={todayKey}
        availableSubjects={availableSubjects}
        onSave={handleUpdateSession}
        onClose={() => setEditingSession(null)}
      />

      <ConfirmModal
        open={confirmModal !== null}
        title={
          confirmModal === 'clear'
            ? 'Clear all study data?'
            : 'Load sample study data?'
        }
        description={
          confirmModal === 'clear'
            ? 'This will permanently remove all logged sessions, exams, subject targets, and unlocked badges from this browser.'
            : 'This will replace your current sessions, exams, and targets with fresh sample data relative to today.'
        }
        confirmLabel={confirmModal === 'clear' ? 'Clear all data' : 'Load sample data'}
        danger={confirmModal === 'clear'}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmModal(null)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onUndoDelete={handleUndoDelete}
      />
    </div>
  );
}
