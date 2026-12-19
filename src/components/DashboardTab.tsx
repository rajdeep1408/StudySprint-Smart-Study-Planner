import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  AppTab,
  BadgeStatus,
  DailyMinimumInfo,
  ExamItem,
  ExtraAlert,
  InactivityAlert,
  StreakResult,
  StudySession,
  StudySuggestion,
  SubjectBreakdownItem,
  WeakestSubjectInfo,
} from '../types/study';
import {
  diffDaysLocal,
  formatDayAndDate,
  formatDecimalHours,
  formatDuration,
  formatShortDate,
  getTimeOfDayGreeting,
} from '../utils/dateUtils';
import { validateWeeklyGoal } from '../utils/validation';
import { SubjectChart } from './SubjectChart';

interface DashboardTabProps {
  todayKey: string;
  currentHour: number;
  userName: string | null;
  sessions: StudySession[];
  exams: ExamItem[];
  badges: BadgeStatus[];
  thisWeekMinutes: number;
  weeklyGoalHours: number;
  onUpdateWeeklyGoal: (hours: number) => void;
  subjectBreakdown: SubjectBreakdownItem[];
  avgConfidenceLast7Days: number | null;
  weakestSubject: WeakestSubjectInfo | null;
  inactivityAlerts: InactivityAlert[];
  extraAlerts: ExtraAlert[];
  dailyMinimum: DailyMinimumInfo;
  streak: StreakResult;
  suggestions: StudySuggestion[];
  onStartFocusForSubject: (subject: string, suggestedMinutes: number) => void;
  onGoToLog: (prefillSubject?: string) => void;
  onSelectTab: (tab: AppTab) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  todayKey,
  currentHour,
  userName,
  sessions,
  exams,
  badges,
  thisWeekMinutes,
  weeklyGoalHours,
  onUpdateWeeklyGoal,
  subjectBreakdown,
  avgConfidenceLast7Days,
  weakestSubject,
  inactivityAlerts,
  extraAlerts,
  dailyMinimum,
  streak,
  suggestions,
  onStartFocusForSubject,
  onGoToLog,
  onSelectTab,
}) => {
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(weeklyGoalHours));
  const [goalError, setGoalError] = useState<string | null>(null);

  const greetingPrefix = getTimeOfDayGreeting(currentHour);
  const cleanUserName = typeof userName === 'string' ? userName.trim() : '';
  const dashboardGreeting = cleanUserName
    ? `${greetingPrefix}, ${cleanUserName}!`
    : `${greetingPrefix}!`;

  const goalMinutes = Math.round(weeklyGoalHours * 60);
  const rawPct = goalMinutes > 0 ? Math.round((thisWeekMinutes / goalMinutes) * 100) : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const goalReached = goalMinutes > 0 && thisWeekMinutes >= goalMinutes;
  const shortfallMinutes = Math.max(0, goalMinutes - thisWeekMinutes);
  const sessionsLast7DaysCount = subjectBreakdown.reduce(
    (sum, item) => sum + item.sessionsCount,
    0
  );

  const recentSessions = useMemo(() => {
    return [...sessions]
      .sort((a, b) => {
        const dateCmp = b.date.localeCompare(a.date);
        if (dateCmp !== 0) return dateCmp;
        return (b.createdAt ?? 0) - (a.createdAt ?? 0);
      })
      .slice(0, 4);
  }, [sessions]);

  const nearestExam = useMemo(() => {
    const upcoming = exams
      .filter((exam) => diffDaysLocal(todayKey, exam.date) >= 0)
      .sort((a, b) => a.date.localeCompare(b.date));
    return upcoming[0] ?? null;
  }, [exams, todayKey]);

  const earnedBadgesCount = useMemo(
    () => badges.filter((b) => b.earned).length,
    [badges]
  );

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateWeeklyGoal(goalInput);
    if (!check.valid || check.value === undefined) {
      setGoalError(check.error ?? 'Invalid weekly goal.');
      return;
    }
    setGoalError(null);
    onUpdateWeeklyGoal(check.value);
    setEditingGoal(false);
  };

  return (
    <div className="space-y-6">
      {/* HERO OVERVIEW HEADER */}
      <section aria-labelledby="core-overview-heading" className="space-y-5">
        <div className="arrival-stage arrival-delay-0 hybrid-hero-glow surface-card rounded-2xl border border-hairline p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1.5">
              <p className="font-mono-num text-xs font-semibold tracking-wider text-cyan uppercase">
                Rolling 7 days ending {formatShortDate(todayKey)}
              </p>
              <h1
                id="core-overview-heading"
                className="font-display break-words text-2xl font-bold tracking-tight text-ink sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {dashboardGreeting}
              </h1>
              <p className="max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
                Weekly Study Overview · Track focus hours, subject balance, confidence trends, and urgent revision alerts at a glance.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onGoToLog()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent sm:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Log Session</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('log')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-surface/80 px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent sm:text-sm"
              >
                <Clock className="h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                <span>Focus Timer</span>
              </button>
            </div>
          </div>
        </div>

        {/* TOP-4 CORE KPI STRIP */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* 1. Total Studied (Last 7 Days) */}
          <div className="arrival-stage arrival-delay-1 surface-card rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                Total Studied (Last 7 Days)
              </p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="font-mono-num mt-3 text-3xl font-bold tracking-tight text-ink">
              {formatDuration(thisWeekMinutes)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              <span className="font-mono-num font-semibold text-cyan">
                {formatDecimalHours(thisWeekMinutes)}
              </span>{' '}
              across{' '}
              <span className="font-mono-num text-ink">
                {sessionsLast7DaysCount}
              </span>{' '}
              session{sessionsLast7DaysCount === 1 ? '' : 's'}
            </p>
          </div>

          {/* 2. Average Confidence (Last 7 Days) */}
          <div className="arrival-stage arrival-delay-2 surface-card rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                Average confidence (last 7 days)
              </p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-cyan">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            {avgConfidenceLast7Days !== null ? (
              <>
                <p className="font-mono-num mt-3 text-3xl font-bold tracking-tight text-ink">
                  {avgConfidenceLast7Days.toFixed(1)}
                  <span className="text-lg font-semibold text-muted">/5</span>
                </p>
                <div
                  aria-hidden="true"
                  className="mt-2.5 grid grid-cols-5 gap-1"
                >
                  {[1, 2, 3, 4, 5].map((step) => (
                    <span
                      key={step}
                      className={`h-1.5 rounded-full ${
                        avgConfidenceLast7Days >= step - 0.35
                          ? 'bg-accent'
                          : 'bg-track'
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted">
                  Mean rating across last 7 days
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-lg font-semibold text-ink">
                  No data yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Log a session in the last 7 days to compute average confidence.
                </p>
              </>
            )}
          </div>

          {/* 3. Weakest Subject (All Time) */}
          <div className="arrival-stage arrival-delay-3 surface-card rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                Weakest subject (all time)
              </p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            {weakestSubject ? (
              <>
                <p className="mt-3 truncate text-2xl font-bold tracking-tight text-ink">
                  {weakestSubject.subject}
                </p>
                <p className="font-mono-num mt-1.5 text-xs font-semibold text-warning">
                  {weakestSubject.subject} · avg{' '}
                  {weakestSubject.avgConfidence.toFixed(1)} · lowest{' '}
                  {weakestSubject.lowestConfidence}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {formatDuration(weakestSubject.totalMinutes)} total across{' '}
                  {weakestSubject.sessionsCount} session
                  {weakestSubject.sessionsCount === 1 ? '' : 's'}
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-lg font-semibold text-ink">
                  No data yet
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Log a session with a confidence rating to see your weakest subject.
                </p>
              </>
            )}
          </div>

          {/* 4. Weekly Goal Progress */}
          <div className="arrival-stage arrival-delay-4 surface-card rounded-2xl border border-hairline bg-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                Weekly Goal Progress
              </p>
              <button
                type="button"
                onClick={() => {
                  setGoalInput(String(weeklyGoalHours));
                  setGoalError(null);
                  setEditingGoal((prev) => !prev);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-accent transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>{editingGoal ? 'Cancel' : 'Edit goal'}</span>
              </button>
            </div>

            {editingGoal ? (
              <form onSubmit={handleSaveGoal} className="mt-3 space-y-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="weekly-goal-input" className="sr-only">
                    Weekly goal hours
                  </label>
                  <input
                    id="weekly-goal-input"
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="100"
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] shrink-0 rounded-xl bg-accent px-3.5 text-xs font-semibold text-on-accent hover:bg-accent-hover"
                  >
                    Save
                  </button>
                </div>
                {goalError ? (
                  <p role="alert" className="text-xs text-danger">
                    {goalError}
                  </p>
                ) : null}
              </form>
            ) : (
              <>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="font-mono-num text-3xl font-bold tracking-tight text-ink">
                    {rawPct}%
                  </span>
                  <span className="font-mono-num text-xs text-muted">
                    {formatDecimalHours(thisWeekMinutes)} / {weeklyGoalHours}h
                  </span>
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-track">
                  <div
                    role="progressbar"
                    aria-label="Weekly study goal progress"
                    aria-valuenow={rawPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className={`h-full rounded-full transition-all duration-200 ${
                      goalReached ? 'bg-success-solid' : 'bg-accent'
                    }`}
                    style={{ width: `${clampedPct}%` }}
                  />
                </div>

                <div className="mt-2 flex items-center justify-between text-xs">
                  {goalReached ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Goal reached
                    </span>
                  ) : (
                    <span className="text-muted">
                      {formatDuration(shortfallMinutes)} left to target
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* SUBJECT CHART + STREAK SIDE-BY-SIDE ON WIDE SCREENS */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="arrival-stage arrival-delay-5 surface-card rounded-2xl border border-hairline bg-surface p-5 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-ink">
                Study Time by Subject (Last 7 Days)
              </h2>
              <span className="font-mono-num text-xs text-muted">
                {subjectBreakdown.length} active subject
                {subjectBreakdown.length === 1 ? '' : 's'}
              </span>
            </div>
            <SubjectChart
              data={subjectBreakdown}
              onQuickLog={() => onGoToLog()}
            />
          </div>

          {/* STUDY STREAK COUNTER */}
          <section
            aria-labelledby="streak-heading"
            className="arrival-stage arrival-delay-6 surface-card flex flex-col justify-between rounded-2xl border border-hairline bg-surface p-5 lg:col-span-5"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2
                    id="streak-heading"
                    className="font-display flex items-center gap-2 text-lg font-bold text-ink"
                  >
                    <Flame
                      className="h-5 w-5 text-warning"
                      aria-hidden="true"
                    />
                    <span>Study Streak</span>
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {streak.needsStudyToday
                      ? 'Study today to keep your streak!'
                      : streak.studiedToday
                        ? 'Today logged — streak secured.'
                        : 'Log a session today to start a new streak.'}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-mono-num text-2xl font-bold text-ink">
                      {streak.currentStreak}d
                    </p>
                    <p className="text-[11px] text-muted">Current</p>
                  </div>
                  <div className="h-8 w-px bg-hairline" />
                  <div className="text-right">
                    <p className="font-mono-num text-2xl font-bold text-ink">
                      {streak.longestStreak}d
                    </p>
                    <p className="text-[11px] text-muted">Longest</p>
                  </div>
                </div>
              </div>

              {/* 14-day mini calendar strip */}
              <div className="mt-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-muted">
                    Last 14 days
                  </p>
                  <p className="text-[11px] text-muted">
                    Filled = studied · Outlined = Today
                  </p>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {streak.last14Days.map((day) => {
                    const isTodayStudied = day.isToday && day.hasSession;
                    return (
                      <div
                        key={day.dateKey}
                        aria-current={day.isToday ? 'date' : undefined}
                        data-today={day.isToday ? 'true' : undefined}
                        data-studied={day.hasSession ? 'true' : 'false'}
                        title={`${day.isToday ? 'Today (' + formatShortDate(day.dateKey) + ')' : formatShortDate(day.dateKey)}: ${
                          day.hasSession ? formatDuration(day.totalMinutes) : 'No session'
                        }`}
                        className={`flex flex-col items-center rounded-xl border py-1.5 text-center ${
                          isTodayStudied
                            ? 'border-success-border bg-success-soft ring-1 ring-success-solid/40'
                            : day.isToday
                              ? 'border-accent bg-accent-soft ring-1 ring-accent/40'
                              : 'border-hairline bg-canvas/80'
                        }`}
                      >
                        <span
                          className={`text-[10px] leading-tight ${
                            isTodayStudied
                              ? 'font-bold text-success'
                              : day.isToday
                                ? 'font-bold text-accent'
                                : 'text-muted'
                          }`}
                        >
                          {day.isToday ? 'Today' : day.shortDay}
                        </span>
                        <span
                          aria-label={`${day.isToday ? 'Today, ' : ''}${formatShortDate(day.dateKey)}: ${
                            day.hasSession ? `${day.totalMinutes} minutes` : 'no study'
                          }`}
                          className={`my-1.5 h-2.5 w-2.5 rounded-full ${
                            isTodayStudied
                              ? 'bg-success-solid ring-2 ring-success-solid ring-offset-2 ring-offset-success-soft'
                              : day.hasSession
                                ? 'bg-accent'
                                : 'border border-muted bg-transparent'
                          } ${
                            day.isToday && !day.hasSession
                              ? 'ring-2 ring-accent ring-offset-2 ring-offset-accent-soft'
                              : ''
                          }`}
                        />
                        <span className="font-mono-num text-[10px] font-medium text-ink">
                          {day.dayNumber}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact Milestone & Exam Footer inside Streak panel */}
            <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-hairline pt-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onSelectTab('insights')}
                className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas/70 px-3 py-2.5 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Award className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-ink">
                      Achievements
                    </span>
                    <span className="font-mono-num block text-[11px] text-muted">
                      {earnedBadgesCount} / {badges.length} unlocked
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('history')}
                className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas/70 px-3 py-2.5 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Calendar className="h-4 w-4 shrink-0 text-cyan" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-ink">
                      {nearestExam ? nearestExam.title : 'Next Exam'}
                    </span>
                    <span className="font-mono-num block truncate text-[11px] text-muted">
                      {nearestExam
                        ? `${nearestExam.subject} · ${
                            diffDaysLocal(todayKey, nearestExam.date) === 0
                              ? 'Today'
                              : `${diffDaysLocal(todayKey, nearestExam.date)}d left`
                          }`
                        : 'None scheduled'}
                    </span>
                  </span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </section>

      {/* SMART ALERTS & DAILY TARGET SECTION (Directly below core items) */}
      <section aria-labelledby="smart-alerts-heading" className="arrival-stage arrival-delay-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="smart-alerts-heading"
            className="font-display flex items-center gap-2 text-lg font-bold text-ink"
          >
            <Target className="h-5 w-5 text-cyan" aria-hidden="true" />
            <span>Smart Alerts & Daily Target</span>
          </h2>
          <span className="font-mono-num text-xs text-muted">
            {inactivityAlerts.length + extraAlerts.length + 1} active notice
            {inactivityAlerts.length + extraAlerts.length === 0 ? '' : 's'}
          </span>
        </div>

        <div className="space-y-2.5">
          {/* Weekly Target Alert (Info when target open, Success when achieved) */}
          <div
            role="status"
            className={`surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-ink ${
              shortfallMinutes > 0
                ? 'border-info-border bg-info-soft'
                : 'border-success-border bg-success-soft'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {shortfallMinutes > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-info-border bg-surface px-2 py-0.5 text-[11px] font-bold tracking-wide text-info uppercase">
                    <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Info</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-success-border bg-surface px-2 py-0.5 text-[11px] font-bold tracking-wide text-success uppercase">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Success</span>
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-ink">
                {shortfallMinutes > 0
                  ? `You're ${formatDuration(shortfallMinutes)} short of this week's target.`
                  : 'Target achieved'}
              </p>
              <p className="text-xs text-muted">
                {dailyMinimum.message}
                {!dailyMinimum.goalMet
                  ? ` (${formatDuration(dailyMinimum.remainingMinutes)} remaining across ${dailyMinimum.daysLeftInWeek} day${dailyMinimum.daysLeftInWeek === 1 ? '' : 's'} left this week).`
                  : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToLog()}
              className={`min-h-[44px] shrink-0 rounded-xl border bg-surface px-4 text-xs font-semibold transition-colors hover:bg-subtle ${
                shortfallMinutes > 0
                  ? 'border-info-border text-info'
                  : 'border-success-border text-success'
              }`}
            >
              Log a session
            </button>
          </div>

          {/* Exact Inactivity Alerts (N >= 3 days) — Warning */}
          {inactivityAlerts.map((alert) => (
            <div
              key={alert.subject}
              role="alert"
              className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-border bg-warning-soft px-4 py-3.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-warning-border bg-surface px-2 py-0.5 text-[11px] font-bold tracking-wide text-warning uppercase">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Warning</span>
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">
                  {alert.message}
                </p>
                <p className="text-xs text-muted">
                  Last session recorded on {formatShortDate(alert.lastDate)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onGoToLog(alert.subject)}
                className="min-h-[44px] shrink-0 rounded-xl border border-warning-border bg-surface px-4 text-xs font-semibold text-warning transition-colors hover:bg-subtle"
              >
                Log a {alert.subject} session
              </button>
            </div>
          ))}

          {/* Exam Urgency & Subject Target Alerts — Warning */}
          {extraAlerts.map((extra) => (
            <div
              key={extra.id}
              role="alert"
              className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-border bg-warning-soft px-4 py-3.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md border border-warning-border bg-surface px-2 py-0.5 text-[11px] font-bold tracking-wide text-warning uppercase">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Warning</span>
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink">
                  {extra.title}
                </p>
                <p className="text-xs text-muted">{extra.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onStartFocusForSubject(extra.subject, 40)}
                className="min-h-[44px] shrink-0 rounded-xl border border-warning-border bg-surface px-4 text-xs font-semibold text-warning transition-colors hover:bg-subtle"
              >
                Focus on {extra.subject}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* TODAY'S STUDY PLAN & RECENT STUDY ACTIVITY */}
      <div className="arrival-stage arrival-delay-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Today's Study Plan (Smart Revision Suggestions) */}
        <section
          aria-labelledby="study-plan-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2
              id="study-plan-heading"
              className="font-display text-lg font-bold text-ink"
            >
              Today&apos;s Study Plan
            </h2>
            <span className="text-xs text-muted">Top 3 priorities</span>
          </div>

          <div className="space-y-2.5">
            {suggestions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas/70 px-4 py-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  No revision priorities yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Select subjects in Settings or log a study session to generate tailored recommendations.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onGoToLog()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Log Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTab('insights')}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
                  >
                    <span>Manage Subjects</span>
                  </button>
                </div>
              </div>
            ) : (
              suggestions.map((item, idx) => (
                <div
                  key={item.subject}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-canvas/80 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <span className="font-mono-num text-xs text-cyan">
                        0{idx + 1}.
                      </span>
                      <span className="truncate">{item.subject}</span>
                      <span className="text-xs font-normal text-muted">
                        · Suggested {item.suggestedMinutes}m
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{item.reason}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onStartFocusForSubject(item.subject, item.suggestedMinutes)
                    }
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Start</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Recent Study Activity */}
        <section
          aria-labelledby="recent-activity-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2
              id="recent-activity-heading"
              className="font-display text-lg font-bold text-ink"
            >
              Recent Study Activity
            </h2>
            {sessions.length > 0 ? (
              <button
                type="button"
                onClick={() => onSelectTab('history')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-accent transition-colors hover:bg-subtle"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {recentSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas/70 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-ink">
                No study sessions logged yet
              </p>
              <p className="mt-1 text-xs text-muted">
                Record your first study block to see recent progress here.
              </p>
              <button
                type="button"
                onClick={() => onGoToLog()}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Log first session</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {recentSessions.map((session) => {
                const isToday = session.date === todayKey;
                return (
                  <div
                    key={session.id}
                    data-today={isToday ? 'true' : undefined}
                    className={`flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 ${
                      isToday
                        ? 'my-1 rounded-xl border border-accent/35 bg-accent-soft/55 px-3 py-2.5 first:pt-2.5 last:pb-2.5'
                        : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">
                          {session.subject}
                          {session.topic ? (
                            <span className="font-normal text-cyan">
                              {' · '}
                              {session.topic}
                            </span>
                          ) : null}
                        </p>
                        {isToday ? (
                          <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent uppercase">
                            Today
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        <span
                          className={`font-mono-num ${
                            isToday ? 'font-semibold text-accent' : ''
                          }`}
                        >
                          {formatDayAndDate(session.date)}
                        </span>
                        {' · '}
                        <span className="font-mono-num">
                          Confidence {session.confidence}/5
                        </span>
                      </p>
                    </div>
                    <span className="font-mono-num shrink-0 text-sm font-bold text-ink">
                      {formatDuration(session.durationMinutes)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
