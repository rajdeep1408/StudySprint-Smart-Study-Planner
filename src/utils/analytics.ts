import {
  BadgeStatus,
  DailyMinimumInfo,
  ExamItem,
  ExtraAlert,
  InactivityAlert,
  StreakResult,
  StudySession,
  StudySuggestion,
  SubjectBreakdownItem,
  SubjectTargetProgress,
  SubjectTargets,
  WeakestSubjectInfo,
  WeeklyRecap,
} from '../types/study';
import {
  diffDaysLocal,
  formatDayAndDate,
  formatDuration,
  getDaysLeftInCalendarWeek,
  getRollingWindowKeys,
  getShortWeekday,
  offsetLocalDateKey,
  parseLocalDateKey,
} from './dateUtils';
import { SUGGESTED_SUBJECTS } from './validation';

const SUBJECT_PALETTE = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-7)',
  'var(--chart-8)',
];

export function getSubjectColor(subject: string): string {
  const clean = subject.trim().toLowerCase();
  const knownIndex = SUGGESTED_SUBJECTS.findIndex((s) => s.toLowerCase() === clean);
  if (knownIndex >= 0) {
    return SUBJECT_PALETTE[knownIndex % SUBJECT_PALETTE.length];
  }
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return SUBJECT_PALETTE[hash % SUBJECT_PALETTE.length];
}

/**
 * Returns all sessions whose local date falls inside the rolling 7-day window
 * ending on todayKey: [today - 6 days .. today] inclusive.
 */
export function getSessionsInWindow(
  sessions: StudySession[],
  endKey: string,
  days: number
): StudySession[] {
  const startKey = offsetLocalDateKey(endKey, -(days - 1));
  return sessions.filter((s) => s.date >= startKey && s.date <= endKey);
}

/**
 * Computes total study minutes in the rolling 7-day window ("this week").
 */
export function getThisWeekMinutes(
  sessions: StudySession[],
  todayKey: string
): number {
  return getSessionsInWindow(sessions, todayKey, 7).reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
}

/**
 * Shared helper to compute average confidence across a rolling window ending on endKey.
 * Used by both Dashboard and Weekly Recap so numbers always agree.
 */
export function getAverageConfidenceInWindow(
  sessions: StudySession[],
  endKey: string,
  days: number = 7
): number | null {
  const inWindow = getSessionsInWindow(sessions, endKey, days);
  if (inWindow.length === 0) return null;
  const sum = inWindow.reduce((acc, s) => acc + s.confidence, 0);
  return sum / inWindow.length;
}

/**
 * Groups rolling 7-day sessions by subject with total minutes, avg confidence, and share %.
 */
export function getSubjectBreakdownLast7Days(
  sessions: StudySession[],
  todayKey: string
): SubjectBreakdownItem[] {
  const recent = getSessionsInWindow(sessions, todayKey, 7);
  const totalMinutes = recent.reduce((acc, s) => acc + s.durationMinutes, 0);
  const map = new Map<
    string,
    { minutes: number; count: number; confidenceSum: number }
  >();

  for (const s of recent) {
    const key = s.subject.trim();
    const existing = map.get(key) ?? { minutes: 0, count: 0, confidenceSum: 0 };
    existing.minutes += s.durationMinutes;
    existing.count += 1;
    existing.confidenceSum += s.confidence;
    map.set(key, existing);
  }

  const items: SubjectBreakdownItem[] = [];
  for (const [subject, stats] of map.entries()) {
    items.push({
      subject,
      minutes: stats.minutes,
      sessionsCount: stats.count,
      avgConfidence: stats.confidenceSum / stats.count,
      percentage:
        totalMinutes > 0 ? Math.round((stats.minutes / totalMinutes) * 100) : 0,
      color: getSubjectColor(subject),
    });
  }

  return items.sort(
    (a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject)
  );
}

/**
 * Finds the Weakest Subject = lowest average recorded confidence across all sessions.
 * Excludes archived subjects when archivedSubjectKeys is provided.
 * Tie-breaker: least total study time, then alphabetical subject name.
 */
export function getWeakestSubject(
  sessions: StudySession[],
  archivedSubjectKeys?: Set<string>
): WeakestSubjectInfo | null {
  if (sessions.length === 0) return null;

  const map = new Map<
    string,
    {
      subject: string;
      confidenceSum: number;
      lowestConfidence: number;
      count: number;
      totalMinutes: number;
    }
  >();

  for (const s of sessions) {
    const clean = s.subject.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (archivedSubjectKeys?.has(key)) continue;
    const entry = map.get(key) ?? {
      subject: clean,
      confidenceSum: 0,
      lowestConfidence: s.confidence,
      count: 0,
      totalMinutes: 0,
    };
    entry.confidenceSum += s.confidence;
    entry.lowestConfidence = Math.min(entry.lowestConfidence, s.confidence);
    entry.count += 1;
    entry.totalMinutes += s.durationMinutes;
    map.set(key, entry);
  }

  const summaries: WeakestSubjectInfo[] = [];
  for (const stats of map.values()) {
    summaries.push({
      subject: stats.subject,
      avgConfidence: stats.confidenceSum / stats.count,
      lowestConfidence: stats.lowestConfidence,
      totalMinutes: stats.totalMinutes,
      sessionsCount: stats.count,
    });
  }

  summaries.sort((a, b) => {
    if (Math.abs(a.avgConfidence - b.avgConfidence) > 1e-6) {
      return a.avgConfidence - b.avgConfidence;
    }
    if (a.totalMinutes !== b.totalMinutes) {
      return a.totalMinutes - b.totalMinutes;
    }
    return a.subject.localeCompare(b.subject);
  });

  return summaries[0] ?? null;
}

/**
 * Generates inactivity alerts for any subject whose most recent session
 * is >= 3 calendar days ago.
 * Exact wording: "You haven't studied {Subject} for {N} days. Time to revise it!"
 */
export function getInactivityAlerts(
  sessions: StudySession[],
  todayKey: string,
  archivedSubjectKeys?: Set<string>
): InactivityAlert[] {
  const latestBySubject = new Map<string, { subject: string; lastDate: string }>();
  for (const s of sessions) {
    if (s.date > todayKey) continue;
    const clean = s.subject.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (archivedSubjectKeys?.has(key)) continue;
    const prev = latestBySubject.get(key);
    if (!prev || s.date > prev.lastDate) {
      latestBySubject.set(key, { subject: clean, lastDate: s.date });
    }
  }

  const alerts: InactivityAlert[] = [];
  for (const { subject, lastDate } of latestBySubject.values()) {
    const days = diffDaysLocal(lastDate, todayKey);
    if (days >= 3) {
      alerts.push({
        subject,
        daysSinceLastSession: days,
        lastDate,
        message: `You haven't studied ${subject} for ${days} days. Time to revise it!`,
      });
    }
  }

  return alerts.sort(
    (a, b) =>
      b.daysSinceLastSession - a.daysSinceLastSession ||
      a.subject.localeCompare(b.subject)
  );
}

/**
 * Computes current streak, longest streak ever, whether today needs a session
 * to preserve an active streak from yesterday, and a 14-day calendar strip.
 */
export function computeStreak(
  sessions: StudySession[],
  todayKey: string
): StreakResult {
  const minutesByDate = new Map<string, number>();
  for (const s of sessions) {
    if (!parseLocalDateKey(s.date) || s.date > todayKey) continue;
    minutesByDate.set(
      s.date,
      (minutesByDate.get(s.date) ?? 0) + s.durationMinutes
    );
  }

  const studiedToday = (minutesByDate.get(todayKey) ?? 0) > 0;
  const yesterdayKey = offsetLocalDateKey(todayKey, -1);
  const studiedYesterday = (minutesByDate.get(yesterdayKey) ?? 0) > 0;

  let currentStreak = 0;
  if (studiedToday) {
    let cursor = todayKey;
    while ((minutesByDate.get(cursor) ?? 0) > 0) {
      currentStreak += 1;
      cursor = offsetLocalDateKey(cursor, -1);
    }
  } else if (studiedYesterday) {
    let cursor = yesterdayKey;
    while ((minutesByDate.get(cursor) ?? 0) > 0) {
      currentStreak += 1;
      cursor = offsetLocalDateKey(cursor, -1);
    }
  }

  const needsStudyToday = !studiedToday && currentStreak > 0;

  // Compute longest streak across all recorded dates
  const sortedDates = Array.from(minutesByDate.keys()).sort();
  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedDates.length; i++) {
    if (i === 0) {
      running = 1;
    } else {
      const gap = diffDaysLocal(sortedDates[i - 1], sortedDates[i]);
      running = gap === 1 ? running + 1 : 1;
    }
    if (running > longestStreak) {
      longestStreak = running;
    }
  }

  const last14Keys = getRollingWindowKeys(todayKey, 14);
  const last14Days = last14Keys.map((dateKey) => {
    const mins = minutesByDate.get(dateKey) ?? 0;
    const parsed = parseLocalDateKey(dateKey);
    return {
      dateKey,
      shortDay: getShortWeekday(dateKey).slice(0, 1),
      dayNumber: parsed ? String(parsed.getDate()) : '',
      totalMinutes: mins,
      hasSession: mins > 0,
      isToday: dateKey === todayKey,
    };
  });

  return {
    currentStreak,
    longestStreak,
    studiedToday,
    needsStudyToday,
    last14Days,
  };
}

/**
 * Purely computes all 9 achievement badges directly from sessions & weeklyGoalHours
 * so edits and deletions immediately update badge status.
 */
export function computeBadges(
  sessions: StudySession[],
  weeklyGoalHours: number,
  todayKey: string
): BadgeStatus[] {
  const streak = computeStreak(sessions, todayKey);
  const thisWeekSessions = getSessionsInWindow(sessions, todayKey, 7);
  const thisWeekMinutes = thisWeekSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const goalMinutes = Math.round(weeklyGoalHours * 60);

  // Sum per calendar day for Marathon check (4+ hours = 240+ mins in a single day)
  const dayTotals = new Map<string, number>();
  let totalAllTimeMinutes = 0;
  for (const s of sessions) {
    totalAllTimeMinutes += s.durationMinutes;
    dayTotals.set(s.date, (dayTotals.get(s.date) ?? 0) + s.durationMinutes);
  }
  let maxSingleDayMinutes = 0;
  for (const mins of dayTotals.values()) {
    if (mins > maxSingleDayMinutes) maxSingleDayMinutes = mins;
  }

  // Distinct subjects studied in the last 7 days
  const weeklySubjects = new Set(thisWeekSessions.map((s) => s.subject.trim()));

  // Confidence Climber: any subject with >= 2 sessions whose recent half avg >= earlier half avg + 1.0
  const bySubject = new Map<string, StudySession[]>();
  for (const s of sessions) {
    const arr = bySubject.get(s.subject) ?? [];
    arr.push(s);
    bySubject.set(s.subject, arr);
  }
  let climberSubject: string | null = null;
  for (const [subject, list] of bySubject.entries()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
    );
    const mid = Math.floor(sorted.length / 2);
    const earlier = sorted.slice(0, mid);
    const recent = sorted.slice(mid);
    const earlierAvg =
      earlier.reduce((sum, s) => sum + s.confidence, 0) / earlier.length;
    const recentAvg =
      recent.reduce((sum, s) => sum + s.confidence, 0) / recent.length;
    if (recentAvg - earlierAvg >= 1.0 - 1e-6) {
      climberSubject = subject;
      break;
    }
  }

  return [
    {
      id: 'first-step',
      title: 'First Step',
      description: 'Begin your study ledger by logging your very first session.',
      conditionLabel: 'Log 1 study session',
      earned: sessions.length >= 1,
    },
    {
      id: 'streak-3',
      title: '3-Day Streak',
      description: 'Build steady momentum across three consecutive days.',
      conditionLabel: 'Study 3 consecutive days',
      earned: streak.longestStreak >= 3,
    },
    {
      id: 'streak-7',
      title: '7-Day Streak',
      description: 'Complete a full unbroken week of daily study.',
      conditionLabel: 'Study 7 consecutive days',
      earned: streak.longestStreak >= 7,
    },
    {
      id: 'streak-14',
      title: '14-Day Streak',
      description: 'Two solid weeks of unbroken study discipline.',
      conditionLabel: 'Study 14 consecutive days',
      earned: streak.longestStreak >= 14,
    },
    {
      id: 'goal-getter',
      title: 'Goal Getter',
      description: 'Reach or exceed your weekly target within the last 7 days.',
      conditionLabel: `Hit ${weeklyGoalHours}h in 7 days`,
      earned: goalMinutes > 0 && thisWeekMinutes >= goalMinutes,
    },
    {
      id: 'marathon',
      title: 'Marathon',
      description: 'Log 4 or more hours of study in a single calendar day.',
      conditionLabel: '4+ hours in one day',
      earned: maxSingleDayMinutes >= 240,
      detail:
        maxSingleDayMinutes > 0
          ? `Best day: ${formatDuration(maxSingleDayMinutes)}`
          : undefined,
    },
    {
      id: 'all-rounder',
      title: 'All-Rounder',
      description: 'Balance your focus across 4 or more subjects this week.',
      conditionLabel: '4+ subjects in 7 days',
      earned: weeklySubjects.size >= 4,
      detail: `${weeklySubjects.size} of 4 subjects this week`,
    },
    {
      id: 'confidence-climber',
      title: 'Confidence Climber',
      description:
        "Raise a subject's average confidence by at least 1.0 point over earlier sessions.",
      conditionLabel: '+1.0 confidence gain in a subject',
      earned: climberSubject !== null,
      detail: climberSubject ? `Achieved in ${climberSubject}` : undefined,
    },
    {
      id: 'century-club',
      title: 'Century Club',
      description: 'Accumulate 100 total hours of logged study.',
      conditionLabel: '100 total hours logged',
      earned: totalAllTimeMinutes >= 6000,
      detail: `${(totalAllTimeMinutes / 60).toFixed(1)} / 100h`,
    },
  ];
}

/**
 * Generates the Weekly Recap comparing [today-6 .. today] vs [today-13 .. today-7].
 */
export function computeWeeklyRecap(
  sessions: StudySession[],
  weeklyGoalHours: number,
  todayKey: string,
  archivedSubjectKeys?: Set<string>
): WeeklyRecap {
  const periodStart = offsetLocalDateKey(todayKey, -6);
  const prevEnd = offsetLocalDateKey(todayKey, -7);
  const currentSessions = getSessionsInWindow(sessions, todayKey, 7);
  const prevSessions = getSessionsInWindow(sessions, prevEnd, 7);

  const totalMinutes = currentSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const prevTotalMinutes = prevSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const deltaMinutes = totalMinutes - prevTotalMinutes;
  const goalMinutes = Math.round(weeklyGoalHours * 60);
  const goalPercent =
    goalMinutes > 0 ? Math.round((totalMinutes / goalMinutes) * 100) : 0;

  // Subject totals this week
  const subjMinutes = new Map<string, number>();
  for (const s of currentSessions) {
    subjMinutes.set(
      s.subject,
      (subjMinutes.get(s.subject) ?? 0) + s.durationMinutes
    );
  }
  let mostStudiedSubject: string | null = null;
  let mostStudiedMinutes = 0;
  for (const [subj, mins] of subjMinutes.entries()) {
    if (mins > mostStudiedMinutes) {
      mostStudiedSubject = subj;
      mostStudiedMinutes = mins;
    }
  }

  // Neglected subject: check inactivity across active studied subjects first,
  // or lowest studied active subject this week.
  const allSubjects = Array.from(new Set(sessions.map((s) => s.subject))).filter(
    (subj) => !archivedSubjectKeys?.has(subj.trim().toLowerCase())
  );
  const inactivity = getInactivityAlerts(sessions, todayKey, archivedSubjectKeys);
  let neglectedSubject: string | null = null;
  let neglectedReason = 'All active subjects studied recently';

  if (inactivity.length > 0) {
    neglectedSubject = inactivity[0].subject;
    neglectedReason = `${inactivity[0].daysSinceLastSession} days without a session`;
  } else if (allSubjects.length > 1) {
    const sortedByWeekly = allSubjects
      .map((subj) => ({ subj, mins: subjMinutes.get(subj) ?? 0 }))
      .sort((a, b) => a.mins - b.mins || a.subj.localeCompare(b.subj));
    if (sortedByWeekly[0].subj !== mostStudiedSubject) {
      neglectedSubject = sortedByWeekly[0].subj;
      neglectedReason =
        sortedByWeekly[0].mins === 0
          ? 'No sessions this week'
          : `Only ${formatDuration(sortedByWeekly[0].mins)} this week`;
    }
  }

  // Best day in current 7 days
  const dayMap = new Map<string, number>();
  for (const s of currentSessions) {
    dayMap.set(s.date, (dayMap.get(s.date) ?? 0) + s.durationMinutes);
  }
  let bestDayKey: string | null = null;
  let bestDayMinutes = 0;
  for (const [d, mins] of dayMap.entries()) {
    if (mins > bestDayMinutes) {
      bestDayKey = d;
      bestDayMinutes = mins;
    }
  }

  const avgConfidence = getAverageConfidenceInWindow(sessions, todayKey, 7);
  const prevAvgConfidence = getAverageConfidenceInWindow(sessions, prevEnd, 7);
  const confidenceDelta =
    avgConfidence !== null && prevAvgConfidence !== null
      ? avgConfidence - prevAvgConfidence
      : null;

  // Rule-based friendly one-line verdict
  let verdict = 'Log a few sessions this week to unlock your weekly summary.';
  if (currentSessions.length > 0) {
    if (goalPercent >= 100 && neglectedSubject) {
      verdict = `Target achieved! Keep momentum and give ${neglectedSubject} a fresh review next.`;
    } else if (goalPercent >= 100) {
      verdict = 'Outstanding week—you hit your weekly study goal with balanced coverage.';
    } else if (deltaMinutes > 0 && neglectedSubject) {
      verdict = `Strong upward trend (+${formatDuration(deltaMinutes)} vs last week)! ${neglectedSubject} needs attention next.`;
    } else if (neglectedSubject) {
      verdict = `Steady effort so far—schedule a block for ${neglectedSubject} to close the gap.`;
    } else {
      verdict = `Solid focus across ${currentSessions.length} session${currentSessions.length === 1 ? '' : 's'} this week.`;
    }
  }

  return {
    periodStart,
    periodEnd: todayKey,
    totalMinutes,
    prevTotalMinutes,
    deltaMinutes,
    sessionsCount: currentSessions.length,
    prevSessionsCount: prevSessions.length,
    goalMinutes,
    goalPercent,
    mostStudiedSubject,
    mostStudiedMinutes,
    neglectedSubject,
    neglectedReason,
    bestDayKey,
    bestDayMinutes,
    avgConfidence,
    prevAvgConfidence,
    confidenceDelta,
    verdict,
  };
}

export function formatRecapShareText(recap: WeeklyRecap): string {
  const deltaPrefix = recap.deltaMinutes >= 0 ? '+' : '-';
  const deltaText = `${deltaPrefix}${formatDuration(Math.abs(recap.deltaMinutes))} vs last week`;
  const confText =
    recap.avgConfidence !== null
      ? `${recap.avgConfidence.toFixed(1)}/5` +
        (recap.confidenceDelta !== null
          ? ` (${recap.confidenceDelta >= 0 ? '+' : ''}${recap.confidenceDelta.toFixed(1)} vs last week)`
          : '')
      : 'N/A';

  return [
    `StudySprint Weekly Recap (${recap.periodStart} to ${recap.periodEnd})`,
    `Total Study Time: ${formatDuration(recap.totalMinutes)} (${deltaText})`,
    `Sessions Logged: ${recap.sessionsCount}`,
    `Weekly Goal Progress: ${recap.goalPercent}% of ${formatDuration(recap.goalMinutes)}`,
    `Most-Studied Subject: ${recap.mostStudiedSubject ? `${recap.mostStudiedSubject} (${formatDuration(recap.mostStudiedMinutes)})` : 'None'}`,
    `Needs Attention: ${recap.neglectedSubject ? `${recap.neglectedSubject} (${recap.neglectedReason})` : 'None'}`,
    `Best Study Day: ${recap.bestDayKey ? `${formatDayAndDate(recap.bestDayKey)} (${formatDuration(recap.bestDayMinutes)})` : 'None'}`,
    `Average confidence (last 7 days): ${confText}`,
    `Verdict: ${recap.verdict}`,
  ].join('\n');
}

/**
 * Computes daily minimum minutes needed today to stay on pace for the weekly goal.
 */
export function computeDailyMinimum(
  thisWeekMinutes: number,
  weeklyGoalHours: number,
  todayKey: string
): DailyMinimumInfo {
  const goalMinutes = Math.round(weeklyGoalHours * 60);
  const remainingMinutes = Math.max(0, goalMinutes - thisWeekMinutes);
  const daysLeftInWeek = getDaysLeftInCalendarWeek(todayKey);

  if (remainingMinutes === 0) {
    return {
      remainingMinutes: 0,
      daysLeftInWeek,
      neededTodayMinutes: 0,
      goalMet: true,
      message: 'Weekly goal already met — any study today is bonus momentum!',
    };
  }

  const neededTodayMinutes = Math.ceil(remainingMinutes / daysLeftInWeek);
  return {
    remainingMinutes,
    daysLeftInWeek,
    neededTodayMinutes,
    goalMet: false,
    message: `You need ${formatDuration(neededTodayMinutes)} today to stay on track for your weekly goal`,
  };
}

/**
 * Ranks subjects and recommends the top 3 to study today based on:
 * 1) low average confidence, 2) days since last studied, 3) upcoming exam nearness.
 */
export function computeStudySuggestions(
  sessions: StudySession[],
  exams: ExamItem[],
  subjectTargets: SubjectTargets,
  todayKey: string,
  activeSubjects: string[] = [],
  archivedSubjectKeys?: Set<string>
): StudySuggestion[] {
  const subjectByKey = new Map<string, string>();
  const addIfNotArchived = (subj: string) => {
    const clean = subj.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (archivedSubjectKeys?.has(key)) return;
    if (!subjectByKey.has(key)) {
      subjectByKey.set(key, clean);
    }
  };

  for (const subj of activeSubjects) addIfNotArchived(subj);
  for (const s of sessions) addIfNotArchived(s.subject);
  for (const e of exams) {
    if (e.date >= todayKey) addIfNotArchived(e.subject);
  }
  for (const subj of Object.keys(subjectTargets)) {
    addIfNotArchived(subj);
  }

  const statsBySubject = new Map<
    string,
    { confSum: number; count: number; lastDate: string | null }
  >();
  for (const s of sessions) {
    if (s.date > todayKey) continue;
    const key = s.subject.trim().toLowerCase();
    if (!key) continue;
    const prev = statsBySubject.get(key) ?? {
      confSum: 0,
      count: 0,
      lastDate: null,
    };
    prev.confSum += s.confidence;
    prev.count += 1;
    if (!prev.lastDate || s.date > prev.lastDate) {
      prev.lastDate = s.date;
    }
    statsBySubject.set(key, prev);
  }

  const nearestExamBySubject = new Map<string, number>();
  for (const exam of exams) {
    if (exam.date < todayKey) continue;
    const key = exam.subject.trim().toLowerCase();
    if (!key) continue;
    const daysLeft = diffDaysLocal(todayKey, exam.date);
    const prev = nearestExamBySubject.get(key);
    if (prev === undefined || daysLeft < prev) {
      nearestExamBySubject.set(key, daysLeft);
    }
  }

  const suggestions: StudySuggestion[] = [];
  for (const [key, subject] of subjectByKey.entries()) {
    const stat = statsBySubject.get(key);
    const avgConfidence = stat ? stat.confSum / stat.count : null;
    const daysSinceLast =
      stat && stat.lastDate ? diffDaysLocal(stat.lastDate, todayKey) : null;
    const daysUntilExam = nearestExamBySubject.get(key) ?? null;

    const confidenceScore = avgConfidence !== null ? (6 - avgConfidence) * 2.5 : 7;
    const inactivityScore =
      daysSinceLast !== null ? Math.min(daysSinceLast, 14) * 1.5 : 8;
    const examScore =
      daysUntilExam !== null && daysUntilExam <= 14
        ? (15 - daysUntilExam) * 1.8
        : 0;

    const totalScore = confidenceScore + inactivityScore + examScore;

    const reasonParts: string[] = [];
    if (avgConfidence !== null && avgConfidence <= 3.2) {
      reasonParts.push(`Low confidence (${avgConfidence.toFixed(1)})`);
    }
    if (daysSinceLast !== null && daysSinceLast >= 3) {
      reasonParts.push(`${daysSinceLast} days inactive`);
    } else if (daysSinceLast === null) {
      reasonParts.push('Not studied yet');
    }
    if (daysUntilExam !== null && daysUntilExam <= 14) {
      reasonParts.push(
        daysUntilExam === 0
          ? 'Exam today'
          : `Exam in ${daysUntilExam} day${daysUntilExam === 1 ? '' : 's'}`
      );
    }
    if (reasonParts.length === 0) {
      reasonParts.push(
        avgConfidence !== null
          ? `Keep confidence sharp (${avgConfidence.toFixed(1)}/5)`
          : 'Routine maintenance review'
      );
    }

    const suggestedMinutes =
      totalScore >= 16 ? 50 : totalScore >= 10 ? 40 : 25;

    suggestions.push({
      subject,
      suggestedMinutes,
      score: totalScore,
      reason: reasonParts.join(' and '),
      avgConfidence,
      daysSinceLast,
      daysUntilExam,
    });
  }

  return suggestions
    .sort((a, b) => b.score - a.score || a.subject.localeCompare(b.subject))
    .slice(0, 3);
}

/**
 * Evaluates optional weekly per-subject targets against last 7 days of study.
 */
export function computeSubjectTargetProgress(
  sessions: StudySession[],
  subjectTargets: SubjectTargets,
  todayKey: string
): SubjectTargetProgress[] {
  const recent = getSessionsInWindow(sessions, todayKey, 7);
  const minsBySubject = new Map<string, number>();
  for (const s of recent) {
    const key = s.subject.trim().toLowerCase();
    minsBySubject.set(key, (minsBySubject.get(key) ?? 0) + s.durationMinutes);
  }

  const daysLeft = getDaysLeftInCalendarWeek(todayKey);
  const expectedPace = (8 - daysLeft) / 7; // e.g., 1/7 on Mon, 7/7 on Sun

  const rows: SubjectTargetProgress[] = [];
  for (const [subject, targetHours] of Object.entries(subjectTargets)) {
    if (!Number.isFinite(targetHours) || targetHours <= 0) continue;
    const targetMinutes = targetHours * 60;
    const loggedMinutes = minsBySubject.get(subject.trim().toLowerCase()) ?? 0;
    const percent = Math.min(
      100,
      Math.round((loggedMinutes / targetMinutes) * 100)
    );
    const actualPace = loggedMinutes / targetMinutes;
    const isBehind = loggedMinutes < targetMinutes && actualPace + 0.15 < expectedPace;

    rows.push({
      subject,
      targetHours,
      loggedMinutes,
      percent,
      isBehind,
    });
  }

  return rows.sort((a, b) => a.percent - b.percent || a.subject.localeCompare(b.subject));
}

/**
 * Builds extra smart alerts for exam nearness (<= 7 days with low time/confidence),
 * low confidence subjects, and behind-pace subject targets.
 */
export function getExtraAlerts(
  sessions: StudySession[],
  exams: ExamItem[],
  subjectTargets: SubjectTargets,
  todayKey: string,
  archivedSubjectKeys?: Set<string>
): ExtraAlert[] {
  const alerts: ExtraAlert[] = [];
  const breakdown7d = getSubjectBreakdownLast7Days(sessions, todayKey);
  const mins7dMap = new Map(
    breakdown7d.map((b) => [b.subject.trim().toLowerCase(), b.minutes])
  );

  // All-time average confidence per subject (case-insensitive)
  const confMap = new Map<string, { sum: number; count: number }>();
  for (const s of sessions) {
    const key = s.subject.trim().toLowerCase();
    const curr = confMap.get(key) ?? { sum: 0, count: 0 };
    curr.sum += s.confidence;
    curr.count += 1;
    confMap.set(key, curr);
  }

  for (const exam of exams) {
    if (exam.date < todayKey) continue;
    const examKey = exam.subject.trim().toLowerCase();
    if (archivedSubjectKeys?.has(examKey)) continue;
    const daysLeft = diffDaysLocal(todayKey, exam.date);
    if (daysLeft <= 7) {
      const recentMins = mins7dMap.get(examKey) ?? 0;
      const confEntry = confMap.get(examKey);
      const avgConf = confEntry ? confEntry.sum / confEntry.count : null;
      if (recentMins < 120 || (avgConf !== null && avgConf < 3.0)) {
        const issues: string[] = [];
        if (recentMins < 120) {
          issues.push(`only ${formatDuration(recentMins)} logged in the last 7 days`);
        }
        if (avgConf !== null && avgConf < 3.0) {
          issues.push(`low confidence (${avgConf.toFixed(1)}/5)`);
        }
        alerts.push({
          id: `exam-${exam.id}`,
          kind: 'exam',
          severity: 'high',
          subject: exam.subject,
          title: `${exam.title} is in ${daysLeft === 0 ? 'today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`}`,
          detail: `${exam.subject} needs urgent review (${issues.join(' and ')}).`,
        });
      }
    }
  }

  const targetProgress = computeSubjectTargetProgress(
    sessions,
    subjectTargets,
    todayKey
  );
  for (const tp of targetProgress) {
    if (archivedSubjectKeys?.has(tp.subject.trim().toLowerCase())) continue;
    if (tp.isBehind) {
      const remaining = Math.max(0, Math.round(tp.targetHours * 60 - tp.loggedMinutes));
      alerts.push({
        id: `target-${tp.subject}`,
        kind: 'target',
        severity: 'medium',
        subject: tp.subject,
        title: `${tp.subject} is behind its weekly target`,
        detail: `${formatDuration(tp.loggedMinutes)} of ${tp.targetHours}h logged (${formatDuration(remaining)} remaining).`,
      });
    }
  }

  return alerts;
}
