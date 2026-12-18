import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExamItem,
  StudySession,
  SubjectTargetProgress,
  SubjectTargets,
} from '../types/study';
import {
  diffDaysLocal,
  formatDayAndDate,
  formatDuration,
  formatShortDate,
} from '../utils/dateUtils';
import {
  normalizeSubject,
  validateExamInput,
  validateHistoryDateRange,
  validateSubjectTarget,
} from '../utils/validation';

interface HistoryTabProps {
  todayKey: string;
  sessions: StudySession[];
  activeSubjects: string[];
  availableSubjects: string[];
  onEditSession: (session: StudySession) => void;
  onDeleteSession: (id: string) => void;
  exams: ExamItem[];
  onAddExam: (exam: Omit<ExamItem, 'id'>) => void;
  onUpdateExam: (exam: ExamItem) => void;
  onDeleteExam: (id: string) => void;
  subjectTargets: SubjectTargets;
  subjectTargetProgress: SubjectTargetProgress[];
  onSetSubjectTarget: (subject: string, hours: number) => void;
  onRemoveSubjectTarget: (subject: string) => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  todayKey,
  sessions,
  activeSubjects,
  availableSubjects,
  onEditSession,
  onDeleteSession,
  exams,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  subjectTargetProgress,
  onSetSubjectTarget,
  onRemoveSubjectTarget,
}) => {
  // History filters
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Exam form state
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examSubject, setExamSubject] = useState<string>(
    () => activeSubjects[0] ?? ''
  );
  const [examTitle, setExamTitle] = useState<string>('');
  const [examDate, setExamDate] = useState<string>(todayKey);
  const [examErrors, setExamErrors] = useState<Record<string, string>>({});

  // Subject target form state
  const [targetSubject, setTargetSubject] = useState<string>(
    () => activeSubjects[0] ?? ''
  );
  const [targetHoursInput, setTargetHoursInput] = useState<string>('3');
  const [targetError, setTargetError] = useState<string | null>(null);

  React.useEffect(() => {
    if (
      !editingExamId &&
      activeSubjects.length > 0 &&
      (!examSubject ||
        !activeSubjects.some(
          (s) => s.toLowerCase() === examSubject.toLowerCase()
        ))
    ) {
      setExamSubject(activeSubjects[0]);
    }
  }, [activeSubjects, editingExamId, examSubject]);

  React.useEffect(() => {
    if (
      activeSubjects.length > 0 &&
      (!targetSubject ||
        !activeSubjects.some(
          (s) => s.toLowerCase() === targetSubject.toLowerCase()
        ))
    ) {
      setTargetSubject(activeSubjects[0]);
    }
  }, [activeSubjects, targetSubject]);

  const dateRangeError = validateHistoryDateRange(fromDate, toDate, todayKey);

  const filterSubjects = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const s of activeSubjects) {
      const clean = s.trim();
      if (clean && !byKey.has(clean.toLowerCase())) {
        byKey.set(clean.toLowerCase(), clean);
      }
    }
    for (const sess of sessions) {
      const clean = sess.subject.trim();
      if (clean && !byKey.has(clean.toLowerCase())) {
        byKey.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
  }, [sessions, activeSubjects]);

  const sortedAndFiltered = useMemo(() => {
    const sorted = [...sessions].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt ?? 0) - (a.createdAt ?? 0);
    });
    if (dateRangeError) return [];

    const query = searchQuery.trim().toLowerCase();
    const filterKey = subjectFilter.trim().toLowerCase();
    return sorted.filter((s) => {
      if (
        subjectFilter !== 'ALL' &&
        s.subject.trim().toLowerCase() !== filterKey
      ) {
        return false;
      }
      if (fromDate && s.date < fromDate) {
        return false;
      }
      if (toDate && s.date > toDate) {
        return false;
      }
      if (query) {
        const hay = `${s.subject} ${s.topic ?? ''} ${s.note ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [sessions, subjectFilter, fromDate, toDate, searchQuery, dateRangeError]);

  const hasActiveFilters =
    subjectFilter !== 'ALL' ||
    fromDate !== '' ||
    toDate !== '' ||
    searchQuery.trim() !== '';

  const handleClearFilters = () => {
    setSubjectFilter('ALL');
    setFromDate('');
    setToDate('');
    setSearchQuery('');
  };

  const subjectOptions = activeSubjects;
  const normalizationPool = availableSubjects;

  const handleExamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateExamInput(
      { subject: examSubject, title: examTitle, date: examDate },
      todayKey,
      normalizationPool
    );
    if (!res.valid || !res.parsed) {
      setExamErrors(res.errors);
      return;
    }
    setExamErrors({});
    if (editingExamId) {
      onUpdateExam({ id: editingExamId, ...res.parsed });
      setEditingExamId(null);
    } else {
      onAddExam(res.parsed);
    }
    setExamTitle('');
    setExamDate(todayKey);
  };

  const handleStartEditExam = (exam: ExamItem) => {
    setEditingExamId(exam.id);
    setExamSubject(exam.subject);
    setExamTitle(exam.title);
    setExamDate(exam.date);
    setExamErrors({});
  };

  const handleTargetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubj = normalizeSubject(targetSubject, normalizationPool);
    if (!cleanSubj) {
      setTargetError('Please enter a subject.');
      return;
    }
    const check = validateSubjectTarget(targetHoursInput);
    if (!check.valid || check.value === undefined) {
      setTargetError(check.error ?? 'Invalid target hours.');
      return;
    }
    setTargetError(null);
    onSetSubjectTarget(cleanSubj, check.value);
  };

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => a.date.localeCompare(b.date)),
    [exams]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1
            id="history-heading"
            className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            Session History
          </h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Search, filter, edit, or delete logged sessions, and manage exam deadlines and per-subject weekly targets.
          </p>
        </div>
        <p
          aria-live="polite"
          className="font-mono-num text-xs font-semibold text-muted"
        >
          Showing {sortedAndFiltered.length} of {sessions.length}
        </p>
      </div>

      {/* SESSION HISTORY + COMBINABLE FILTERS */}
      <section
        aria-labelledby="history-heading"
        className="surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
      >
        {/* Combinable Filter Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="filter-subject"
              className="block text-xs font-semibold text-muted"
            >
              Subject
            </label>
            <select
              id="filter-subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="ALL">All subjects</option>
              {filterSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-from-date"
              className="block text-xs font-semibold text-muted"
            >
              From date
            </label>
            <input
              id="filter-from-date"
              type="date"
              max={todayKey}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-to-date"
              className="block text-xs font-semibold text-muted"
            >
              To date
            </label>
            <input
              id="filter-to-date"
              type="date"
              max={todayKey}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="filter-search"
              className="block text-xs font-semibold text-muted"
            >
              Search topic or note
            </label>
            <div className="relative mt-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Algebra, notes..."
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-canvas pr-3 pl-9 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {dateRangeError ? (
            <p role="alert" className="text-xs font-semibold text-danger">
              {dateRangeError}
            </p>
          ) : (
            <span className="text-xs text-muted">
              Filters combine automatically.
            </span>
          )}

          <button
            type="button"
            onClick={handleClearFilters}
            disabled={!hasActiveFilters}
            className="min-h-[44px] rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear filters
          </button>
        </div>

        {/* Desktop Column Headers */}
        {sortedAndFiltered.length > 0 ? (
          <div className="mt-5 hidden border-y border-hairline bg-canvas/70 px-3 py-2 text-[11px] font-semibold tracking-wide text-muted uppercase md:grid md:grid-cols-12 md:gap-3">
            <span className="md:col-span-5">Subject &amp; Topic</span>
            <span className="md:col-span-2">Date</span>
            <span className="md:col-span-1">Time</span>
            <span className="md:col-span-2">Confidence</span>
            <span className="text-right md:col-span-2">Actions</span>
          </div>
        ) : null}

        {/* Session List */}
        <div
          className={`divide-y divide-hairline ${
            sortedAndFiltered.length === 0 ? 'mt-4 border-t border-hairline' : ''
          }`}
        >
          {sortedAndFiltered.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-semibold text-ink">
                {sessions.length === 0
                  ? 'No study sessions logged yet'
                  : 'No sessions match your current filters'}
              </p>
              <p className="mt-1 text-xs text-muted">
                {sessions.length === 0
                  ? 'Head to Log & Timer to record your first study block.'
                  : 'Try broadening your date range or clearing filters.'}
              </p>
            </div>
          ) : (
            sortedAndFiltered.map((session) => {
              const isToday = session.date === todayKey;
              return (
                <article
                  key={session.id}
                  data-today={isToday ? 'true' : undefined}
                  className={`flex flex-col gap-3 px-2 py-3.5 transition-colors md:grid md:grid-cols-12 md:items-center md:gap-3 md:px-3 ${
                    isToday
                      ? 'border-l-2 border-l-accent bg-accent-soft/45'
                      : 'hover:bg-canvas/50'
                  }`}
                >
                  <div className="min-w-0 md:col-span-5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <h3 className="text-sm font-bold text-ink">
                        {session.subject}
                      </h3>
                      {isToday ? (
                        <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-accent uppercase">
                          Today
                        </span>
                      ) : null}
                      {session.topic ? (
                        <span className="text-xs font-medium text-accent">
                          · {session.topic}
                        </span>
                      ) : null}
                    </div>
                    {session.note ? (
                      <p className="mt-0.5 text-xs text-muted">{session.note}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted md:contents">
                    <span
                      className={`font-mono-num md:col-span-2 ${
                        isToday ? 'font-semibold text-accent' : ''
                      }`}
                    >
                      {formatDayAndDate(session.date)}
                    </span>
                    <span className="font-mono-num font-semibold text-ink md:col-span-1">
                      {formatDuration(session.durationMinutes)}
                    </span>
                    <span className="font-mono-num text-muted md:col-span-2">
                      <span className="md:hidden">Confidence </span>
                      {session.confidence}/5
                    </span>
                  </div>

                <div className="flex shrink-0 items-center gap-2 md:col-span-2 md:justify-end">
                  <button
                    type="button"
                    onClick={() => onEditSession(session)}
                    aria-label={`Edit ${session.subject} session on ${session.date}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(session.id)}
                    aria-label={`Delete ${session.subject} session on ${session.date}`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-danger-border bg-danger-soft px-3 text-xs font-semibold text-danger hover:bg-subtle"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      {/* EXAM COUNTDOWN & WEEKLY SUBJECT TARGETS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Exam Countdown */}
        <section
          aria-labelledby="exams-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
        >
          <h2
            id="exams-heading"
            className="font-display flex items-center gap-2 text-lg font-bold text-ink"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Calendar className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Exam Countdown</span>
          </h2>
          <p className="mt-1.5 text-xs text-muted">
            Exams within 7 days with low study volume or confidence trigger an alert on your Dashboard.
          </p>

          <form onSubmit={handleExamSubmit} noValidate className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="exam-subject"
                  className="block text-xs font-semibold text-ink"
                >
                  Subject
                </label>
                <input
                  id="exam-subject"
                  type="text"
                  list="exam-subject-list"
                  value={examSubject}
                  onChange={(e) => setExamSubject(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <datalist id="exam-subject-list">
                  {subjectOptions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
                {examErrors.subject ? (
                  <p role="alert" className="mt-1 text-xs text-danger">
                    {examErrors.subject}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="exam-date"
                  className="block text-xs font-semibold text-ink"
                >
                  Exam Date
                </label>
                <input
                  id="exam-date"
                  type="date"
                  min={todayKey}
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
                {examErrors.date ? (
                  <p role="alert" className="mt-1 text-xs text-danger">
                    {examErrors.date}
                  </p>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor="exam-title"
                className="block text-xs font-semibold text-ink"
              >
                Exam Title <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="exam-title"
                type="text"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g., Midterm Quiz"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingExamId ? 'Update Exam' : 'Add Exam'}</span>
              </button>
              {editingExamId ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingExamId(null);
                    setExamTitle('');
                    setExamErrors({});
                  }}
                  className="min-h-[44px] rounded-xl border border-hairline bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          <div className="mt-5 space-y-2 border-t border-hairline pt-4">
            {sortedExams.length === 0 ? (
              <p className="text-xs text-muted">No exams scheduled yet.</p>
            ) : (
              sortedExams.map((exam) => {
                const daysLeft = diffDaysLocal(todayKey, exam.date);
                const isPast = daysLeft < 0;
                const urgencyLabel = isPast
                  ? 'Past'
                  : daysLeft === 0
                    ? 'Today · Urgent'
                    : daysLeft <= 7
                      ? `${daysLeft}d left · Urgent`
                      : daysLeft <= 14
                        ? `${daysLeft}d left · Soon`
                        : `${daysLeft}d left`;

                return (
                  <div
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">
                        {exam.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {exam.subject} · {formatShortDate(exam.date)} ·{' '}
                        <span
                          className={`font-mono-num font-semibold ${
                            !isPast && daysLeft <= 7
                              ? 'text-danger'
                              : !isPast && daysLeft <= 14
                                ? 'text-warning'
                                : 'text-success'
                          }`}
                        >
                          {urgencyLabel}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEditExam(exam)}
                        aria-label={`Edit exam ${exam.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteExam(exam.id)}
                        aria-label={`Delete exam ${exam.title}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-danger hover:bg-danger-soft"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Weekly Subject Targets */}
        <section
          aria-labelledby="subject-targets-heading"
          className="surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
        >
          <h2
            id="subject-targets-heading"
            className="font-display flex items-center gap-2 text-lg font-bold text-ink"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Weekly Subject Targets</span>
          </h2>
          <p className="mt-1.5 text-xs text-muted">
            Optional weekly hour targets per subject for the rolling 7-day window.
          </p>

          <form onSubmit={handleTargetSubmit} className="mt-4 space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label htmlFor="target-subject" className="sr-only">
                  Subject
                </label>
                <input
                  id="target-subject"
                  type="text"
                  list="target-subject-list"
                  value={targetSubject}
                  onChange={(e) => setTargetSubject(e.target.value)}
                  placeholder="Subject"
                  className="min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <datalist id="target-subject-list">
                  {subjectOptions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="target-hours" className="sr-only">
                  Target hours
                </label>
                <input
                  id="target-hours"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="100"
                  value={targetHoursInput}
                  onChange={(e) => setTargetHoursInput(e.target.value)}
                  placeholder="Hours"
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-accent px-3 text-xs font-semibold text-on-accent hover:bg-accent-hover sm:col-span-3"
              >
                Set Target
              </button>
            </div>
            {targetError ? (
              <p role="alert" className="text-xs text-danger">
                {targetError}
              </p>
            ) : null}
          </form>

          <div className="mt-5 space-y-3 border-t border-hairline pt-4">
            {subjectTargetProgress.length === 0 ? (
              <p className="text-xs text-muted">
                No per-subject targets configured yet.
              </p>
            ) : (
              subjectTargetProgress.map((item) => (
                <div
                  key={item.subject}
                  className="rounded-xl border border-hairline bg-canvas p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-ink">
                        {item.subject}
                      </span>
                      <span
                        className={`ml-2 text-xs font-medium ${
                          item.isBehind
                            ? 'text-warning'
                            : item.percent >= 100
                              ? 'text-success'
                              : 'text-muted'
                        }`}
                      >
                        {item.isBehind
                          ? 'Behind pace'
                          : item.percent >= 100
                            ? 'Target met'
                            : 'On track'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs text-ink">
                        {formatDuration(item.loggedMinutes)} / {item.targetHours}h
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveSubjectTarget(item.subject)}
                        aria-label={`Remove weekly target for ${item.subject}`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-track">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        item.percent >= 100
                          ? 'bg-success-solid'
                          : item.isBehind
                            ? 'bg-warning-solid'
                            : 'bg-accent'
                      }`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
