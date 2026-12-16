import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { MAX_USER_NAME_LENGTH, validateUserName } from '../utils/validation';

interface WelcomeNameModalProps {
  open: boolean;
  onContinue: (name: string) => void;
  onSkip: () => void;
}

export const WelcomeNameModal: React.FC<WelcomeNameModalProps> = ({
  open,
  onContinue,
  onSkip,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSkip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onSkip]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateUserName(nameInput);
    if (!check.valid || !check.value) {
      setError(check.error ?? 'Please enter a valid name or skip for now.');
      return;
    }
    setError(null);
    onContinue(check.value);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-dialog-title"
      aria-describedby="welcome-dialog-desc"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4 backdrop-blur-xs"
    >
      <div className="hybrid-hero-glow surface-card w-full max-w-md rounded-2xl border border-hairline bg-surface p-5 shadow-xl sm:p-6">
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
              What should we call you?
            </h2>
          </div>
        </div>

        <p
          id="welcome-dialog-desc"
          className="mt-3 text-xs leading-relaxed text-muted sm:text-sm"
        >
          Personalize your daily dashboard greeting. Your name stays saved privately in this browser, or you can skip for now.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="welcome-name-input"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Your name
            </label>
            <input
              id="welcome-name-input"
              type="text"
              autoFocus
              autoComplete="given-name"
              maxLength={MAX_USER_NAME_LENGTH}
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Raj"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-ink transition-colors placeholder:text-muted/70 focus:border-accent focus:outline-none"
            />
            {error ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
                {error}
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-muted">
                Up to {MAX_USER_NAME_LENGTH} characters. You can edit or remove it anytime in Settings.
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] w-full rounded-xl border border-hairline bg-canvas px-4 text-sm font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent sm:w-auto"
            >
              Skip for now
            </button>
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
