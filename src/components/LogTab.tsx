import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  Check,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import {
  StudySession,
  TimerConfig,
  TimerMode,
  TimerRuntimeState,
} from '../types/study';
import { formatTimerClock } from '../utils/dateUtils';
import { normalizeSubject, validateSessionInput } from '../utils/validation';

interface LogTabProps {
  todayKey: string;
  activeSubjects: string[];
  availableSubjects: string[];
  prefillSubject?: string;
  onAddSession: (session: Omit<StudySession, 'id'>) => void;
  timerConfig: TimerConfig;
  timerState: TimerRuntimeState;
  onUpdateTimerConfig: (next: TimerConfig) => void;
  onSwitchTimerMode: (mode: TimerMode) => void;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResetTimer: (mode?: TimerMode) => void;
  onChangeTimerSubject: (subject: string) => void;
  onDismissCompletedTimer: () => void;
}

const CONFIDENCE_LABELS: Record<number, string> = {
  1: '1 · Struggling',
  2: '2 · Shaky',
  3: '3 · Fair',
  4: '4 · Solid',
  5: '5 · Mastered',
};

export const LogTab: React.FC<LogTabProps> = ({
  todayKey,
  activeSubjects,
  availableSubjects,
  prefillSubject,
  onAddSession,
  timerConfig,
  timerState,
  onUpdateTimerConfig,
  onSwitchTimerMode,
  onStartTimer,
  onPauseTimer,
  onResetTimer,
  onChangeTimerSubject,
  onDismissCompletedTimer,
}) => {
  // Manual session form state
  const [date, setDate] = useState(todayKey);
  const [subject, setSubject] = useState(prefillSubject || '');
  const [minutes, setMinutes] = useState('45');
  const [confidence, setConfidence] = useState<number>(3);
  const [topic, setTopic] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Completed focus timer save-to-log state
  const [timerConfidence, setTimerConfidence] = useState<number>(4);
  const [timerTopic, setTimerTopic] = useState('');
  const [timerNote, setTimerNote] = useState('');

  // Custom Pomodoro duration inputs
  const [customFocusInput, setCustomFocusInput] = useState(
    String(timerConfig.focusMinutes)
  );
  const [customBreakInput, setCustomBreakInput] = useState(
    String(timerConfig.breakMinutes)
  );
  const [timerConfigError, setTimerConfigError] = useState<string | null>(null);

  useEffect(() => {
    if (prefillSubject) {
      setSubject(prefillSubject);
    }
  }, [prefillSubject]);

  useEffect(() => {
    setDate(todayKey);
  }, [todayKey]);

  useEffect(() => {
    setCustomFocusInput(String(timerConfig.focusMinutes));
    setCustomBreakInput(String(timerConfig.breakMinutes));
  }, [timerConfig.focusMinutes, timerConfig.breakMinutes]);

  const subjectChips = activeSubjects;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateSessionInput(
      {
        date,
        subject,
        durationMinutes: minutes,
        confidence,
        topic,
        note,
      },
      todayKey,
      availableSubjects
    );

    if (!result.valid || !result.parsed) {
      setFormErrors(result.errors);
      setSavedFeedback(null);
      return;
    }

    setFormErrors({});
    onAddSession(result.parsed);
    setSavedFeedback(
      `Saved ${result.parsed.durationMinutes}m of ${result.parsed.subject}.`
    );
    setTopic('');
    setNote('');
  };

  const handleApplyTimerDurations = (
    focusVal: string | number,
    breakVal: string | number
  ) => {
    const f = Number(String(focusVal).trim());
    const b = Number(String(breakVal).trim());
    if (
      !Number.isInteger(f) ||
      f < 1 ||
      f > 180 ||
      !Number.isInteger(b) ||
      b < 1 ||
      b > 60
    ) {
      setTimerConfigError(
        'Focus must be 1–180 whole minutes and break 1–60 whole minutes.'
      );
      return;
    }
    setTimerConfigError(null);
    onUpdateTimerConfig({
      ...timerConfig,
      focusMinutes: f,
      breakMinutes: b,
    });
  };

  const handleSaveCompletedTimer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timerState.completedFocusMinutes) return;

    const cleanSubject =
      normalizeSubject(timerState.subject, availableSubjects) ||
      activeSubjects[0] ||
      availableSubjects[0] ||
      'General Study';

    onAddSession({
      date: todayKey,
      subject: cleanSubject,
      durationMinutes: Math.min(1440, Math.max(1, timerState.completedFocusMinutes)),
      confidence: timerConfidence,
      topic: timerTopic.trim() || undefined,
      note: timerNote.trim() || undefined,
    });

    setTimerTopic('');
    setTimerNote('');
    onDismissCompletedTimer();
  };

  const activeTimer = timerState[timerState.mode];

  const progressRatio =
    activeTimer.totalDurationMs > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((activeTimer.totalDurationMs - activeTimer.remainingMs) /
                activeTimer.totalDurationMs) *
                100
            )
          )
        )
      : 0;

  const ringRadius = 74;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (progressRatio / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1
          id="manual-log-heading"
          className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          Log Study Session
        </h1>
        <p className="text-xs text-muted sm:text-sm">
          Record a completed study block or launch a live Pomodoro focus session. Subject names are trimmed and matched case-insensitively.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT: Manual Study Session Logger */}
        <section
          aria-labelledby="manual-log-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 border-b border-hairline pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Session Details
              </h2>
              <p className="text-xs text-muted">
                All fields are validated before saving to your browser.
              </p>
            </div>
          </div>

          <form onSubmit={handleManualSubmit} noValidate className="mt-5 space-y-5">
            {/* Subject */}
            <div>
              <label
                htmlFor="session-subject"
                className="block text-sm font-semibold text-ink"
              >
                Subject
              </label>
              <input
                id="session-subject"
                type="text"
                list="subject-suggestions"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={
                  subjectChips.length > 0
                    ? `e.g., ${subjectChips.slice(0, 2).join(', ')}`
                    : 'Enter a subject name'
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none"
              />
              <datalist id="subject-suggestions">
                {subjectChips.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>

              {/* Quick pick subject buttons */}
              {subjectChips.length > 0 ? (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {subjectChips.map((chip) => {
                    const isPicked =
                      subject.trim().toLowerCase() === chip.toLowerCase();
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setSubject(chip)}
                        className={`min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                          isPicked
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-hairline bg-canvas text-muted hover:bg-subtle hover:text-ink'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  No active subjects configured. Type any subject above or manage subjects in Insights &amp; Rewards.
                </p>
              )}
              {formErrors.subject ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                  {formErrors.subject}
                </p>
              ) : null}
            </div>

            {/* Date & Duration */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="session-date"
                  className="block text-sm font-semibold text-ink"
                >
                  Date
                </label>
                <input
                  id="session-date"
                  type="date"
                  max={todayKey}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none"
                />
                {formErrors.date ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                    {formErrors.date}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="session-minutes"
                  className="block text-sm font-semibold text-ink"
                >
                  Duration (minutes)
                </label>
                <input
                  id="session-minutes"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  step={1}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  placeholder="45"
                  className="font-mono-num mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none"
                />
                {formErrors.durationMinutes ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                    {formErrors.durationMinutes}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Confidence Rating */}
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="block text-sm font-semibold text-ink">
                  Confidence Rating (1–5)
                </span>
                <span className="text-xs font-medium text-muted">
                  {CONFIDENCE_LABELS[confidence]}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setConfidence(score)}
                    aria-pressed={confidence === score}
                    className={`font-mono-num min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      confidence === score
                        ? 'border-accent bg-accent text-on-accent shadow-xs'
                        : 'border-hairline bg-canvas text-ink hover:bg-subtle'
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
              {formErrors.confidence ? (
                <p role="alert" className="mt-1 text-xs font-medium text-danger">
                  {formErrors.confidence}
                </p>
              ) : null}
            </div>

            {/* Optional Topic Tag & Note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="session-topic"
                  className="block text-sm font-semibold text-ink"
                >
                  Topic Tag <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="session-topic"
                  type="text"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Algebra, Krebs Cycle"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="session-note"
                  className="block text-sm font-semibold text-ink"
                >
                  Short Note <span className="font-normal text-muted">(optional)</span>
                </label>
                <input
                  id="session-note"
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Key takeaway or next step"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {savedFeedback ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-success-border bg-success-soft px-3.5 py-2.5 text-xs font-semibold text-success"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{savedFeedback}</span>
              </div>
            ) : null}

            <div className="pt-1">
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
              >
                Save Study Session
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT: Focus Timer (Pomodoro) */}
        <section
          aria-labelledby="focus-timer-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="focus-timer-heading"
              className="font-display flex items-center gap-2 text-lg font-bold text-ink"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Timer className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Focus Timer</span>
            </h2>

            <button
              type="button"
              onClick={() =>
                onUpdateTimerConfig({
                  ...timerConfig,
                  soundEnabled: !timerConfig.soundEnabled,
                })
              }
              aria-pressed={timerConfig.soundEnabled}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
            >
              {timerConfig.soundEnabled ? (
                <>
                  <Bell className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span>Chime On</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span>Chime Off</span>
                </>
              )}
            </button>
          </div>

          {/* Mode switcher: Focus vs Break (independent timers) */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-hairline bg-canvas p-1">
            <button
              type="button"
              onClick={() => onSwitchTimerMode('focus')}
              aria-pressed={timerState.mode === 'focus'}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                timerState.mode === 'focus'
                  ? 'bg-surface text-accent shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <span>Focus ({timerConfig.focusMinutes}m)</span>
              {timerState.focus.status !== 'idle' && timerState.mode !== 'focus' ? (
                <span className="font-mono-num rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold text-accent">
                  {formatTimerClock(timerState.focus.remainingMs)}
                </span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => onSwitchTimerMode('break')}
              aria-pressed={timerState.mode === 'break'}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                timerState.mode === 'break'
                  ? 'bg-surface text-success shadow-xs'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <span>Break ({timerConfig.breakMinutes}m)</span>
              {timerState.break.status !== 'idle' && timerState.mode !== 'break' ? (
                <span className="font-mono-num rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-bold text-success">
                  {formatTimerClock(timerState.break.remainingMs)}
                </span>
              ) : null}
            </button>
          </div>

          {/* Subject Picker for Timer */}
          <div className="mt-4">
            <label
              htmlFor="timer-subject"
              className="block text-xs font-semibold text-muted"
            >
              Studying Subject
            </label>
            <select
              id="timer-subject"
              value={
                subjectChips.length > 0
                  ? timerState.subject || subjectChips[0]
                  : ''
              }
              onChange={(e) => onChangeTimerSubject(e.target.value)}
              disabled={subjectChips.length === 0}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              {subjectChips.length === 0 ? (
                <option value="">No active subjects configured</option>
              ) : (
                subjectChips.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Circular Ring Clock Display */}
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-hairline bg-canvas p-5 text-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg
                viewBox="0 0 180 180"
                className="h-full w-full -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-track"
                />
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className={`transition-all duration-200 ${
                    timerState.mode === 'focus'
                      ? 'text-accent'
                      : 'text-success-solid'
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
                <span className="max-w-[120px] truncate text-[11px] font-semibold text-muted">
                  {timerState.mode === 'focus'
                    ? timerState.subject
                    : 'Recovery break'}
                </span>
                <p
                  aria-live="off"
                  className="font-mono-num mt-1 text-4xl font-bold tracking-tight text-ink"
                >
                  {formatTimerClock(activeTimer.remainingMs)}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {activeTimer.status === 'running' ? (
                <button
                  type="button"
                  onClick={onPauseTimer}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-warning-solid px-5 text-sm font-semibold text-on-accent hover:opacity-90"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pause</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartTimer}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{activeTimer.status === 'paused' ? 'Resume' : 'Start'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onResetTimer()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Completed Focus Block Prompt */}
          {timerState.completedFocusMinutes !== null ? (
            <form
              onSubmit={handleSaveCompletedTimer}
              className="mt-4 space-y-3 rounded-2xl border border-success-border bg-success-soft p-4"
            >
              <p className="text-sm font-bold text-ink">
                Save {timerState.completedFocusMinutes} minutes to my log
              </p>
              <p className="text-xs text-muted">
                Subject: <strong className="text-ink">{timerState.subject}</strong> · Date: {todayKey}
              </p>

              <div>
                <span className="block text-xs font-semibold text-ink">
                  Confidence Rating (1–5)
                </span>
                <div className="mt-1 grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTimerConfidence(n)}
                      className={`min-h-[40px] rounded-lg border text-xs font-semibold ${
                        timerConfidence === n
                          ? 'border-success-border bg-success-solid text-on-accent'
                          : 'border-hairline bg-surface text-ink hover:bg-subtle'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={timerTopic}
                onChange={(e) => setTimerTopic(e.target.value)}
                placeholder="Optional topic tag"
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
              />
              <input
                type="text"
                value={timerNote}
                onChange={(e) => setTimerNote(e.target.value)}
                placeholder="Optional brief note"
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-xl bg-success-solid px-3 text-xs font-semibold text-on-accent hover:opacity-90"
                >
                  Save {timerState.completedFocusMinutes} minutes to my log
                </button>
                <button
                  type="button"
                  onClick={onDismissCompletedTimer}
                  className="min-h-[44px] rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-muted hover:text-ink"
                >
                  Discard
                </button>
              </div>
            </form>
          ) : null}

          {/* Presets & Custom Timer Lengths */}
          <div className="mt-5 border-t border-hairline pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted">
                Timer Presets
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleApplyTimerDurations(25, 5)}
                  className="min-h-[36px] rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  25 / 5
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyTimerDurations(50, 10)}
                  className="min-h-[36px] rounded-lg border border-hairline bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  50 / 10
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 items-end gap-2">
              <div>
                <label
                  htmlFor="custom-focus-mins"
                  className="block text-[11px] font-medium text-muted"
                >
                  Focus (m)
                </label>
                <input
                  id="custom-focus-mins"
                  type="number"
                  min={1}
                  max={180}
                  value={customFocusInput}
                  onChange={(e) => setCustomFocusInput(e.target.value)}
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="custom-break-mins"
                  className="block text-[11px] font-medium text-muted"
                >
                  Break (m)
                </label>
                <input
                  id="custom-break-mins"
                  type="number"
                  min={1}
                  max={60}
                  value={customBreakInput}
                  onChange={(e) => setCustomBreakInput(e.target.value)}
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-hairline bg-canvas px-2.5 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  handleApplyTimerDurations(customFocusInput, customBreakInput)
                }
                className="min-h-[40px] rounded-xl border border-hairline bg-canvas px-3 text-xs font-semibold text-accent hover:bg-subtle"
              >
                Apply
              </button>
            </div>
            {timerConfigError ? (
              <p role="alert" className="mt-1.5 text-xs text-danger">
                {timerConfigError}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
};
