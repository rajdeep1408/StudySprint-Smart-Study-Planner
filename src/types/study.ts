export type AppTab = 'dashboard' | 'log' | 'history' | 'insights';

export type ThemeMode = 'light' | 'dark';

export type ColorThemeId =
  | 'paper'
  | 'ocean'
  | 'forest'
  | 'sunset'
  | 'lavender'
  | 'rose'
  | 'mint'
  | 'slate'
  | 'midnight'
  | 'high-contrast';

export interface StudySession {
  id: string;
  /** Local calendar date in YYYY-MM-DD format */
  date: string;
  /** Trimmed, case-normalized subject name */
  subject: string;
  /** Whole integer minutes between 1 and 1440 */
  durationMinutes: number;
  /** Confidence rating 1 (low) to 5 (high) */
  confidence: number;
  /** Optional topic tag (e.g., "Algebra") */
  topic?: string;
  /** Optional brief session note */
  note?: string;
  /** Epoch timestamp (ms) when the session was created */
  createdAt?: number;
}

export interface ExamItem {
  id: string;
  subject: string;
  title: string;
  /** Local calendar date in YYYY-MM-DD format (>= today when created) */
  date: string;
}

export type SubjectTargets = Record<string, number>;

export interface SubjectPreference {
  name: string;
  archived: boolean;
}

export interface TimerConfig {
  focusMinutes: number;
  breakMinutes: number;
  soundEnabled: boolean;
}

export type TimerMode = 'focus' | 'break';
export type TimerStatus = 'idle' | 'running' | 'paused';

export interface TimerChannelState {
  status: TimerStatus;
  totalDurationMs: number;
  remainingMs: number;
  /** Epoch timestamp (ms) when the running timer finishes */
  endTimestamp: number | null;
}

export interface TimerRuntimeState {
  mode: TimerMode;
  subject: string;
  /** Minutes completed in a focus block awaiting user log confirmation */
  completedFocusMinutes: number | null;
  focus: TimerChannelState;
  break: TimerChannelState;
}

export interface SubjectBreakdownItem {
  subject: string;
  minutes: number;
  sessionsCount: number;
  avgConfidence: number;
  percentage: number;
  color: string;
}

export interface WeakestSubjectInfo {
  subject: string;
  avgConfidence: number;
  lowestConfidence: number;
  totalMinutes: number;
  sessionsCount: number;
}

export interface InactivityAlert {
  subject: string;
  daysSinceLastSession: number;
  lastDate: string;
  message: string;
}

export interface ExtraAlert {
  id: string;
  kind: 'exam' | 'confidence' | 'target';
  severity: 'high' | 'medium';
  title: string;
  detail: string;
  subject: string;
}

export interface DayStripItem {
  dateKey: string;
  shortDay: string;
  dayNumber: string;
  totalMinutes: number;
  hasSession: boolean;
  isToday: boolean;
}

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  needsStudyToday: boolean;
  last14Days: DayStripItem[];
}

export type BadgeId =
  | 'first-step'
  | 'streak-3'
  | 'streak-7'
  | 'streak-14'
  | 'goal-getter'
  | 'marathon'
  | 'all-rounder'
  | 'confidence-climber'
  | 'century-club';

export interface BadgeStatus {
  id: BadgeId;
  title: string;
  description: string;
  conditionLabel: string;
  earned: boolean;
  detail?: string;
}

export interface WeeklyRecap {
  periodStart: string;
  periodEnd: string;
  totalMinutes: number;
  prevTotalMinutes: number;
  deltaMinutes: number;
  sessionsCount: number;
  prevSessionsCount: number;
  goalMinutes: number;
  goalPercent: number;
  mostStudiedSubject: string | null;
  mostStudiedMinutes: number;
  neglectedSubject: string | null;
  neglectedReason: string;
  bestDayKey: string | null;
  bestDayMinutes: number;
  avgConfidence: number | null;
  prevAvgConfidence: number | null;
  confidenceDelta: number | null;
  verdict: string;
}

export interface StudySuggestion {
  subject: string;
  suggestedMinutes: number;
  score: number;
  reason: string;
  avgConfidence: number | null;
  daysSinceLast: number | null;
  daysUntilExam: number | null;
}

export interface SubjectTargetProgress {
  subject: string;
  targetHours: number;
  loggedMinutes: number;
  percent: number;
  isBehind: boolean;
}

export interface DailyMinimumInfo {
  remainingMinutes: number;
  daysLeftInWeek: number;
  neededTodayMinutes: number;
  goalMet: boolean;
  message: string;
}

export interface ToastMessage {
  id: string;
  kind: 'undo' | 'badge' | 'info';
  title: string;
  subtitle?: string;
  undoPayload?: StudySession;
  durationMs?: number;
}

export interface PersistedAppData {
  sessions: StudySession[];
  weeklyGoalHours: number;
  exams: ExamItem[];
  subjectTargets: SubjectTargets;
  seenBadges: BadgeId[];
  timerConfig: TimerConfig;
  theme: ThemeMode;
  colorTheme: ColorThemeId;
}
