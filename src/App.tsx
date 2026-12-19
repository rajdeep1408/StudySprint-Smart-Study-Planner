import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrivalPhase, ArrivalSplash } from './components/ArrivalSplash';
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
  SubjectPreference,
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
  clearAllStudySprintStorage,
  createEmptyData,
  createIdleTimerRuntime,
  createSampleData,
  DEFAULT_TIMER_CONFIG,
  hasSeenWelcome,
  loadAppData,
  loadTimerRuntime,
  loadUserName,
  markWelcomeSeen,
  migrateExistingSubjects,
  saveAppData,
  saveSubjectPreferences,
  saveThemePrefs,
  saveTimerRuntime,
  saveUserName,
} from './utils/storage';
import {
  DEFAULT_COLOR_THEME,
  getEffectiveThemeMode,
  getMetaThemeColor,
} from './utils/themes';
import { DEMO_SUBJECTS, validateSubjectName } from './utils/validation';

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
  const [initialSetup] = useState(() => {
    const loadedData = loadAppData();
    const migratedSubjects = migrateExistingSubjects(loadedData) ?? [];
    return {
      data: loadedData,
      subjectPrefs: migratedSubjects,
    };
  });
  const [userName, setUserName] = useState<string | null>(() => loadUserName());
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(
    () => !hasSeenWelcome()
  );
  const [data, setData] = useState<PersistedAppData>(() => initialSetup.data);
  const [subjectPrefs, setSubjectPrefs] = useState<SubjectPreference[]>(
    () => initialSetup.subjectPrefs
  );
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

  const [timerState, setTimerState] = useState<TimerRuntimeState>(() => {
    const defaultTimerSubj =
      initialSetup.subjectPrefs.find((s) => !s.archived)?.name ?? '';
    return loadTimerRuntime(defaultTimerSubj, initialSetup.data.timerConfig);
  });

  const [arrivalPhase, setArrivalPhase] = useState<ArrivalPhase>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'done'
        : 'splash';
    } catch {
      return 'splash';
    }
  });
  const arrivalTimersRef = useRef<number[]>([]);
  const arrivalFinishedRef = useRef<boolean>(arrivalPhase === 'done');

  const dismissArrival = useCallback(() => {
    for (const id of arrivalTimersRef.current) {
      window.clearTimeout(id);
    }
    arrivalTimersRef.current = [];
    arrivalFinishedRef.current = true;
    setArrivalPhase('done');
  }, []);

  // One-shot arrival sequence: splash (0–900ms) -> revealing (900–1820ms) -> done
  useEffect(() => {
    if (arrivalFinishedRef.current) return;
    const revealId = window.setTimeout(() => {
      if (!arrivalFinishedRef.current) {
        setArrivalPhase('revealing');
      }
    }, 900);
    const doneId = window.setTimeout(() => {
      dismissArrival();
    }, 1820);
    arrivalTimersRef.current = [revealId, doneId];
    return () => {
      window.clearTimeout(revealId);
      window.clearTimeout(doneId);
      arrivalTimersRef.current = [];
    };
  }, [dismissArrival]);

  // Allow immediate dismissal with Escape while splash or reveal is active
  useEffect(() => {
    if (arrivalPhase === 'done') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissArrival();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [arrivalPhase, dismissArrival]);

  const effectiveTheme = getEffectiveThemeMode(data.colorTheme, data.theme);
  const pendingClearStorageRef = useRef(false);

  // Sync colorTheme, light/dark mode class, and browser theme-color on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', data.colorTheme);
    root.classList.toggle('dark', effectiveTheme === 'dark');
    root.style.colorScheme = effectiveTheme;
    // Clear pre-paint inline background so CSS variable theme changes take effect seamlessly
    root.style.backgroundColor = '';

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        getMetaThemeColor(data.colorTheme, data.theme)
      );
    }

    if (!pendingClearStorageRef.current) {
      saveThemePrefs(data.colorTheme, data.theme);
    }
  }, [data.colorTheme, data.theme, effectiveTheme]);

  // Persist app data
  useEffect(() => {
    if (!pendingClearStorageRef.current) {
      saveAppData(data);
    }
  }, [data]);

  // Persist timer runtime state
  useEffect(() => {
    if (!pendingClearStorageRef.current) {
      saveTimerRuntime(timerState);
    }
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

  // Derived subjects & analytics (pure single-source-of-truth selectors)
  const activeSubjects = useMemo(
    () => subjectPrefs.filter((s) => !s.archived).map((s) => s.name),
    [subjectPrefs]
  );

  const archivedSubjectSet = useMemo(
    () =>
      new Set(
        subjectPrefs
          .filter((s) => s.archived)
          .map((s) => s.name.trim().toLowerCase())
      ),
    [subjectPrefs]
  );

  const availableSubjects = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    const add = (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push(clean);
    };
    for (const s of activeSubjects) add(s);
    for (const s of subjectPrefs) add(s.name);
    for (const s of data.sessions) add(s.subject);
    for (const e of data.exams) add(e.subject);
    for (const k of Object.keys(data.subjectTargets)) add(k);
    return result;
  }, [activeSubjects, subjectPrefs, data.sessions, data.exams, data.subjectTargets]);

  // Keep Pomodoro timer subject aligned with active subjects when idle/paused
  useEffect(() => {
    if (activeSubjects.length === 0) return;
    setTimerState((prev) => {
      if (prev.focus.status === 'running') return prev;
      const matchesActive = activeSubjects.some(
        (s) => s.toLowerCase() === prev.subject.trim().toLowerCase()
      );
      if (matchesActive) return prev;
      return { ...prev, subject: activeSubjects[0] };
    });
  }, [activeSubjects]);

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
    () => getWeakestSubject(data.sessions, archivedSubjectSet),
    [data.sessions, archivedSubjectSet]
  );

  const inactivityAlerts = useMemo(
    () => getInactivityAlerts(data.sessions, todayKey, archivedSubjectSet),
    [data.sessions, todayKey, archivedSubjectSet]
  );

  const extraAlerts = useMemo(
    () =>
      getExtraAlerts(
        data.sessions,
        data.exams,
        data.subjectTargets,
        todayKey,
        archivedSubjectSet
      ),
    [data.sessions, data.exams, data.subjectTargets, todayKey, archivedSubjectSet]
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
    () =>
      computeWeeklyRecap(
        data.sessions,
        data.weeklyGoalHours,
        todayKey,
        archivedSubjectSet
      ),
    [data.sessions, data.weeklyGoalHours, todayKey, archivedSubjectSet]
  );

  const suggestions = useMemo(
    () =>
      computeStudySuggestions(
        data.sessions,
        data.exams,
        data.subjectTargets,
        todayKey,
        activeSubjects,
        archivedSubjectSet
      ),
    [
      data.sessions,
      data.exams,
      data.subjectTargets,
      todayKey,
      activeSubjects,
      archivedSubjectSet,
    ]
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

  // Subject preference helpers
  const persistSubjects = useCallback(
    (updater: (prev: SubjectPreference[]) => SubjectPreference[]) => {
      setSubjectPrefs((prev) => {
        const next = updater(prev);
        saveSubjectPreferences(next);
        return next;
      });
    },
    []
  );

  const ensureSubjectsRegistered = useCallback(
    (rawNames: string[]) => {
      const cleaned = rawNames
        .map((n) => n.trim().replace(/\s+/g, ' '))
        .filter(Boolean);
      if (cleaned.length === 0) return;
      persistSubjects((prev) => {
        const seen = new Set(prev.map((s) => s.name.toLowerCase()));
        const additions: SubjectPreference[] = [];
        for (const name of cleaned) {
          const key = name.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          additions.push({ name, archived: false });
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    },
    [persistSubjects]
  );

  const ensureSubjectRegistered = useCallback(
    (rawName: string) => {
      ensureSubjectsRegistered([rawName]);
    },
    [ensureSubjectsRegistered]
  );

  const handleAddSubject = (rawName: string) => {
    const collapsed = rawName.trim().replace(/\s+/g, ' ');
    const archivedMatch = subjectPrefs.find(
      (s) => s.archived && s.name.toLowerCase() === collapsed.toLowerCase()
    );
    if (archivedMatch) {
      return {
        ok: false,
        error: `"${archivedMatch.name}" is currently archived — restore it below.`,
      };
    }

    const check = validateSubjectName(
      rawName,
      subjectPrefs.map((s) => s.name)
    );
    if (!check.valid || !check.value) {
      return { ok: false, error: check.error ?? 'Invalid subject name.' };
    }

    const nextName = check.value;
    persistSubjects((prev) => {
      if (prev.some((s) => s.name.toLowerCase() === nextName.toLowerCase())) {
        return prev;
      }
      return [...prev, { name: nextName, archived: false }];
    });
    return { ok: true, value: nextName };
  };

  const handleRenameSubject = (oldName: string, rawNewName: string) => {
    const oldLower = oldName.trim().toLowerCase();
    const otherNames = subjectPrefs
      .filter((s) => s.name.toLowerCase() !== oldLower)
      .map((s) => s.name);

    const check = validateSubjectName(rawNewName, otherNames);
    if (!check.valid || !check.value) {
      return { ok: false, error: check.error ?? 'Invalid subject name.' };
    }

    const newName = check.value;
    if (newName === oldName) {
      return { ok: true, value: newName };
    }

    persistSubjects((prev) =>
      prev.map((s) =>
        s.name.toLowerCase() === oldLower ? { ...s, name: newName } : s
      )
    );

    setData((prev) => {
      const nextSessions = prev.sessions.map((s) =>
        s.subject.trim().toLowerCase() === oldLower
          ? { ...s, subject: newName }
          : s
      );
      const nextExams = prev.exams.map((e) =>
        e.subject.trim().toLowerCase() === oldLower
          ? { ...e, subject: newName }
          : e
      );
      const nextTargets: Record<string, number> = {};
      for (const [k, v] of Object.entries(prev.subjectTargets)) {
        if (k.trim().toLowerCase() === oldLower) {
          nextTargets[newName] = v;
        } else {
          nextTargets[k] = v;
        }
      }
      return {
        ...prev,
        sessions: nextSessions,
        exams: nextExams,
        subjectTargets: nextTargets,
      };
    });

    setTimerState((prev) =>
      prev.subject.trim().toLowerCase() === oldLower
        ? { ...prev, subject: newName }
        : prev
    );
    setPrefillLogSubject((prev) =>
      prev && prev.trim().toLowerCase() === oldLower ? newName : prev
    );

    pushToast({
      kind: 'info',
      title: 'Subject renamed',
      subtitle: `${oldName} → ${newName}`,
    });

    return { ok: true, value: newName };
  };

  const handleArchiveSubject = (name: string) => {
    const lower = name.trim().toLowerCase();
    persistSubjects((prev) =>
      prev.map((s) =>
        s.name.toLowerCase() === lower ? { ...s, archived: true } : s
      )
    );
    setPrefillLogSubject((prev) =>
      prev && prev.trim().toLowerCase() === lower ? undefined : prev
    );
  };

  const handleUnarchiveSubject = (name: string) => {
    const lower = name.trim().toLowerCase();
    persistSubjects((prev) =>
      prev.map((s) =>
        s.name.toLowerCase() === lower ? { ...s, archived: false } : s
      )
    );
  };

  // Handlers
  const handleCompleteWelcome = (name: string | null, subjects: string[]) => {
    pendingClearStorageRef.current = false;
    const prefs: SubjectPreference[] = subjects.map((subj) => ({
      name: subj,
      archived: false,
    }));
    saveUserName(name);
    saveSubjectPreferences(prefs);
    markWelcomeSeen();
    saveAppData(data);
    saveThemePrefs(data.colorTheme, data.theme);
    const nextTimerState: TimerRuntimeState =
      subjects.length > 0 && timerState.focus.status === 'idle'
        ? { ...timerState, subject: subjects[0] }
        : timerState;
    saveTimerRuntime(nextTimerState);
    setUserName(name);
    setSubjectPrefs(prefs);
    setWelcomeOpen(false);
    if (nextTimerState !== timerState) {
      setTimerState(nextTimerState);
    }
  };

  const handleSkipWelcome = (subjects: string[]) => {
    pendingClearStorageRef.current = false;
    const prefs: SubjectPreference[] = subjects.map((subj) => ({
      name: subj,
      archived: false,
    }));
    saveUserName(null);
    saveSubjectPreferences(prefs);
    markWelcomeSeen();
    saveAppData(data);
    saveThemePrefs(data.colorTheme, data.theme);
    const nextTimerState: TimerRuntimeState =
      subjects.length > 0 && timerState.focus.status === 'idle'
        ? { ...timerState, subject: subjects[0] }
        : timerState;
    saveTimerRuntime(nextTimerState);
    setUserName(null);
    setSubjectPrefs(prefs);
    setWelcomeOpen(false);
    if (nextTimerState !== timerState) {
      setTimerState(nextTimerState);
    }
  };

  const handleUpdateUserName = (nextName: string | null) => {
    pendingClearStorageRef.current = false;
    saveUserName(nextName);
    markWelcomeSeen();
    setUserName(nextName);
  };

  const handleToggleTheme = () => {
    pendingClearStorageRef.current = false;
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
    pendingClearStorageRef.current = false;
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
    ensureSubjectRegistered(input.subject);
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
    ensureSubjectRegistered(updated.subject);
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
    ensureSubjectRegistered(exam.subject);
    setData((prev) => ({
      ...prev,
      exams: [...prev.exams, { id: makeId('exam'), ...exam }],
    }));
  };

  const handleUpdateExam = (updated: ExamItem) => {
    ensureSubjectRegistered(updated.subject);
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
    ensureSubjectRegistered(subject);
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
      pendingClearStorageRef.current = false;
      const hasExistingName = Boolean(userName && userName.trim().length > 0);
      const hasConfiguredSubjects = activeSubjects.length > 0;
      const targetSubjects = hasConfiguredSubjects
        ? activeSubjects
        : DEMO_SUBJECTS;

      if (!hasExistingName) {
        saveUserName('Alex');
        markWelcomeSeen();
        setUserName('Alex');
      }

      if (!hasConfiguredSubjects) {
        const archivedPreserved = subjectPrefs.filter(
          (p) =>
            p.archived &&
            !DEMO_SUBJECTS.some(
              (d) => d.toLowerCase() === p.name.toLowerCase()
            )
        );
        const nextPrefs: SubjectPreference[] = [
          ...DEMO_SUBJECTS.map((name) => ({ name, archived: false })),
          ...archivedPreserved,
        ];
        saveSubjectPreferences(nextPrefs);
        markWelcomeSeen();
        setSubjectPrefs(nextPrefs);
      }

      const freshSample = createSampleData(
        todayKey,
        data.theme,
        data.colorTheme,
        targetSubjects
      );
      setData(freshSample);
      saveAppData(freshSample);
      setTimerState((prev) =>
        prev.focus.status === 'running'
          ? prev
          : { ...prev, subject: targetSubjects[0] }
      );
      pushToast({
        kind: 'info',
        title: 'Sample data loaded',
        subtitle: hasConfiguredSubjects
          ? 'Adapted to your selected subjects with dates relative to today.'
          : 'Demo profile ("Alex") loaded with dates relative to today.',
      });
    } else if (confirmModal === 'clear') {
      pendingClearStorageRef.current = true;
      clearAllStudySprintStorage();

      for (const timerId of toastTimersRef.current.values()) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current.clear();

      lastChimedEndRef.current = null;
      setUserName(null);
      setSubjectPrefs([]);
      setData(createEmptyData('light', DEFAULT_COLOR_THEME));
      setTimerState(createIdleTimerRuntime('', DEFAULT_TIMER_CONFIG));
      setActiveTab('dashboard');
      setPrefillLogSubject(undefined);
      setEditingSession(null);
      setWelcomeOpen(true);
      setToasts([
        {
          id: makeId('toast'),
          kind: 'info',
          title: 'All data and preferences cleared',
          subtitle: 'StudySprint has been reset to first-time setup.',
          durationMs: DEFAULT_TOAST_DURATION_MS,
        },
      ]);
    }
    setConfirmModal(null);
  };

  const timerRunningLabel = activeRunningTimer
    ? formatTimerClock(timerState[activeRunningTimer].remainingMs)
    : null;

  return (
    <div
      id="top"
      data-arrival={arrivalPhase !== 'done' ? arrivalPhase : undefined}
      data-arrival-target={
        arrivalPhase !== 'done'
          ? welcomeOpen
            ? 'welcome'
            : 'dashboard'
          : undefined
      }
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
              activeSubjects={activeSubjects}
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
              activeSubjects={activeSubjects}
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
              subjectPrefs={subjectPrefs}
              onAddSubject={handleAddSubject}
              onRenameSubject={handleRenameSubject}
              onArchiveSubject={handleArchiveSubject}
              onUnarchiveSubject={handleUnarchiveSubject}
              theme={effectiveTheme}
              colorTheme={data.colorTheme}
              onToggleTheme={handleToggleTheme}
              onSelectColorTheme={handleSelectColorTheme}
              onImportBackup={(imported) => {
                pendingClearStorageRef.current = false;
                saveThemePrefs(imported.colorTheme, imported.theme);
                setData(imported);
                ensureSubjectsRegistered([
                  ...imported.sessions.map((s) => s.subject),
                  ...imported.exams.map((e) => e.subject),
                  ...Object.keys(imported.subjectTargets),
                ]);
              }}
              onRequestLoadSample={() => setConfirmModal('sample')}
              onRequestClearAll={() => setConfirmModal('clear')}
            />
          ) : null}
        </main>
      </div>

      {welcomeOpen && arrivalPhase !== 'splash' ? (
        <WelcomeNameModal
          open={welcomeOpen}
          onContinue={handleCompleteWelcome}
          onSkip={handleSkipWelcome}
        />
      ) : null}

      {arrivalPhase !== 'done' ? (
        <ArrivalSplash phase={arrivalPhase} onDismiss={dismissArrival} />
      ) : null}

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
            ? 'Clear all data and preferences?'
            : 'Load sample study data?'
        }
        description={
          confirmModal === 'clear'
            ? 'This will permanently remove all personal data and preferences from this browser, including your saved name, selected and archived subjects, study sessions, notes, topics, exams, weekly goals, subject targets, timer state, streaks, badges, and theme settings, then return you to the first-time setup screen.'
            : activeSubjects.length > 0
              ? 'This will replace your current sessions, exams, and targets with sample data adapted to your selected subjects (your name and subjects will be kept).'
              : 'This will replace your current sessions, exams, and targets with the "Alex" demo profile and sample subjects relative to today.'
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
