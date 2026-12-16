import {
  BadgeId,
  ColorThemeId,
  ExamItem,
  PersistedAppData,
  StudySession,
  SubjectTargets,
  ThemeMode,
  TimerChannelState,
  TimerConfig,
  TimerRuntimeState,
} from '../types/study';
import { computeBadges } from './analytics';
import { offsetLocalDateKey, parseLocalDateKey } from './dateUtils';
import { DEFAULT_COLOR_THEME, isValidColorTheme } from './themes';
import { normalizeSubject, validateUserName } from './validation';

const STORAGE_KEYS = {
  APP_DATA: 'studysprint_app_data_v1',
  TIMER_RUNTIME: 'studysprint_timer_runtime_v1',
  THEME_PREFS: 'studysprint_theme_prefs_v1',
  USER_NAME: 'studysprint_user_name_v1',
  WELCOME_SEEN: 'studysprint_welcome_seen_v1',
};

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  focusMinutes: 25,
  breakMinutes: 5,
  soundEnabled: false,
};

/**
 * Generates realistic fictional sample data with dates RELATIVE TO TODAY
 * so the Science inactivity alert (N >= 3 days) always fires on initial load.
 * Pre-marks badges already earned by sample data as "seen" so no confetti triggers on first visit.
 */
export function createSampleData(
  todayKey: string,
  preserveTheme: ThemeMode = 'light',
  preserveColorTheme: ColorThemeId = DEFAULT_COLOR_THEME
): PersistedAppData {
  const baseNow = Date.now();
  const sampleSessions: StudySession[] = [
    // Today's session (offset 0) + Last 7 days [today-6 .. today-1] — Science intentionally last studied 5 days ago
    {
      id: 'sample-0',
      date: offsetLocalDateKey(todayKey, 0),
      subject: 'Computer Science',
      durationMinutes: 45,
      confidence: 5,
      topic: 'Binary Trees & Heaps',
      note: 'Completed today’s warm-up traversal practice.',
      createdAt: baseNow,
    },
    {
      id: 'sample-1',
      date: offsetLocalDateKey(todayKey, -1),
      subject: 'Mathematics',
      durationMinutes: 90,
      confidence: 4,
      topic: 'Integration by Parts',
      note: 'Completed practice problem set #4 with fewer hints.',
      createdAt: baseNow - 1 * 60_000,
    },
    {
      id: 'sample-2',
      date: offsetLocalDateKey(todayKey, -1),
      subject: 'English',
      durationMinutes: 45,
      confidence: 4,
      topic: 'Rhetorical Analysis',
      note: 'Outlined thesis and two body paragraphs.',
      createdAt: baseNow - 2 * 60_000,
    },
    {
      id: 'sample-3',
      date: offsetLocalDateKey(todayKey, -2),
      subject: 'Computer Science',
      durationMinutes: 105,
      confidence: 5,
      topic: 'Graph Traversal (BFS/DFS)',
      note: 'Implemented shortest-path solver and edge tests.',
      createdAt: baseNow - 3 * 60_000,
    },
    {
      id: 'sample-4',
      date: offsetLocalDateKey(todayKey, -3),
      subject: 'History',
      durationMinutes: 60,
      confidence: 3,
      topic: 'Industrial Revolution Causes',
      note: 'Reviewed primary source timeline.',
      createdAt: baseNow - 4 * 60_000,
    },
    {
      id: 'sample-5',
      date: offsetLocalDateKey(todayKey, -4),
      subject: 'Mathematics',
      durationMinutes: 75,
      confidence: 3,
      topic: 'Differential Equations',
      note: 'Worked through separable equations.',
      createdAt: baseNow - 5 * 60_000,
    },
    {
      id: 'sample-6',
      date: offsetLocalDateKey(todayKey, -5),
      subject: 'Science',
      durationMinutes: 60,
      confidence: 2,
      topic: 'Cellular Respiration',
      note: 'Need to revisit Krebs cycle steps and ATP yield.',
      createdAt: baseNow - 6 * 60_000,
    },
    {
      id: 'sample-7',
      date: offsetLocalDateKey(todayKey, -6),
      subject: 'English',
      durationMinutes: 75,
      confidence: 4,
      topic: 'Literary Devices',
      note: 'Annotated chapter 5 passage.',
      createdAt: baseNow - 7 * 60_000,
    },
    // Previous week [today-13 .. today-7] for Weekly Recap comparisons & Confidence Climber demo
    {
      id: 'sample-8',
      date: offsetLocalDateKey(todayKey, -8),
      subject: 'Mathematics',
      durationMinutes: 80,
      confidence: 2,
      topic: 'Chain Rule & Implicit Differentiation',
      note: 'Struggled with nested trig derivatives initially.',
      createdAt: baseNow - 8 * 60_000,
    },
    {
      id: 'sample-9',
      date: offsetLocalDateKey(todayKey, -9),
      subject: 'Computer Science',
      durationMinutes: 90,
      confidence: 4,
      topic: 'Recursion & Memoization',
      note: 'Solved dynamic programming warmups.',
      createdAt: baseNow - 9 * 60_000,
    },
    {
      id: 'sample-10',
      date: offsetLocalDateKey(todayKey, -10),
      subject: 'History',
      durationMinutes: 50,
      confidence: 3,
      topic: '19th Century Trade Policy',
      note: 'Flashcard drill.',
      createdAt: baseNow - 10 * 60_000,
    },
    {
      id: 'sample-11',
      date: offsetLocalDateKey(todayKey, -11),
      subject: 'Science',
      durationMinutes: 55,
      confidence: 2,
      topic: 'Enzymes & Activation Energy',
      note: 'Lab pre-read and diagrams.',
      createdAt: baseNow - 11 * 60_000,
    },
    {
      id: 'sample-12',
      date: offsetLocalDateKey(todayKey, -12),
      subject: 'English',
      durationMinutes: 60,
      confidence: 3,
      topic: 'Essay Structure',
      note: 'Drafted topic sentences.',
      createdAt: baseNow - 12 * 60_000,
    },
  ];

  const weeklyGoalHours = 12;
  const sampleExams: ExamItem[] = [
    {
      id: 'exam-sample-1',
      subject: 'Science',
      title: 'Biochemistry & Cell Energetics Quiz',
      date: offsetLocalDateKey(todayKey, 4),
    },
    {
      id: 'exam-sample-2',
      subject: 'Mathematics',
      title: 'Calculus Midterm',
      date: offsetLocalDateKey(todayKey, 11),
    },
  ];

  const sampleTargets: SubjectTargets = {
    Mathematics: 4,
    Science: 3,
    English: 2.5,
    'Computer Science': 3,
  };

  // Pre-mark any badges already earned by the sample set so no confetti fires on first load
  const initialBadges = computeBadges(sampleSessions, weeklyGoalHours, todayKey);
  const seenBadges: BadgeId[] = initialBadges
    .filter((b) => b.earned)
    .map((b) => b.id);

  return {
    sessions: sampleSessions,
    weeklyGoalHours,
    exams: sampleExams,
    subjectTargets: sampleTargets,
    seenBadges,
    timerConfig: { ...DEFAULT_TIMER_CONFIG },
    theme: preserveTheme,
    colorTheme: preserveColorTheme,
  };
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode access errors gracefully
  }
}

function sanitizeSession(raw: unknown): StudySession | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
  const date = typeof obj.date === 'string' ? obj.date.trim() : '';
  const subject =
    typeof obj.subject === 'string' ? normalizeSubject(obj.subject) : '';
  const duration = Number(obj.durationMinutes);
  const confidence = Number(obj.confidence);

  if (
    !id ||
    !parseLocalDateKey(date) ||
    !subject ||
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 1440 ||
    !Number.isInteger(confidence) ||
    confidence < 1 ||
    confidence > 5
  ) {
    return null;
  }

  return {
    id,
    date,
    subject,
    durationMinutes: duration,
    confidence,
    topic:
      typeof obj.topic === 'string' && obj.topic.trim()
        ? obj.topic.trim()
        : undefined,
    note:
      typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim()
        : undefined,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : undefined,
  };
}

function sanitizeExam(raw: unknown): ExamItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
  const subject =
    typeof obj.subject === 'string' ? normalizeSubject(obj.subject) : '';
  const date = typeof obj.date === 'string' ? obj.date.trim() : '';
  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : `${subject} Exam`;
  if (!id || !subject || !parseLocalDateKey(date)) return null;
  return { id, subject, title, date };
}

function sanitizePersistedData(raw: unknown): PersistedAppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.sessions)) return null;

  const sessions = obj.sessions
    .map(sanitizeSession)
    .filter((s): s is StudySession => s !== null);

  const rawGoal = Number(obj.weeklyGoalHours);
  const weeklyGoalHours =
    Number.isFinite(rawGoal) && rawGoal > 0 && rawGoal <= 100 ? rawGoal : 12;

  const exams = Array.isArray(obj.exams)
    ? obj.exams.map(sanitizeExam).filter((e): e is ExamItem => e !== null)
    : [];

  const subjectTargets: SubjectTargets = {};
  if (obj.subjectTargets && typeof obj.subjectTargets === 'object') {
    for (const [k, v] of Object.entries(
      obj.subjectTargets as Record<string, unknown>
    )) {
      const subj = normalizeSubject(k);
      const val = Number(v);
      if (subj && Number.isFinite(val) && val > 0 && val <= 100) {
        subjectTargets[subj] = val;
      }
    }
  }

  const seenBadges: BadgeId[] = Array.isArray(obj.seenBadges)
    ? (obj.seenBadges.filter((b) => typeof b === 'string') as BadgeId[])
    : [];

  const rawTimer =
    obj.timerConfig && typeof obj.timerConfig === 'object'
      ? (obj.timerConfig as Record<string, unknown>)
      : {};
  const focusMin = Number(rawTimer.focusMinutes);
  const breakMin = Number(rawTimer.breakMinutes);
  const timerConfig: TimerConfig = {
    focusMinutes:
      Number.isInteger(focusMin) && focusMin >= 1 && focusMin <= 180
        ? focusMin
        : 25,
    breakMinutes:
      Number.isInteger(breakMin) && breakMin >= 1 && breakMin <= 60
        ? breakMin
        : 5,
    soundEnabled: Boolean(rawTimer.soundEnabled),
  };

  const theme: ThemeMode = obj.theme === 'dark' ? 'dark' : 'light';
  const colorTheme: ColorThemeId = isValidColorTheme(obj.colorTheme)
    ? obj.colorTheme
    : DEFAULT_COLOR_THEME;

  return {
    sessions,
    weeklyGoalHours,
    exams,
    subjectTargets,
    seenBadges,
    timerConfig,
    theme,
    colorTheme,
  };
}

function loadStoredThemePrefs(): {
  colorTheme: ColorThemeId;
  theme: ThemeMode;
} | null {
  try {
    const raw = safeGetItem(STORAGE_KEYS.THEME_PREFS);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      colorTheme: isValidColorTheme(parsed.colorTheme)
        ? parsed.colorTheme
        : DEFAULT_COLOR_THEME,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return null;
  }
}

export function loadThemePrefs(): {
  colorTheme: ColorThemeId;
  theme: ThemeMode;
} {
  return (
    loadStoredThemePrefs() ?? {
      colorTheme: DEFAULT_COLOR_THEME,
      theme: 'light',
    }
  );
}

export function saveThemePrefs(
  colorTheme: ColorThemeId,
  theme: ThemeMode
): void {
  try {
    safeSetItem(
      STORAGE_KEYS.THEME_PREFS,
      JSON.stringify({ colorTheme, theme })
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns a clean empty state for first-time visitors or corrupted-storage recovery.
 */
export function createEmptyData(
  preserveTheme: ThemeMode = 'light',
  preserveColorTheme: ColorThemeId = DEFAULT_COLOR_THEME
): PersistedAppData {
  return {
    sessions: [],
    weeklyGoalHours: 12,
    exams: [],
    subjectTargets: {},
    seenBadges: [],
    timerConfig: { ...DEFAULT_TIMER_CONFIG },
    theme: preserveTheme,
    colorTheme: preserveColorTheme,
  };
}

/**
 * Loads app data safely from localStorage.
 * Starts empty on first visit or recovers gracefully from corrupted JSON.
 * Never seeds sample data automatically on startup.
 * Aligns theme resolution order with index.html pre-paint script so no flash occurs.
 */
export function loadAppData(): PersistedAppData {
  const storedPrefs = loadStoredThemePrefs();
  const prefs = storedPrefs ?? {
    colorTheme: DEFAULT_COLOR_THEME,
    theme: 'light' as ThemeMode,
  };
  const raw = safeGetItem(STORAGE_KEYS.APP_DATA);
  if (!raw) {
    return createEmptyData(prefs.theme, prefs.colorTheme);
  }

  try {
    const parsed = JSON.parse(raw);
    const sanitized = sanitizePersistedData(parsed);
    if (sanitized) {
      if (storedPrefs) {
        return {
          ...sanitized,
          theme: storedPrefs.theme,
          colorTheme: storedPrefs.colorTheme,
        };
      }
      return sanitized;
    }
  } catch {
    // Corrupted JSON falls through to safe recovery below
  }

  return createEmptyData(prefs.theme, prefs.colorTheme);
}

export function saveAppData(data: PersistedAppData): void {
  try {
    safeSetItem(STORAGE_KEYS.APP_DATA, JSON.stringify(data));
  } catch {
    // Ignore serialization failures
  }
}

function createIdleChannel(minutes: number): TimerChannelState {
  const durationMs = Math.max(1, minutes) * 60_000;
  return {
    status: 'idle',
    totalDurationMs: durationMs,
    remainingMs: durationMs,
    endTimestamp: null,
  };
}

function sanitizeChannel(
  raw: unknown,
  defaultMinutes: number
): TimerChannelState {
  const fallback = createIdleChannel(defaultMinutes);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const status =
    obj.status === 'running' || obj.status === 'paused' ? obj.status : 'idle';
  const totalDurationMs =
    typeof obj.totalDurationMs === 'number' &&
    Number.isFinite(obj.totalDurationMs) &&
    obj.totalDurationMs > 0
      ? obj.totalDurationMs
      : fallback.totalDurationMs;
  const remainingMs =
    typeof obj.remainingMs === 'number' &&
    Number.isFinite(obj.remainingMs) &&
    obj.remainingMs >= 0
      ? obj.remainingMs
      : totalDurationMs;
  const endTimestamp =
    status === 'running' &&
    typeof obj.endTimestamp === 'number' &&
    Number.isFinite(obj.endTimestamp)
      ? obj.endTimestamp
      : null;

  if (status === 'running' && endTimestamp === null) {
    return {
      status: 'paused',
      totalDurationMs,
      remainingMs,
      endTimestamp: null,
    };
  }

  return {
    status,
    totalDurationMs,
    remainingMs,
    endTimestamp,
  };
}

export function loadTimerRuntime(
  defaultSubject: string,
  config: TimerConfig
): TimerRuntimeState {
  const fallback: TimerRuntimeState = {
    mode: 'focus',
    subject: defaultSubject,
    completedFocusMinutes: null,
    focus: createIdleChannel(config.focusMinutes),
    break: createIdleChannel(config.breakMinutes),
  };

  const raw = safeGetItem(STORAGE_KEYS.TIMER_RUNTIME);
  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const mode = parsed.mode === 'break' ? 'break' : 'focus';
    const subject =
      typeof parsed.subject === 'string' && parsed.subject.trim()
        ? parsed.subject.trim()
        : defaultSubject;
    const completedFocusMinutes =
      typeof parsed.completedFocusMinutes === 'number' &&
      Number.isFinite(parsed.completedFocusMinutes) &&
      parsed.completedFocusMinutes > 0
        ? parsed.completedFocusMinutes
        : null;

    // Dual-channel format
    if (
      (parsed.focus && typeof parsed.focus === 'object') ||
      (parsed.break && typeof parsed.break === 'object')
    ) {
      let focus = sanitizeChannel(parsed.focus, config.focusMinutes);
      let breakChannel = sanitizeChannel(parsed.break, config.breakMinutes);

      // Enforce mutual exclusion: at most one timer channel may be running
      if (focus.status === 'running' && breakChannel.status === 'running') {
        const now = Date.now();
        if (mode === 'break') {
          focus = {
            ...focus,
            status: 'paused',
            remainingMs: focus.endTimestamp
              ? Math.max(0, focus.endTimestamp - now)
              : focus.remainingMs,
            endTimestamp: null,
          };
        } else {
          breakChannel = {
            ...breakChannel,
            status: 'paused',
            remainingMs: breakChannel.endTimestamp
              ? Math.max(0, breakChannel.endTimestamp - now)
              : breakChannel.remainingMs,
            endTimestamp: null,
          };
        }
      }

      return {
        mode,
        subject,
        completedFocusMinutes,
        focus,
        break: breakChannel,
      };
    }

    // Legacy single-channel migration
    const legacyChannel = sanitizeChannel(
      parsed,
      mode === 'break' ? config.breakMinutes : config.focusMinutes
    );
    return {
      mode,
      subject,
      completedFocusMinutes,
      focus:
        mode === 'focus'
          ? legacyChannel
          : createIdleChannel(config.focusMinutes),
      break:
        mode === 'break'
          ? legacyChannel
          : createIdleChannel(config.breakMinutes),
    };
  } catch {
    return fallback;
  }
}

export function saveTimerRuntime(state: TimerRuntimeState): void {
  try {
    safeSetItem(STORAGE_KEYS.TIMER_RUNTIME, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function safeRemoveItem(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function loadUserName(): string | null {
  const raw = safeGetItem(STORAGE_KEYS.USER_NAME);
  if (!raw) return null;
  const checked = validateUserName(raw);
  return checked.valid && checked.value ? checked.value : null;
}

export function saveUserName(name: string | null): void {
  if (!name) {
    safeRemoveItem(STORAGE_KEYS.USER_NAME);
    return;
  }
  const checked = validateUserName(name);
  if (checked.valid && checked.value) {
    safeSetItem(STORAGE_KEYS.USER_NAME, checked.value);
  }
}

export function hasSeenWelcome(): boolean {
  return safeGetItem(STORAGE_KEYS.WELCOME_SEEN) === '1' || loadUserName() !== null;
}

export function markWelcomeSeen(): void {
  safeSetItem(STORAGE_KEYS.WELCOME_SEEN, '1');
}

/**
 * Validates an uploaded JSON backup file before restoring state.
 */
export function validateBackupJson(
  jsonText: string
): { valid: true; data: PersistedAppData } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const sanitized = sanitizePersistedData(parsed);
    if (!sanitized) {
      return {
        valid: false,
        error:
          'Invalid backup format. Expected a valid StudySprint JSON backup containing sessions.',
      };
    }
    return { valid: true, data: sanitized };
  } catch {
    return {
      valid: false,
      error: 'Could not parse JSON file. Please verify the file is valid JSON.',
    };
  }
}

/**
 * Generates an RFC-4180 CSV string for all logged study sessions.
 */
export function sessionsToCsv(sessions: StudySession[]): string {
  const escape = (val: string | number | undefined) => {
    const str = val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = [
    'ID',
    'Date',
    'Subject',
    'Duration (Minutes)',
    'Confidence (1-5)',
    'Topic',
    'Note',
  ];
  const rows = sessions.map((s) =>
    [
      escape(s.id),
      escape(s.date),
      escape(s.subject),
      escape(s.durationMinutes),
      escape(s.confidence),
      escape(s.topic),
      escape(s.note),
    ].join(',')
  );
  return [header.join(','), ...rows].join('\n');
}
