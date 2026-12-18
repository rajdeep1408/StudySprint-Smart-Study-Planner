import {
  BadgeId,
  ColorThemeId,
  ExamItem,
  PersistedAppData,
  StudySession,
  SubjectPreference,
  SubjectTargets,
  ThemeMode,
  TimerChannelState,
  TimerConfig,
  TimerRuntimeState,
} from '../types/study';
import { computeBadges } from './analytics';
import { offsetLocalDateKey, parseLocalDateKey } from './dateUtils';
import { DEFAULT_COLOR_THEME, isValidColorTheme } from './themes';
import {
  DEMO_SUBJECTS,
  MAX_SUBJECT_NAME_LENGTH,
  normalizeSubject,
  validateUserName,
} from './validation';

const STORAGE_KEYS = {
  APP_DATA: 'studysprint_app_data_v1',
  TIMER_RUNTIME: 'studysprint_timer_runtime_v1',
  THEME_PREFS: 'studysprint_theme_prefs_v1',
  USER_NAME: 'studysprint_user_name_v1',
  WELCOME_SEEN: 'studysprint_welcome_seen_v1',
  USER_SUBJECTS: 'studysprint_subjects_v1',
};

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  focusMinutes: 25,
  breakMinutes: 5,
  soundEnabled: false,
};

const SAMPLE_TOPIC_LIBRARY: Record<
  string,
  { topics: string[]; notes: string[]; examTitle: string }
> = {
  mathematics: {
    topics: [
      'Integration by Parts',
      'Differential Equations',
      'Chain Rule & Implicit Differentiation',
    ],
    notes: [
      'Completed practice problem set #4 with fewer hints.',
      'Worked through separable equations and boundary values.',
      'Reviewed nested derivative steps and error checks.',
    ],
    examTitle: 'Calculus Midterm',
  },
  physics: {
    topics: [
      'Newtonian Mechanics & Torque',
      'Electromagnetic Induction',
      'Harmonic Oscillations',
    ],
    notes: [
      'Solved free-body equilibrium problems and rotational inertia.',
      'Derived Faraday flux examples and Lenz direction rules.',
      'Need to review phase shift formulas and wave energy.',
    ],
    examTitle: 'Mechanics & Electromagnetism Quiz',
  },
  chemistry: {
    topics: [
      'Chemical Equilibrium & Le Chatelier',
      'Thermodynamics & Gibbs Free Energy',
      'Acid-Base Titration Curves',
    ],
    notes: [
      'Need to revisit Kp/Kc conversions and buffer calculations.',
      'Completed enthalpy and entropy sign-convention drills.',
      'Balanced redox half-reactions in acidic solution.',
    ],
    examTitle: 'Equilibrium & Thermodynamics Quiz',
  },
  biology: {
    topics: [
      'Cellular Respiration & ATP Yield',
      'DNA Replication & Transcription',
      'Enzyme Kinetics',
    ],
    notes: [
      'Need to revisit Krebs cycle steps and electron transport chain.',
      'Annotated operon regulation diagrams.',
      'Reviewed competitive vs non-competitive inhibition.',
    ],
    examTitle: 'Cell Energetics & Genetics Quiz',
  },
  english: {
    topics: [
      'Rhetorical Analysis',
      'Literary Devices & Tone',
      'Argumentative Essay Structure',
    ],
    notes: [
      'Outlined thesis and two body paragraphs.',
      'Annotated chapter 5 passage for recurring motifs.',
      'Drafted topic sentences and textual evidence links.',
    ],
    examTitle: 'Analytical Writing Assessment',
  },
  'computer science': {
    topics: [
      'Binary Trees & Heaps',
      'Graph Traversal (BFS/DFS)',
      'Recursion & Memoization',
    ],
    notes: [
      'Completed today’s warm-up traversal practice.',
      'Implemented shortest-path solver and edge tests.',
      'Solved dynamic programming warmups with memo tables.',
    ],
    examTitle: 'Algorithms & Data Structures Test',
  },
  history: {
    topics: [
      'Industrial Revolution Causes',
      '19th Century Trade Policy',
      'Primary Source Evaluation',
    ],
    notes: [
      'Reviewed primary source timeline and key treaties.',
      'Completed chronological flashcard drill.',
      'Compared economic shifts across regions.',
    ],
    examTitle: 'Modern History Source Paper',
  },
  geography: {
    topics: [
      'Plate Tectonics & Landforms',
      'Atmospheric Circulation',
      'Urbanization Case Studies',
    ],
    notes: [
      'Mapped convergent boundary features and volcanic arcs.',
      'Reviewed Hadley cell pressure belts and monsoons.',
      'Summarized regional population growth indicators.',
    ],
    examTitle: 'Physical & Human Geography Exam',
  },
};

function getSampleMeta(subject: string, slotIndex: number): {
  topic: string;
  note: string;
  examTitle: string;
} {
  const known = SAMPLE_TOPIC_LIBRARY[subject.trim().toLowerCase()];
  if (known) {
    return {
      topic: known.topics[slotIndex % known.topics.length],
      note: known.notes[slotIndex % known.notes.length],
      examTitle: known.examTitle,
    };
  }
  const fallbackTopics = [
    `${subject} Core Concepts`,
    `${subject} Problem Solving`,
    `${subject} Active Recall Review`,
  ];
  const fallbackNotes = [
    `Worked through key ${subject} practice questions and summary notes.`,
    `Reviewed challenging ${subject} sections and tagged follow-ups.`,
    `Completed timed ${subject} concept check.`,
  ];
  return {
    topic: fallbackTopics[slotIndex % fallbackTopics.length],
    note: fallbackNotes[slotIndex % fallbackNotes.length],
    examTitle: `${subject} Assessment`,
  };
}

/**
 * Generates realistic fictional sample data with dates RELATIVE TO TODAY
 * so analytics, charts, 7-day streaks, badges, inactivity alerts (N >= 3 days),
 * exam alerts, and revision recommendations all populate cleanly.
 * Adapts to selectedSubjects when provided, or uses DEMO_SUBJECTS by default.
 */
export function createSampleData(
  todayKey: string,
  preserveTheme: ThemeMode = 'light',
  preserveColorTheme: ColorThemeId = DEFAULT_COLOR_THEME,
  selectedSubjects?: string[]
): PersistedAppData {
  const pool =
    selectedSubjects && selectedSubjects.length > 0
      ? selectedSubjects
      : DEMO_SUBJECTS;
  const pick = (idx: number) => pool[idx % pool.length];

  // Ensure slot 2 is a distinct subject from today's/recent slots when >= 3 subjects exist,
  // so its -5 day inactivity alert reliably triggers.
  const sPrimary = pick(4 % pool.length); // Computer Science in DEMO_SUBJECTS
  const sMath = pick(0); // Mathematics
  const sInactive = pick(2); // Chemistry in DEMO_SUBJECTS (last studied 5 days ago)
  const sFourth = pick(3); // English in DEMO_SUBJECTS
  const sPhysics = pick(1); // Physics in DEMO_SUBJECTS

  const baseNow = Date.now();
  const sampleSessions: StudySession[] = [
    {
      id: 'sample-0',
      date: offsetLocalDateKey(todayKey, 0),
      subject: sPrimary,
      durationMinutes: 45,
      confidence: 5,
      topic: getSampleMeta(sPrimary, 0).topic,
      note: getSampleMeta(sPrimary, 0).note,
      createdAt: baseNow,
    },
    {
      id: 'sample-1',
      date: offsetLocalDateKey(todayKey, -1),
      subject: sMath,
      durationMinutes: 90,
      confidence: 4,
      topic: getSampleMeta(sMath, 0).topic,
      note: getSampleMeta(sMath, 0).note,
      createdAt: baseNow - 1 * 60_000,
    },
    {
      id: 'sample-2',
      date: offsetLocalDateKey(todayKey, -1),
      subject: sFourth,
      durationMinutes: 45,
      confidence: 4,
      topic: getSampleMeta(sFourth, 0).topic,
      note: getSampleMeta(sFourth, 0).note,
      createdAt: baseNow - 2 * 60_000,
    },
    {
      id: 'sample-3',
      date: offsetLocalDateKey(todayKey, -2),
      subject: sPrimary,
      durationMinutes: 105,
      confidence: 5,
      topic: getSampleMeta(sPrimary, 1).topic,
      note: getSampleMeta(sPrimary, 1).note,
      createdAt: baseNow - 3 * 60_000,
    },
    {
      id: 'sample-4',
      date: offsetLocalDateKey(todayKey, -3),
      subject: sPhysics,
      durationMinutes: 60,
      confidence: 3,
      topic: getSampleMeta(sPhysics, 0).topic,
      note: getSampleMeta(sPhysics, 0).note,
      createdAt: baseNow - 4 * 60_000,
    },
    {
      id: 'sample-5',
      date: offsetLocalDateKey(todayKey, -4),
      subject: sMath,
      durationMinutes: 75,
      confidence: 3,
      topic: getSampleMeta(sMath, 1).topic,
      note: getSampleMeta(sMath, 1).note,
      createdAt: baseNow - 5 * 60_000,
    },
    {
      id: 'sample-6',
      date: offsetLocalDateKey(todayKey, -5),
      subject: sInactive,
      durationMinutes: 60,
      confidence: 2,
      topic: getSampleMeta(sInactive, 0).topic,
      note: getSampleMeta(sInactive, 0).note,
      createdAt: baseNow - 6 * 60_000,
    },
    {
      id: 'sample-7',
      date: offsetLocalDateKey(todayKey, -6),
      subject: sFourth,
      durationMinutes: 75,
      confidence: 4,
      topic: getSampleMeta(sFourth, 1).topic,
      note: getSampleMeta(sFourth, 1).note,
      createdAt: baseNow - 7 * 60_000,
    },
    {
      id: 'sample-8',
      date: offsetLocalDateKey(todayKey, -8),
      subject: sMath,
      durationMinutes: 80,
      confidence: 2,
      topic: getSampleMeta(sMath, 2).topic,
      note: getSampleMeta(sMath, 2).note,
      createdAt: baseNow - 8 * 60_000,
    },
    {
      id: 'sample-9',
      date: offsetLocalDateKey(todayKey, -9),
      subject: sPrimary,
      durationMinutes: 90,
      confidence: 4,
      topic: getSampleMeta(sPrimary, 2).topic,
      note: getSampleMeta(sPrimary, 2).note,
      createdAt: baseNow - 9 * 60_000,
    },
    {
      id: 'sample-10',
      date: offsetLocalDateKey(todayKey, -10),
      subject: sPhysics,
      durationMinutes: 50,
      confidence: 3,
      topic: getSampleMeta(sPhysics, 1).topic,
      note: getSampleMeta(sPhysics, 1).note,
      createdAt: baseNow - 10 * 60_000,
    },
    {
      id: 'sample-11',
      date: offsetLocalDateKey(todayKey, -11),
      subject: sInactive,
      durationMinutes: 55,
      confidence: 2,
      topic: getSampleMeta(sInactive, 1).topic,
      note: getSampleMeta(sInactive, 1).note,
      createdAt: baseNow - 11 * 60_000,
    },
    {
      id: 'sample-12',
      date: offsetLocalDateKey(todayKey, -12),
      subject: sFourth,
      durationMinutes: 60,
      confidence: 3,
      topic: getSampleMeta(sFourth, 2).topic,
      note: getSampleMeta(sFourth, 2).note,
      createdAt: baseNow - 12 * 60_000,
    },
  ];

  const weeklyGoalHours = 12;
  const sampleExams: ExamItem[] = [
    {
      id: 'exam-sample-1',
      subject: sInactive,
      title: getSampleMeta(sInactive, 0).examTitle,
      date: offsetLocalDateKey(todayKey, 4),
    },
    {
      id: 'exam-sample-2',
      subject: sMath,
      title: getSampleMeta(sMath, 0).examTitle,
      date: offsetLocalDateKey(todayKey, 11),
    },
  ];

  const sampleTargets: SubjectTargets = {};
  sampleTargets[sMath] = 4;
  sampleTargets[sInactive] = 3;
  sampleTargets[sPhysics] = 2.5;
  sampleTargets[sPrimary] = 3;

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

export function createIdleTimerRuntime(
  defaultSubject = '',
  config: TimerConfig = DEFAULT_TIMER_CONFIG
): TimerRuntimeState {
  return {
    mode: 'focus',
    subject: defaultSubject,
    completedFocusMinutes: null,
    focus: createIdleChannel(config.focusMinutes),
    break: createIdleChannel(config.breakMinutes),
  };
}

export function clearAllStudySprintStorage(): void {
  for (const key of Object.values(STORAGE_KEYS)) {
    safeRemoveItem(key);
  }
}

export function hasSeenWelcome(): boolean {
  return (
    safeGetItem(STORAGE_KEYS.WELCOME_SEEN) === '1' ||
    loadUserName() !== null ||
    (loadSubjectPreferences()?.length ?? 0) > 0
  );
}

export function markWelcomeSeen(): void {
  safeSetItem(STORAGE_KEYS.WELCOME_SEEN, '1');
}

function sanitizeSubjectList(raw: unknown): SubjectPreference[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: SubjectPreference[] = [];

  for (const item of raw) {
    let rawName = '';
    let archived = false;
    if (typeof item === 'string') {
      rawName = item;
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      rawName = typeof obj.name === 'string' ? obj.name : '';
      archived = Boolean(obj.archived);
    }
    const clean = rawName.trim().replace(/\s+/g, ' ');
    if (!clean || clean.length > MAX_SUBJECT_NAME_LENGTH) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ name: clean, archived });
  }
  return result;
}

export function loadSubjectPreferences(): SubjectPreference[] | null {
  const raw = safeGetItem(STORAGE_KEYS.USER_SUBJECTS);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return sanitizeSubjectList(parsed);
  } catch {
    return null;
  }
}

export function saveSubjectPreferences(subjects: SubjectPreference[]): void {
  try {
    const sanitized = sanitizeSubjectList(subjects);
    safeSetItem(STORAGE_KEYS.USER_SUBJECTS, JSON.stringify(sanitized));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Backward-compatible migration for existing users who already have study sessions,
 * exams, or targets saved in localStorage before subject preferences were introduced.
 */
export function migrateExistingSubjects(
  appData: PersistedAppData
): SubjectPreference[] | null {
  const existing = loadSubjectPreferences();
  if (existing !== null) return existing;

  const seen = new Set<string>();
  const discovered: SubjectPreference[] = [];
  const collect = (rawName: string) => {
    const clean = rawName.trim().replace(/\s+/g, ' ');
    if (!clean || clean.length > MAX_SUBJECT_NAME_LENGTH) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    discovered.push({ name: clean, archived: false });
  };

  for (const s of appData.sessions) collect(s.subject);
  for (const e of appData.exams) collect(e.subject);
  for (const subj of Object.keys(appData.subjectTargets)) collect(subj);

  if (discovered.length > 0) {
    saveSubjectPreferences(discovered);
    markWelcomeSeen();
    return discovered;
  }

  return null;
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
