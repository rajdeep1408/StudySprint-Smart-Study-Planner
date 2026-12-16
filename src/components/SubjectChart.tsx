import React, { useState } from 'react';
import { BarChart3, PieChart, Plus } from 'lucide-react';
import { SubjectBreakdownItem } from '../types/study';
import { formatDecimalHours, formatDuration } from '../utils/dateUtils';

interface SubjectChartProps {
  data: SubjectBreakdownItem[];
  onQuickLog?: () => void;
}

export const SubjectChart: React.FC<SubjectChartProps> = ({ data, onQuickLog }) => {
  const [chartType, setChartType] = useState<'bar' | 'donut'>('bar');
  const [activeSubject, setActiveSubject] = useState<string | null>(null);

  const totalMinutes = data.reduce((sum, d) => sum + d.minutes, 0);
  const selectedItem =
    data.find((d) => d.subject === activeSubject) ?? null;

  if (data.length === 0 || totalMinutes === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline bg-canvas/70 px-5 py-10 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="mt-3 text-sm font-semibold text-ink">
          No study time recorded in the last 7 days
        </p>
        <p className="mt-1 max-w-sm text-xs text-muted">
          Log your first session to visualize hours and distribution across subjects.
        </p>
        {onQuickLog ? (
          <button
            type="button"
            onClick={onQuickLog}
            className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Log a session</span>
          </button>
        ) : null}
      </div>
    );
  }

  const maxMinutes = Math.max(...data.map((d) => d.minutes), 60);

  // Build SVG Donut geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          Hover, focus, or tap a subject to inspect exact hours.
        </p>
        <div
          role="group"
          aria-label="Chart display type"
          className="inline-flex rounded-xl border border-hairline bg-canvas p-1"
        >
          <button
            type="button"
            onClick={() => setChartType('bar')}
            aria-pressed={chartType === 'bar'}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
              chartType === 'bar'
                ? 'bg-surface text-accent shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bar</span>
          </button>
          <button
            type="button"
            onClick={() => setChartType('donut')}
            aria-pressed={chartType === 'donut'}
            className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
              chartType === 'donut'
                ? 'bg-surface text-accent shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            <PieChart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Donut</span>
          </button>
        </div>
      </div>

      {/* Live interactive inspection strip */}
      <div
        aria-live="polite"
        className="flex min-h-[42px] flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-canvas/80 px-3.5 py-2 text-xs"
      >
        {selectedItem ? (
          <>
            <span className="flex items-center gap-2 font-semibold text-ink">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                style={{ backgroundColor: selectedItem.color }}
              />
              {selectedItem.subject}
            </span>
            <span className="font-mono-num text-muted">
              {formatDuration(selectedItem.minutes)} ({selectedItem.percentage}%) ·{' '}
              {selectedItem.sessionsCount} session
              {selectedItem.sessionsCount === 1 ? '' : 's'}
            </span>
          </>
        ) : (
          <span className="text-muted">
            Total across {data.length} subject{data.length === 1 ? '' : 's'}:{' '}
            <strong className="font-mono-num text-ink">
              {formatDuration(totalMinutes)}
            </strong>{' '}
            <span className="font-mono-num">({formatDecimalHours(totalMinutes)})</span>
          </span>
        )}
      </div>

      {chartType === 'bar' ? (
        <div
          className="space-y-2"
          role="list"
          aria-label="Study time per subject bar chart"
        >
          {data.map((item) => {
            const widthPct = Math.max(4, Math.round((item.minutes / maxMinutes) * 100));
            const isSelected = activeSubject === item.subject;
            return (
              <button
                key={item.subject}
                type="button"
                role="listitem"
                onMouseEnter={() => setActiveSubject(item.subject)}
                onMouseLeave={() => setActiveSubject(null)}
                onFocus={() => setActiveSubject(item.subject)}
                onBlur={() => setActiveSubject(null)}
                onClick={() =>
                  setActiveSubject((prev) =>
                    prev === item.subject ? null : item.subject
                  )
                }
                className={`block w-full rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  isSelected
                    ? 'border-accent/40 bg-subtle'
                    : 'border-transparent hover:border-hairline hover:bg-canvas/70'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-ink">
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.subject}</span>
                  </span>
                  <span className="font-mono-num shrink-0 text-xs text-muted">
                    <strong className="text-ink">{formatDuration(item.minutes)}</strong> ·{' '}
                    {item.percentage}%
                  </span>
                </div>
                <svg
                  viewBox="0 0 100 6"
                  preserveAspectRatio="none"
                  className="h-2.5 w-full overflow-hidden rounded-full bg-track"
                  aria-hidden="true"
                >
                  <rect
                    x="0"
                    y="0"
                    width={widthPct}
                    height="6"
                    rx="3"
                    fill={item.color}
                  />
                </svg>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 py-2 sm:flex-row sm:items-center sm:justify-around">
          <div className="relative h-48 w-48 shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label="Study time per subject donut chart"
            >
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="22"
                className="text-track"
              />
              {data.map((item) => {
                const segmentLen =
                  (item.minutes / totalMinutes) * circumference;
                const dashArray = `${segmentLen} ${circumference - segmentLen}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segmentLen;
                const isSelected = activeSubject === item.subject;

                return (
                  <circle
                    key={item.subject}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={isSelected ? 26 : 22}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    tabIndex={0}
                    role="button"
                    aria-label={`${item.subject}: ${formatDuration(item.minutes)} (${item.percentage}%)`}
                    className="cursor-pointer transition-all duration-150 focus:outline-none"
                    onMouseEnter={() => setActiveSubject(item.subject)}
                    onMouseLeave={() => setActiveSubject(null)}
                    onFocus={() => setActiveSubject(item.subject)}
                    onBlur={() => setActiveSubject(null)}
                    onClick={() =>
                      setActiveSubject((prev) =>
                        prev === item.subject ? null : item.subject
                      )
                    }
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono-num text-lg font-bold text-ink">
                {selectedItem
                  ? formatDuration(selectedItem.minutes)
                  : formatDuration(totalMinutes)}
              </span>
              <span className="max-w-[96px] truncate text-[11px] font-medium text-muted">
                {selectedItem ? selectedItem.subject : '7-day total'}
              </span>
            </div>
          </div>

          <ul className="w-full flex-1 space-y-1.5 sm:max-w-xs">
            {data.map((item) => (
              <li key={item.subject}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveSubject(item.subject)}
                  onMouseLeave={() => setActiveSubject(null)}
                  onFocus={() => setActiveSubject(item.subject)}
                  onBlur={() => setActiveSubject(null)}
                  onClick={() =>
                    setActiveSubject((prev) =>
                      prev === item.subject ? null : item.subject
                    )
                  }
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                    activeSubject === item.subject
                      ? 'border-accent/40 bg-subtle'
                      : 'border-transparent hover:border-hairline hover:bg-canvas/70'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 font-semibold text-ink">
                    <span
                      aria-hidden="true"
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.subject}</span>
                  </span>
                  <span className="font-mono-num shrink-0 text-muted">
                    {formatDuration(item.minutes)} ({item.percentage}%)
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
