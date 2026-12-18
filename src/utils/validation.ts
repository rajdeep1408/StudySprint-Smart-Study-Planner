import { parseLocalDateKey } from './dateUtils';

export const SUGGESTED_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Computer Science',
  'History',
  'Geography',
];

export const DEMO_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'English',
  'Computer Science',
];

export const MIN_SETUP_SUBJECTS = 3;
export const MAX_SUBJECT_NAME_LENGTH = 60;

/**
 * Trims whitespace, collapses internal multiple spaces, and matches
 * existing subjects case-insensitively so " science " merges cleanly with "Science".
 */
export function normalizeSubject(
  raw: string,
  existingSubjects: string[] = []
): string {
  const collapsed = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!collapsed) return '';

  const lower = collapsed.toLowerCase();
  for (const candidate of existingSubjects) {
    if (candidate.trim().toLowerCase() === lower) {
      return candidate.trim();
    }
  }

  // Capitalize first letter if user typed all lowercase
  if (collapsed === lower) {
    return collapsed.charAt(0).toUpperCase() + collapsed.slice(1);
  }
  return collapsed;
}

/**
 * Validates a subject name for setup, adding, or renaming.
 * Rejects blank names, excessively long names, and case-insensitive duplicates.
 */
export function validateSubjectName(
  raw: string,
  existingSubjects: string[] = []
): { valid: boolean; error?: string; value?: string } {
  const collapsed = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!collapsed) {
    return { valid: false, error: 'Please enter a subject name.' };
  }
  if (collapsed.length > MAX_SUBJECT_NAME_LENGTH) {
    return {
      valid: false,
      error: `Subject name must be ${MAX_SUBJECT_NAME_LENGTH} characters or fewer.`,
    };
  }

  const lower = collapsed.toLowerCase();
  const duplicate = existingSubjects.find(
    (item) => item.trim().toLowerCase() === lower
  );
  if (duplicate) {
    return {
      valid: false,
      error: `"${duplicate.trim()}" is already in your subjects.`,
    };
  }

  const formatted =
    collapsed === lower
      ? collapsed.charAt(0).toUpperCase() + collapsed.slice(1)
      : collapsed;

  return { valid: true, value: formatted };
}

export interface SessionValidationResult {
  valid: boolean;
  errors: {
    subject?: string;
    durationMinutes?: string;
    confidence?: string;
    date?: string;
  };
  parsed?: {
    subject: string;
    durationMinutes: number;
    confidence: number;
    date: string;
    topic?: string;
    note?: string;
  };
}

/**
 * Strict validation shared by both Add Session and Edit Session workflows.
 * Rejects blank subjects, non-whole-number minutes outside 1..1440,
 * confidence outside 1..5, invalid dates, and future dates.
 */
export function validateSessionInput(
  input: {
    subject: string;
    durationMinutes: string | number;
    confidence: string | number;
    date: string;
    topic?: string;
    note?: string;
  },
  todayKey: string,
  existingSubjects: string[] = []
): SessionValidationResult {
  const errors: SessionValidationResult['errors'] = {};

  const normalizedSubject = normalizeSubject(input.subject, existingSubjects);
  if (!normalizedSubject) {
    errors.subject = 'Please enter a subject name.';
  } else if (normalizedSubject.length > 60) {
    errors.subject = 'Subject name must be 60 characters or fewer.';
  }

  const rawMinStr = String(input.durationMinutes).trim();
  const minsNum = Number(rawMinStr);
  if (
    !rawMinStr ||
    !/^\d+$/.test(rawMinStr) ||
    !Number.isInteger(minsNum) ||
    minsNum < 1 ||
    minsNum > 1440
  ) {
    errors.durationMinutes =
      'Duration must be a whole number of minutes between 1 and 1440.';
  }

  const rawConfStr = String(input.confidence).trim();
  const confNum = Number(rawConfStr);
  if (
    !rawConfStr ||
    !/^\d+$/.test(rawConfStr) ||
    !Number.isInteger(confNum) ||
    confNum < 1 ||
    confNum > 5
  ) {
    errors.confidence = 'Confidence must be a whole number between 1 and 5.';
  }

  const trimmedDate = String(input.date).trim();
  const parsedDate = parseLocalDateKey(trimmedDate);
  if (!parsedDate) {
    errors.date = 'Please choose a valid date.';
  } else if (trimmedDate > todayKey) {
    errors.date = 'Future dates are not allowed for logged study sessions.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const cleanTopic = input.topic ? input.topic.trim() : undefined;
  const cleanNote = input.note ? input.note.trim() : undefined;

  return {
    valid: true,
    errors: {},
    parsed: {
      subject: normalizedSubject,
      durationMinutes: minsNum,
      confidence: confNum,
      date: trimmedDate,
      topic: cleanTopic || undefined,
      note: cleanNote || undefined,
    },
  };
}

/**
 * Validates weekly goal hours: must be a finite positive number up to 100.
 */
export function validateWeeklyGoal(raw: string | number): {
  valid: boolean;
  error?: string;
  value?: number;
} {
  const str = String(raw).trim();
  if (!str) {
    return { valid: false, error: 'Weekly goal is required.' };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0 || num > 100) {
    return {
      valid: false,
      error: 'Weekly goal must be a positive number up to 100 hours.',
    };
  }
  return { valid: true, value: Math.round(num * 10) / 10 };
}

/**
 * Validates exam creation/editing: requires subject, valid date not in the past.
 */
export function validateExamInput(
  input: { subject: string; title: string; date: string },
  todayKey: string,
  existingSubjects: string[] = []
): {
  valid: boolean;
  errors: { subject?: string; title?: string; date?: string };
  parsed?: { subject: string; title: string; date: string };
} {
  const errors: { subject?: string; title?: string; date?: string } = {};
  const normalizedSubject = normalizeSubject(input.subject, existingSubjects);
  if (!normalizedSubject) {
    errors.subject = 'Please select or enter a subject.';
  }

  const cleanTitle = input.title.trim();
  if (cleanTitle.length > 80) {
    errors.title = 'Exam title must be 80 characters or fewer.';
  }

  const trimmedDate = input.date.trim();
  const parsedDate = parseLocalDateKey(trimmedDate);
  if (!parsedDate) {
    errors.date = 'Please select a valid exam date.';
  } else if (trimmedDate < todayKey) {
    errors.date = 'Exam date cannot be in the past.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    parsed: {
      subject: normalizedSubject,
      title: cleanTitle || `${normalizedSubject} Exam`,
      date: trimmedDate,
    },
  };
}

/**
 * Validates optional From/To history date filter range.
 */
export function validateHistoryDateRange(
  fromDate: string,
  toDate: string,
  todayKey?: string
): string | null {
  if (fromDate && !parseLocalDateKey(fromDate)) {
    return 'From date is invalid.';
  }
  if (toDate && !parseLocalDateKey(toDate)) {
    return 'To date is invalid.';
  }
  if (todayKey && fromDate && fromDate > todayKey) {
    return '"From" date cannot be in the future.';
  }
  if (todayKey && toDate && toDate > todayKey) {
    return '"To" date cannot be in the future.';
  }
  if (fromDate && toDate && fromDate > toDate) {
    return '"From" date must be on or before "To" date.';
  }
  return null;
}

/**
 * Validates optional per-subject weekly target hours (> 0 and <= 100).
 */
export function validateSubjectTarget(raw: string | number): {
  valid: boolean;
  error?: string;
  value?: number;
} {
  const str = String(raw).trim();
  if (!str) return { valid: false, error: 'Enter target hours.' };
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0 || num > 100) {
    return { valid: false, error: 'Target must be between 0.5 and 100 hours.' };
  }
  return { valid: true, value: Math.round(num * 10) / 10 };
}

export const MAX_USER_NAME_LENGTH = 40;

/**
 * Normalizes and validates a personalized display name.
 * Rejects empty/whitespace-only values and names exceeding MAX_USER_NAME_LENGTH.
 */
export function validateUserName(raw: string): {
  valid: boolean;
  error?: string;
  value?: string;
} {
  const collapsed = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!collapsed) {
    return { valid: false, error: 'Please enter a name (cannot be blank).' };
  }
  if (collapsed.length > MAX_USER_NAME_LENGTH) {
    return {
      valid: false,
      error: `Name must be ${MAX_USER_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, value: collapsed };
}

