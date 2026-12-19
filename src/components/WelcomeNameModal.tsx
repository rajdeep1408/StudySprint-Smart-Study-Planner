import React, { useState } from 'react';
import { ArrowRight, BookOpen, Check, Plus, Sparkles } from 'lucide-react';
import {
  MAX_SUBJECT_NAME_LENGTH,
  MAX_USER_NAME_LENGTH,
  MIN_SETUP_SUBJECTS,
  SUGGESTED_SUBJECTS,
  validateSubjectName,
  validateUserName,
} from '../utils/validation';

interface WelcomeNameModalProps {
  open: boolean;
  onContinue: (name: string | null, subjects: string[]) => void;
  onSkip: (subjects: string[]) => void;
}

export const WelcomeNameModal: React.FC<WelcomeNameModalProps> = ({
  open,
  onContinue,
  onSkip,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [nameSkipped, setNameSkipped] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [customSubjects, setCustomSubjects] = useState<string[]>([]);
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [subjectError, setSubjectError] = useState<string | null>(null);

  if (!open) return null;

  const allAvailableOptions = [...SUGGESTED_SUBJECTS, ...customSubjects];

  const toggleSubject = (subject: string) => {
    setSubjectError(null);
    setSelectedSubjects((prev) => {
      const lower = subject.toLowerCase();
      const exists = prev.some((item) => item.toLowerCase() === lower);
      if (exists) {
        return prev.filter((item) => item.toLowerCase() !== lower);
      }
      return [...prev, subject];
    });
  };

  const handleAddCustomSubject = () => {
    const collapsed = customSubjectInput.trim().replace(/\s+/g, ' ');
    if (!collapsed) {
      setSubjectError('Please enter a subject name.');
      return;
    }

    // Check case-insensitive duplicate against already-selected subjects
    const dupCheck = validateSubjectName(collapsed, selectedSubjects);
    if (!dupCheck.valid || !dupCheck.value) {
      setSubjectError(dupCheck.error ?? 'Invalid subject name.');
      return;
    }

    // If it matches an existing suggested or custom chip case-insensitively, select that chip
    const existingChip = allAvailableOptions.find(
      (opt) => opt.toLowerCase() === collapsed.toLowerCase()
    );
    if (existingChip) {
      setSelectedSubjects((prev) => [...prev, existingChip]);
      setCustomSubjectInput('');
      setSubjectError(null);
      return;
    }

    const cleanCustom = dupCheck.value;
    setCustomSubjects((prev) => [...prev, cleanCustom]);
    setSelectedSubjects((prev) => [...prev, cleanCustom]);
    setCustomSubjectInput('');
    setSubjectError(null);
  };

  const validateNameStep = (): { valid: boolean; name: string | null } => {
    if (nameSkipped || nameInput.length === 0) {
      return { valid: true, name: null };
    }
    const nameCheck = validateUserName(nameInput);
    if (!nameCheck.valid || !nameCheck.value) {
      return { valid: false, name: null };
    }
    return { valid: true, name: nameCheck.value };
  };

  const handleSkipName = () => {
    setNameSkipped(true);
    setNameInput('');
    setNameError(null);
    setSubjectError(null);

    // If 3+ unique subjects are already chosen, skipping name completes unnamed onboarding immediately
    if (selectedSubjects.length >= MIN_SETUP_SUBJECTS) {
      onSkip(selectedSubjects);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate name and subjects independently
    const nameResult = validateNameStep();
    if (!nameResult.valid) {
      const check = validateUserName(nameInput);
      setNameError(
        check.error ?? 'Please enter a valid name or click Skip for now.'
      );
    } else {
      setNameError(null);
    }

    const subjectsValid = selectedSubjects.length >= MIN_SETUP_SUBJECTS;
    if (!subjectsValid) {
      setSubjectError(
        `Please select at least ${MIN_SETUP_SUBJECTS} unique subjects to personalize StudySprint.`
      );
    } else {
      setSubjectError(null);
    }

    if (!nameResult.valid || !subjectsValid) {
      return;
    }

    if (nameSkipped || nameResult.name === null) {
      onSkip(selectedSubjects);
    } else {
      onContinue(nameResult.name, selectedSubjects);
    }
  };

  const remainingNeeded = Math.max(0, MIN_SETUP_SUBJECTS - selectedSubjects.length);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-dialog-title"
      aria-describedby="welcome-dialog-desc"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-xs"
    >
      <div className="arrival-welcome-card hybrid-hero-glow surface-card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-hairline bg-surface p-5 shadow-xl sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-accent/30">
            <img
              src="/assets/aistudio/image_932ebffb_05e73b2f.jpg"
              alt=""
              aria-hidden="true"
              className="h-full w-full scale-125 object-cover"
            />
          </span>
          <div>
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wider text-cyan uppercase">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Welcome to StudySprint</span>
            </p>
            <h2
              id="welcome-dialog-title"
              className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl"
            >
              Personalize your workspace
            </h2>
          </div>
        </div>

        <p
          id="welcome-dialog-desc"
          className="mt-3 text-xs leading-relaxed text-muted sm:text-sm"
        >
          Everything stays private in your browser. Optionally add your name (or skip for now) and pick at least {MIN_SETUP_SUBJECTS} subjects you&apos;re studying.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
          {/* Step 1: Optional Name */}
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="welcome-name-input"
                className="block text-xs font-semibold text-ink sm:text-sm"
              >
                What should we call you?{' '}
                <span className="font-normal text-muted">(optional)</span>
              </label>
            </div>

            {nameSkipped ? (
              <div
                role="status"
                className="mt-1.5 flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas px-3.5 py-2"
              >
                <span className="text-xs font-medium text-muted">
                  Name skipped — showing a generic dashboard greeting. Select at least {MIN_SETUP_SUBJECTS} subjects below to continue.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNameSkipped(false);
                    setNameError(null);
                  }}
                  className="text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  Add name
                </button>
              </div>
            ) : (
              <>
                <input
                  id="welcome-name-input"
                  type="text"
                  autoFocus
                  autoComplete="given-name"
                  maxLength={MAX_USER_NAME_LENGTH}
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  placeholder="e.g., Raj"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none"
                />
                {nameError ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                    {nameError}
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">
                    Up to {MAX_USER_NAME_LENGTH} characters. You can edit or remove it anytime in Settings.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Step 2: Preferred Subjects (Min 3) */}
          <div className="border-t border-hairline pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink sm:text-sm">
                <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Select your subjects</span>
              </span>
              <span
                className={`font-mono-num rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  remainingNeeded === 0
                    ? 'bg-success-soft text-success'
                    : 'bg-subtle text-muted'
                }`}
              >
                {selectedSubjects.length} / {MIN_SETUP_SUBJECTS} min
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted">
              Choose from suggested subjects or add your own custom subjects below.
            </p>

            {/* Suggested + Custom chips */}
            <div
              role="group"
              aria-label="Subject choices"
              className="mt-2.5 flex flex-wrap gap-2"
            >
              {allAvailableOptions.map((subj) => {
                const isSelected = selectedSubjects.some(
                  (item) => item.toLowerCase() === subj.toLowerCase()
                );
                return (
                  <button
                    key={subj}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleSubject(subj)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      isSelected
                        ? 'border-accent bg-accent-soft text-accent ring-1 ring-accent'
                        : 'border-hairline bg-canvas text-ink hover:bg-subtle'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : null}
                    <span>{subj}</span>
                  </button>
                );
              })}
            </div>

            {/* Add custom subject */}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <label htmlFor="welcome-custom-subject" className="sr-only">
                Add custom subject
              </label>
              <input
                id="welcome-custom-subject"
                type="text"
                maxLength={MAX_SUBJECT_NAME_LENGTH}
                value={customSubjectInput}
                onChange={(e) => {
                  setCustomSubjectInput(e.target.value);
                  if (subjectError) setSubjectError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomSubject();
                  }
                }}
                placeholder="Add custom subject (e.g., Economics)"
                className="min-h-[44px] w-full flex-1 rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomSubject}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-canvas px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add subject</span>
              </button>
            </div>

            {subjectError ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                {subjectError}
              </p>
            ) : remainingNeeded > 0 ? (
              <p className="mt-1.5 text-[11px] text-muted">
                Pick {remainingNeeded} more subject{remainingNeeded === 1 ? '' : 's'} to continue.
              </p>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-hairline pt-4 sm:flex-row sm:items-center sm:justify-end">
            {!nameSkipped ? (
              <button
                type="button"
                onClick={handleSkipName}
                className="min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
              >
                Skip for now
              </button>
            ) : null}
            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
