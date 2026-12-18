import React, { useState } from 'react';
import { X } from 'lucide-react';
import { StudySession } from '../types/study';
import { validateSessionInput } from '../utils/validation';

interface EditSessionModalProps {
  session: StudySession | null;
  todayKey: string;
  availableSubjects: string[];
  onSave: (updated: StudySession) => void;
  onClose: () => void;
}

export const EditSessionModal: React.FC<EditSessionModalProps> = ({
  session,
  todayKey,
  availableSubjects,
  onSave,
  onClose,
}) => {
  const [date, setDate] = useState(session?.date ?? todayKey);
  const [subject, setSubject] = useState(session?.subject ?? '');
  const [minutes, setMinutes] = useState(
    session ? String(session.durationMinutes) : ''
  );
  const [confidence, setConfidence] = useState<number>(session?.confidence ?? 3);
  const [topic, setTopic] = useState(session?.topic ?? '');
  const [note, setNote] = useState(session?.note ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!session) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateSessionInput(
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

    if (!res.valid || !res.parsed) {
      setErrors(res.errors);
      return;
    }

    onSave({
      id: session.id,
      ...res.parsed,
      createdAt: session.createdAt,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-session-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-xs"
    >
      <div className="surface-card max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-hairline bg-surface p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="edit-session-title"
            className="font-display text-xl font-bold text-ink"
          >
            Edit Study Session
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="edit-subject"
              className="block text-sm font-semibold text-ink"
            >
              Subject
            </label>
            <input
              id="edit-subject"
              type="text"
              list="edit-subject-list"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <datalist id="edit-subject-list">
              {availableSubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            {errors.subject ? (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.subject}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-date"
                className="block text-sm font-semibold text-ink"
              >
                Date
              </label>
              <input
                id="edit-date"
                type="date"
                max={todayKey}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {errors.date ? (
                <p role="alert" className="mt-1 text-xs text-danger">
                  {errors.date}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="edit-minutes"
                className="block text-sm font-semibold text-ink"
              >
                Duration (minutes)
              </label>
              <input
                id="edit-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={1440}
                step={1}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="font-mono-num mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {errors.durationMinutes ? (
                <p role="alert" className="mt-1 text-xs text-danger">
                  {errors.durationMinutes}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink">
              Confidence (1–5)
            </span>
            <div className="mt-1 grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setConfidence(n)}
                  className={`font-mono-num min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                    confidence === n
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-hairline bg-canvas text-ink hover:bg-subtle'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            {errors.confidence ? (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.confidence}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-topic"
                className="block text-sm font-semibold text-ink"
              >
                Topic Tag
              </label>
              <input
                id="edit-topic"
                type="text"
                maxLength={80}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-note"
                className="block text-sm font-semibold text-ink"
              >
                Short Note
              </label>
              <input
                id="edit-note"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-hairline bg-canvas px-4 text-sm font-semibold text-ink hover:bg-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
