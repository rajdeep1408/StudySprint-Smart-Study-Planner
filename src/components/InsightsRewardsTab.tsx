import React, { useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Award,
  BookOpen,
  Check,
  Copy,
  Database,
  Download,
  Lock,
  Moon,
  Palette,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  BadgeStatus,
  ColorThemeId,
  PersistedAppData,
  StudySession,
  SubjectPreference,
  ThemeMode,
  WeeklyRecap,
} from '../types/study';
import { formatRecapShareText, getSubjectColor } from '../utils/analytics';
import { formatDayAndDate, formatDuration } from '../utils/dateUtils';
import { buildWeeklyRecapPdfBlob } from '../utils/pdfExport';
import { sessionsToCsv, validateBackupJson } from '../utils/storage';
import { COLOR_THEMES } from '../utils/themes';
import {
  MAX_SUBJECT_NAME_LENGTH,
  MAX_USER_NAME_LENGTH,
  SUGGESTED_SUBJECTS,
  validateUserName,
} from '../utils/validation';
import { PWAInstallButton } from './PWAInstallButton';

export interface SubjectActionResult {
  ok: boolean;
  error?: string;
  value?: string;
}

interface InsightsRewardsTabProps {
  recap: WeeklyRecap;
  badges: BadgeStatus[];
  sessions: StudySession[];
  fullBackupData: PersistedAppData;
  userName: string | null;
  onUpdateUserName: (name: string | null) => void;
  subjectPrefs: SubjectPreference[];
  onAddSubject: (name: string) => SubjectActionResult;
  onRenameSubject: (oldName: string, newName: string) => SubjectActionResult;
  onArchiveSubject: (name: string) => void;
  onUnarchiveSubject: (name: string) => void;
  theme: ThemeMode;
  colorTheme: ColorThemeId;
  onToggleTheme: () => void;
  onSelectColorTheme: (colorTheme: ColorThemeId) => void;
  onImportBackup: (data: PersistedAppData) => void;
  onRequestLoadSample: () => void;
  onRequestClearAll: () => void;
}

export const InsightsRewardsTab: React.FC<InsightsRewardsTabProps> = ({
  recap,
  badges,
  sessions,
  fullBackupData,
  userName,
  onUpdateUserName,
  subjectPrefs,
  onAddSubject,
  onRenameSubject,
  onArchiveSubject,
  onUnarchiveSubject,
  theme,
  colorTheme,
  onToggleTheme,
  onSelectColorTheme,
  onImportBackup,
  onRequestLoadSample,
  onRequestClearAll,
}) => {
  const [copied, setCopied] = useState(false);
  const [recapModalOpen, setRecapModalOpen] = useState(false);
  const [recapStatus, setRecapStatus] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [nameInput, setNameInput] = useState(userName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);

  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [subjectFeedback, setSubjectFeedback] = useState<string | null>(null);
  const [renamingSubject, setRenamingSubject] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setNameInput(userName ?? '');
  }, [userName]);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateUserName(nameInput);
    if (!check.valid || !check.value) {
      setNameError(check.error ?? 'Please enter a valid name.');
      setNameFeedback(null);
      return;
    }
    setNameError(null);
    onUpdateUserName(check.value);
    setNameInput(check.value);
    setNameFeedback(`Greeting updated for ${check.value}.`);
  };

  const handleRemoveName = () => {
    setNameError(null);
    setNameInput('');
    onUpdateUserName(null);
    setNameFeedback('Saved name removed. Showing generic greeting.');
  };

  const activeSubjectsList = subjectPrefs.filter((s) => !s.archived);
  const archivedSubjectsList = subjectPrefs.filter((s) => s.archived);
  const remainingSuggested = SUGGESTED_SUBJECTS.filter(
    (s) =>
      !subjectPrefs.some(
        (existing) => existing.name.toLowerCase() === s.toLowerCase()
      )
  );

  const handleAddSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onAddSubject(newSubjectInput);
    if (!res.ok) {
      setSubjectError(res.error ?? 'Could not add subject.');
      setSubjectFeedback(null);
      return;
    }
    setSubjectError(null);
    setNewSubjectInput('');
    setSubjectFeedback(`Added "${res.value}".`);
  };

  const handleQuickAddSuggested = (subj: string) => {
    const res = onAddSubject(subj);
    if (!res.ok) {
      setSubjectError(res.error ?? 'Could not add subject.');
      setSubjectFeedback(null);
      return;
    }
    setSubjectError(null);
    setSubjectFeedback(`Added "${res.value}".`);
  };

  const handleStartRename = (currentName: string) => {
    setRenamingSubject(currentName);
    setRenameValue(currentName);
    setRenameError(null);
    setSubjectFeedback(null);
  };

  const handleCommitRename = (oldName: string) => {
    const res = onRenameSubject(oldName, renameValue);
    if (!res.ok) {
      setRenameError(res.error ?? 'Could not rename subject.');
      return;
    }
    setRenameError(null);
    setRenamingSubject(null);
    setRenameValue('');
    if (res.value && res.value !== oldName) {
      setSubjectFeedback(`Renamed "${oldName}" to "${res.value}".`);
    }
  };

  const earnedCount = badges.filter((b) => b.earned).length;
  const isDarkOnlyTheme = colorTheme === 'midnight';

  const handleCopyRecap = async () => {
    const text = formatRecapShareText(recap);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } finally {
        document.body.removeChild(area);
      }
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const triggerDownload = (content: string, filename: string, mime: string) => {
    triggerBlobDownload(new Blob([content], { type: mime }), filename);
  };

  const handlePrintRecap = () => {
    const downloadPdf = (reason?: string) => {
      const pdfBlob = buildWeeklyRecapPdfBlob(recap);
      triggerBlobDownload(
        pdfBlob,
        `studysprint-weekly-recap-${recap.periodEnd}.pdf`
      );
      setRecapStatus(
        reason ?? `Saved studysprint-weekly-recap-${recap.periodEnd}.pdf`
      );
      window.setTimeout(() => setRecapStatus(null), 5000);
    };

    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (inIframe) {
      downloadPdf(
        `Saved Weekly Recap PDF (browser print dialog is restricted in preview).`
      );
      return;
    }

    try {
      window.print();
    } catch {
      downloadPdf();
    }
  };

  const handleExportJson = () => {
    triggerDownload(
      JSON.stringify(fullBackupData, null, 2),
      `studysprint-backup-${recap.periodEnd}.json`,
      'application/json'
    );
  };

  const handleExportCsv = () => {
    triggerDownload(
      sessionsToCsv(sessions),
      `studysprint-sessions-${recap.periodEnd}.csv`,
      'text/csv;charset=utf-8;'
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = validateBackupJson(text);
      if (!result.valid) {
        setImportMessage({ ok: false, text: result.error });
      } else {
        onImportBackup(result.data);
        setImportMessage({
          ok: true,
          text: `Restored ${result.data.sessions.length} sessions from backup.`,
        });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const deltaPrefix = recap.deltaMinutes >= 0 ? '+' : '-';
  const deltaText = `${deltaPrefix}${formatDuration(Math.abs(recap.deltaMinutes))} vs last week`;

  const renderRecapStats = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-hairline bg-canvas p-3.5">
          <p className="text-[11px] font-semibold text-muted">Last 7 Days</p>
          <p className="font-mono-num mt-1 text-xl font-bold text-ink">
            {formatDuration(recap.totalMinutes)}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-muted">
            {deltaText}
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-canvas p-3.5">
          <p className="text-[11px] font-semibold text-muted">Sessions</p>
          <p className="font-mono-num mt-1 text-xl font-bold text-ink">
            {recap.sessionsCount}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-muted">
            Prev week: {recap.prevSessionsCount}
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-canvas p-3.5">
          <p className="text-[11px] font-semibold text-muted">Goal Reached</p>
          <p className="font-mono-num mt-1 text-xl font-bold text-ink">
            {recap.goalPercent}%
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-muted">
            Target: {formatDuration(recap.goalMinutes)}
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-canvas p-3.5">
          <p className="text-[11px] font-semibold text-muted">
            Average confidence (last 7 days)
          </p>
          <p className="font-mono-num mt-1 text-xl font-bold text-ink">
            {recap.avgConfidence !== null
              ? `${recap.avgConfidence.toFixed(1)}/5`
              : '—'}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-muted">
            {recap.confidenceDelta !== null
              ? `${recap.confidenceDelta >= 0 ? '+' : ''}${recap.confidenceDelta.toFixed(1)} vs last week`
              : 'No prior week'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
        <div className="rounded-xl border border-hairline bg-canvas/50 p-3.5">
          <p className="font-semibold text-muted">Most-Studied Subject</p>
          <p className="mt-1 text-sm font-bold text-ink">
            {recap.mostStudiedSubject ?? 'None'}
          </p>
          <p className="font-mono-num text-muted">
            {recap.mostStudiedSubject
              ? formatDuration(recap.mostStudiedMinutes)
              : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-hairline bg-canvas/50 p-3.5">
          <p className="font-semibold text-muted">Neglected Subject</p>
          <p className="mt-1 text-sm font-bold text-warning">
            {recap.neglectedSubject ?? 'Balanced'}
          </p>
          <p className="text-muted">{recap.neglectedReason}</p>
        </div>

        <div className="rounded-xl border border-hairline bg-canvas/50 p-3.5">
          <p className="font-semibold text-muted">Best Study Day</p>
          <p className="mt-1 text-sm font-bold text-ink">
            {recap.bestDayKey ? formatDayAndDate(recap.bestDayKey) : 'None'}
          </p>
          <p className="font-mono-num text-muted">
            {recap.bestDayKey ? formatDuration(recap.bestDayMinutes) : '—'}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-subtle px-4 py-3 text-sm font-medium text-ink">
        {recap.verdict}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* WEEKLY RECAP CARD */}
      <section
        aria-labelledby="recap-heading"
        className="print-surface surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1
              id="recap-heading"
              className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
            >
              {userName ? `${userName}'s Weekly Recap` : 'Weekly Recap'}
            </h1>
            <p className="font-mono-num mt-0.5 text-xs text-muted">
              {recap.periodStart} to {recap.periodEnd}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRecap}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy recap</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setRecapModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
            >
              <span>Preview Card</span>
            </button>

            <button
              type="button"
              onClick={handlePrintRecap}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent hover:bg-accent-hover"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </div>

        {recapStatus ? (
          <p
            role="status"
            className="no-print mb-3 text-xs font-semibold text-success"
          >
            {recapStatus}
          </p>
        ) : null}

        {renderRecapStats()}
      </section>

      {/* Printable Recap Modal */}
      {recapModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recap-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-xs"
        >
          <div className="print-surface surface-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-hairline bg-surface p-5 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2
                  id="recap-modal-title"
                  className="font-display text-xl font-bold text-ink"
                >
                  {userName
                    ? `${userName}'s StudySprint Weekly Recap`
                    : 'StudySprint Weekly Recap'}
                </h2>
                <p className="font-mono-num text-xs text-muted">
                  {recap.periodStart} to {recap.periodEnd}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecapModalOpen(false)}
                className="no-print min-h-[44px] rounded-xl border border-hairline px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
              >
                Close
              </button>
            </div>
            {renderRecapStats()}
            <div className="no-print mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyRecap}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline px-3.5 text-xs font-semibold text-ink hover:bg-subtle"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>{copied ? 'Copied!' : 'Copy recap'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrintRecap}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent hover:bg-accent-hover"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Print / Save as PDF</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ACHIEVEMENT BADGES */}
      <section
        aria-labelledby="badges-heading"
        className="no-print surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="badges-heading"
              className="font-display text-xl font-bold text-ink"
            >
              Achievement Badges
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Computed live from your sessions and weekly goal—always stays in sync after edits or deletes.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-accent">
            {earnedCount} / {badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-2xl border p-4 transition-colors ${
                badge.earned
                  ? 'border-warning-border bg-warning-soft'
                  : 'border-hairline bg-canvas opacity-85'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      badge.earned
                        ? 'bg-warning-solid text-on-accent'
                        : 'bg-track text-muted'
                    }`}
                  >
                    {badge.earned ? (
                      <Award className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-ink">
                      {badge.title}
                    </h3>
                    <p
                      className={`text-[11px] font-semibold ${
                        badge.earned ? 'text-warning' : 'text-muted'
                      }`}
                    >
                      {badge.earned ? 'Earned' : `Locked · ${badge.conditionLabel}`}
                    </p>
                  </div>
                </div>
              </div>

              <p className="mt-2.5 text-xs leading-relaxed text-muted">
                {badge.description}
              </p>
              {badge.detail ? (
                <p className="font-mono-num mt-1.5 text-[11px] font-medium text-ink">
                  {badge.detail}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {/* DATA SAFETY & APPEARANCE */}
      <section
        aria-labelledby="data-safety-heading"
        className="no-print surface-card rounded-2xl border border-hairline bg-surface p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="data-safety-heading"
              className="font-display flex items-center gap-2 text-xl font-bold text-ink"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Database className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Settings, Subjects &amp; Data Safety</span>
            </h2>
            <p className="mt-1 text-xs text-muted">
              All data is stored locally in your browser. Customize your profile, subjects, color theme, and backups anytime.
            </p>
          </div>
        </div>

        {/* Display Name Personalization */}
        <div className="mt-4 rounded-2xl border border-hairline bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-xs font-bold text-ink">Display Name</span>
            </div>
            <span className="text-[11px] text-muted">
              {userName ? `Saved: ${userName}` : 'Not set (generic greeting)'}
            </span>
          </div>

          <form onSubmit={handleSaveName} noValidate className="mt-3 space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="settings-user-name" className="sr-only">
                Display name
              </label>
              <input
                id="settings-user-name"
                type="text"
                maxLength={MAX_USER_NAME_LENGTH}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (nameError) setNameError(null);
                  if (nameFeedback) setNameFeedback(null);
                }}
                placeholder="Enter your name (up to 40 chars)"
                className="min-h-[44px] w-full flex-1 rounded-xl border border-hairline bg-surface px-3.5 text-sm text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] shrink-0 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
                >
                  Save name
                </button>
                {userName ? (
                  <button
                    type="button"
                    onClick={handleRemoveName}
                    className="min-h-[44px] shrink-0 rounded-xl border border-danger-border bg-danger-soft px-3.5 text-xs font-semibold text-danger transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Remove name
                  </button>
                ) : null}
              </div>
            </div>
            {nameError ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {nameError}
              </p>
            ) : null}
            {nameFeedback ? (
              <p role="status" className="text-xs font-semibold text-success">
                {nameFeedback}
              </p>
            ) : null}
          </form>
        </div>

        {/* Manage Subjects */}
        <div
          aria-labelledby="manage-subjects-heading"
          className="mt-4 rounded-2xl border border-hairline bg-canvas p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3
                id="manage-subjects-heading"
                className="text-xs font-bold text-ink"
              >
                Manage Subjects
              </h3>
            </div>
            <span className="font-mono-num text-[11px] text-muted">
              {activeSubjectsList.length} active
              {archivedSubjectsList.length > 0
                ? ` · ${archivedSubjectsList.length} archived`
                : ''}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Add, rename, or archive your subjects. Renaming updates all logged sessions, exams, and targets. Archiving preserves historical sessions while hiding the subject from active pickers.
          </p>

          {/* Add new subject */}
          <form onSubmit={handleAddSubjectSubmit} noValidate className="mt-3 space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="settings-new-subject" className="sr-only">
                Add new subject
              </label>
              <input
                id="settings-new-subject"
                type="text"
                maxLength={MAX_SUBJECT_NAME_LENGTH}
                value={newSubjectInput}
                onChange={(e) => {
                  setNewSubjectInput(e.target.value);
                  if (subjectError) setSubjectError(null);
                  if (subjectFeedback) setSubjectFeedback(null);
                }}
                placeholder="Add a new subject (e.g., Economics)"
                className="min-h-[44px] w-full flex-1 rounded-xl border border-hairline bg-surface px-3.5 text-sm text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add subject</span>
              </button>
            </div>
            {subjectError ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {subjectError}
              </p>
            ) : null}
            {subjectFeedback ? (
              <p role="status" className="text-xs font-semibold text-success">
                {subjectFeedback}
              </p>
            ) : null}
          </form>

          {/* Quick-add suggested subjects */}
          {remainingSuggested.length > 0 ? (
            <div className="mt-3">
              <p className="text-[11px] font-medium text-muted">
                Quick add suggested subjects:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {remainingSuggested.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => handleQuickAddSuggested(subj)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-hairline bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:bg-subtle"
                  >
                    <Plus className="h-3 w-3 text-accent" aria-hidden="true" />
                    <span>{subj}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* Active subjects list */}
          <div className="mt-4 space-y-2">
            {activeSubjectsList.length === 0 ? (
              <p className="rounded-xl border border-dashed border-hairline bg-surface/60 px-3.5 py-3 text-xs text-muted">
                No active subjects. Add a subject above or restore one from archived subjects.
              </p>
            ) : (
              activeSubjectsList.map((subj) => {
                const isRenaming = renamingSubject === subj.name;
                return (
                  <div
                    key={subj.name}
                    className="rounded-xl border border-hairline bg-surface px-3.5 py-2.5"
                  >
                    {isRenaming ? (
                      <div className="space-y-2">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <label
                            htmlFor={`rename-${subj.name}`}
                            className="sr-only"
                          >
                            Rename {subj.name}
                          </label>
                          <input
                            id={`rename-${subj.name}`}
                            type="text"
                            autoFocus
                            maxLength={MAX_SUBJECT_NAME_LENGTH}
                            value={renameValue}
                            onChange={(e) => {
                              setRenameValue(e.target.value);
                              if (renameError) setRenameError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleCommitRename(subj.name);
                              } else if (e.key === 'Escape') {
                                setRenamingSubject(null);
                                setRenameError(null);
                              }
                            }}
                            className="min-h-[40px] w-full flex-1 rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleCommitRename(subj.name)}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-accent px-3 text-xs font-semibold text-on-accent hover:bg-accent-hover"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingSubject(null);
                                setRenameError(null);
                              }}
                              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-hairline bg-canvas px-3 text-xs font-semibold text-ink hover:bg-subtle"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        </div>
                        {renameError ? (
                          <p role="alert" className="text-xs font-medium text-danger">
                            {renameError}
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: getSubjectColor(subj.name) }}
                          />
                          <span className="truncate text-sm font-semibold text-ink">
                            {subj.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStartRename(subj.name)}
                            aria-label={`Rename ${subj.name}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSubjectError(null);
                              onArchiveSubject(subj.name);
                              setSubjectFeedback(
                                `Archived "${subj.name}". Past sessions remain in History.`
                              );
                            }}
                            aria-label={`Archive ${subj.name}`}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 text-xs font-semibold text-muted transition-colors hover:bg-subtle hover:text-ink"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Archive</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Archived subjects list */}
          {archivedSubjectsList.length > 0 ? (
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="text-[11px] font-semibold text-muted">
                Archived Subjects (hidden from active pickers &amp; alerts)
              </p>
              <div className="mt-2 space-y-1.5">
                {archivedSubjectsList.map((subj) => (
                  <div
                    key={subj.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface/60 px-3.5 py-2"
                  >
                    <span className="text-xs font-semibold text-muted">
                      {subj.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSubjectError(null);
                        onUnarchiveSubject(subj.name);
                        setSubjectFeedback(`Restored "${subj.name}" to active subjects.`);
                      }}
                      aria-label={`Restore ${subj.name}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-subtle"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Compact Color Theme Swatch Picker */}
        <div className="mt-4 rounded-2xl border border-hairline bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
              <span className="text-xs font-bold text-ink">Color Theme</span>
            </div>
            <span className="text-[11px] text-muted">
              {isDarkOnlyTheme
                ? 'Midnight (Dark only)'
                : `${COLOR_THEMES.find((t) => t.id === colorTheme)?.label ?? 'Paper'} · ${theme === 'dark' ? 'Dark' : 'Light'}`}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Color theme"
            className="mt-3 flex flex-wrap gap-2"
          >
            {COLOR_THEMES.map((option) => {
              const isSelected = colorTheme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectColorTheme(option.id)}
                  title={option.darkOnly ? `${option.label} (Dark only)` : option.label}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    isSelected
                      ? 'border-accent bg-accent-soft text-ink ring-1 ring-accent'
                      : 'border-hairline bg-surface text-ink hover:bg-subtle'
                  }`}
                >
                  <span
                    data-swatch={option.id}
                    aria-hidden="true"
                    className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                    style={{
                      backgroundColor: 'var(--swatch-bg)',
                      borderColor: 'var(--swatch-border)',
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: 'var(--swatch-accent)' }}
                    />
                  </span>
                  <span>{option.label}</span>
                  {option.darkOnly ? (
                    <span className="text-[10px] font-medium text-muted">
                      Dark
                    </span>
                  ) : null}
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Import JSON Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import JSON backup file"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink hover:bg-subtle"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            disabled={isDarkOnlyTheme}
            title={
              isDarkOnlyTheme
                ? 'Midnight theme is dark only'
                : theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDarkOnlyTheme ? (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Dark Only (Midnight)</span>
              </>
            ) : theme === 'dark' ? (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Dark Mode</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onRequestLoadSample}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-accent hover:bg-subtle"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Load sample data</span>
          </button>

          <button
            type="button"
            onClick={onRequestClearAll}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-danger-border bg-danger-soft px-4 text-xs font-semibold text-danger hover:bg-subtle"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear all data</span>
          </button>

          <PWAInstallButton />
        </div>

        {importMessage ? (
          <p
            role="status"
            className={`mt-3 text-xs font-semibold ${
              importMessage.ok ? 'text-success' : 'text-danger'
            }`}
          >
            {importMessage.text}
          </p>
        ) : null}
      </section>
    </div>
  );
};
