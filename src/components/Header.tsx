import React from 'react';
import {
  Award,
  Clock,
  History,
  LayoutDashboard,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import { AppTab, ThemeMode } from '../types/study';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  theme: ThemeMode;
  isDarkOnlyTheme?: boolean;
  onToggleTheme: () => void;
  onQuickLog: () => void;
  timerRunningLabel: string | null;
}

const TABS: {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    id: 'log',
    label: 'Log & Timer',
    mobileLabel: 'Log',
    icon: Clock,
  },
  {
    id: 'history',
    label: 'History & Exams',
    mobileLabel: 'History',
    icon: History,
  },
  {
    id: 'insights',
    label: 'Insights & Rewards',
    mobileLabel: 'Insights',
    icon: Award,
  },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  theme,
  isDarkOnlyTheme = false,
  onToggleTheme,
  onQuickLog,
  timerRunningLabel,
}) => {
  return (
    <>
      {/* Desktop Left Navigation Rail (follows active global theme & light/dark mode) */}
      <aside
        aria-label="Primary sidebar navigation"
        className="no-print arrival-nav-desktop hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-hairline md:bg-surface md:text-ink"
      >
        <div className="flex h-full flex-col justify-between px-4 py-5">
          <div className="space-y-6">
            {/* Brand */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                onSelectTab('dashboard');
              }}
              className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
              title="StudySprint — Smart Study Planner"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-accent/30">
                <img
                  src="/assets/aistudio/image_932ebffb_05e73b2f.jpg"
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full scale-125 object-cover"
                />
              </span>
              <span className="min-w-0">
                <span className="font-display block truncate text-lg font-bold tracking-tight text-ink">
                  StudySprint
                </span>
                <span className="block truncate text-[11px] font-medium text-muted">
                  Smart Study Planner
                </span>
              </span>
            </a>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onQuickLog}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log Session</span>
            </button>

            {/* Navigation Items */}
            <nav aria-label="Primary navigation" className="space-y-1">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-3 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      isActive
                        ? 'bg-accent-soft font-semibold text-ink ring-1 ring-accent/35'
                        : 'text-muted hover:bg-subtle hover:text-ink'
                    }`}
                  >
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-accent"
                      />
                    ) : null}
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-accent'
                            : 'text-muted group-hover:text-ink'
                        }`}
                        aria-hidden={true}
                      />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {tab.id === 'log' && timerRunningLabel ? (
                      <span className="font-mono-num shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-on-accent">
                        {timerRunningLabel}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Sidebar Footer: Appearance Mode & Local-First Indicator */}
          <div className="space-y-3 border-t border-hairline pt-4">
            <button
              type="button"
              onClick={onToggleTheme}
              disabled={isDarkOnlyTheme}
              aria-label={
                isDarkOnlyTheme
                  ? 'Midnight theme is dark only'
                  : theme === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              title={
                isDarkOnlyTheme
                  ? 'Midnight theme is dark only'
                  : theme === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-hairline bg-canvas px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex items-center gap-2">
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-accent" aria-hidden="true" />
                )}
                <span>
                  {isDarkOnlyTheme
                    ? 'Midnight (Dark)'
                    : theme === 'dark'
                      ? 'Dark Mode'
                      : 'Light Mode'}
                </span>
              </span>
              <span className="text-[11px] font-normal text-muted">
                {isDarkOnlyTheme ? 'Locked' : 'Switch'}
              </span>
            </button>
            <p className="px-1 text-[11px] text-muted">
              Saved locally in your browser
            </p>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (compact, non-sticky so <= 15% sticky height cap is easily preserved) */}
      <header className="no-print arrival-nav-mobile-top border-b border-hairline bg-surface md:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('dashboard');
            }}
            className="flex min-w-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-accent"
            title="StudySprint — Smart Study Planner"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-accent/30">
              <img
                src="/assets/aistudio/image_932ebffb_05e73b2f.jpg"
                alt=""
                aria-hidden="true"
                className="h-full w-full scale-125 object-cover"
              />
            </span>
            <span className="font-display truncate text-base font-bold tracking-tight text-ink">
              StudySprint
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              disabled={isDarkOnlyTheme}
              aria-label={
                isDarkOnlyTheme
                  ? 'Midnight theme is dark only'
                  : theme === 'dark'
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-hairline bg-canvas text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onQuickLog}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Log</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (single fixed bar, h-16 = 64px) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print arrival-nav-mobile-bottom fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4 items-center px-1">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  isActive ? 'text-accent' : 'text-muted hover:text-ink'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                  {tab.id === 'log' && timerRunningLabel ? (
                    <span
                      className="font-mono-num ml-1 rounded bg-accent px-1 text-[9px] font-bold text-on-accent"
                      aria-label={`Timer ${timerRunningLabel}`}
                    >
                      {timerRunningLabel}
                    </span>
                  ) : null}
                </span>
                <span className="whitespace-nowrap text-[11px] font-semibold">
                  {tab.mobileLabel}
                </span>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
