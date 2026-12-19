import React, { useState } from 'react';

export type ArrivalPhase = 'splash' | 'revealing' | 'done';

interface ArrivalSplashProps {
  phase: Exclude<ArrivalPhase, 'done'>;
  onDismiss: () => void;
}

export const ArrivalSplash: React.FC<ArrivalSplashProps> = ({
  phase,
  onDismiss,
}) => {
  const [logoFailed, setLogoFailed] = useState(false);
  const isExiting = phase === 'revealing';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Opening StudySprint"
      data-splash-phase={phase}
      onClick={onDismiss}
      className={`no-print arrival-splash fixed inset-0 z-[60] flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-canvas px-6 text-ink select-none ${
        isExiting ? 'arrival-splash-exit pointer-events-none' : 'cursor-pointer'
      }`}
    >
      {/* Subtle theme-tinted ambient wash across the splash backdrop */}
      <div
        aria-hidden="true"
        className="arrival-wash pointer-events-none absolute inset-0"
      />

      <div className="arrival-brand relative flex flex-col items-center text-center">
        {/* Subtle theme-tinted ambient glow behind logo */}
        <div
          aria-hidden="true"
          className="arrival-glow pointer-events-none absolute -inset-20 rounded-full"
        />

        {/* Existing StudySprint logo mark */}
        <div className="arrival-logo relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-hairline bg-surface shadow-lg ring-1 ring-accent/25 sm:h-24 sm:w-24">
          {!logoFailed ? (
            <img
              src="/assets/aistudio/image_932ebffb_05e73b2f.jpg"
              alt="StudySprint logo"
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-full w-full scale-125 object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="font-display text-3xl font-bold tracking-tight text-accent sm:text-4xl"
            >
              S
            </span>
          )}
        </div>

        {/* Wordmark & Tagline (independently staggered upward reveals) */}
        <div className="relative mt-5 space-y-1.5">
          <h1 className="arrival-title font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            StudySprint
          </h1>
          <p className="arrival-tagline text-xs font-medium tracking-wide text-muted sm:text-sm">
            Smart Study Planner
          </p>
        </div>

        {/* Thin intro duration bar (represents the 900ms intro beat, not fake loading) */}
        <div
          aria-hidden="true"
          className="arrival-progress-track relative mt-7 h-[2px] w-40 overflow-hidden rounded-full bg-track/80 sm:w-48"
        >
          <div className="arrival-progress-fill h-full w-full rounded-full bg-accent" />
        </div>
      </div>
    </div>
  );
};
