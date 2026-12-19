# StudySprint — Smart Study Planner

**StudySprint — Smart Study Planner** is a local-first, responsive academic study tracker and revision planner. Every metric, streak, badge, chart, alert, and recommendation is computed directly from your logged sessions and preferences stored in `localStorage`.

---

## Core Features (F1–F6)

- **Rolling 7-Day Study Overview ("This Week")**:
  - **"This week"** is calculated as the rolling 7 local calendar days ending today (`[today - 6 days .. today]` inclusive).
  - Displays total hours studied in the last 7 days, an interactive SVG chart (Bar & Donut modes with tooltips) of study time per subject, **Weakest Subject** (lowest average recorded confidence across sessions, tie-broken by least total study time), and an accessible `role="progressbar"` weekly goal tracker.
- **Session Logging, Editing & Deleting**:
  - Log sessions with local date, subject (trimmed and matched case-insensitively), whole minutes (`1–1440`), confidence rating (`1–5`), optional topic tag, and optional note.
  - Strict validation on both **Add** and **Edit** rejects blank subjects, non-integer or out-of-range minutes, invalid confidence, invalid dates, and future dates.
  - Weekly study goal validates positive numbers up to `100` hours.
- **Combinable History Filters**:
  - Filter by subject dropdown, `From` date, `To` date (validates `From <= To`), and text search across subjects, topics, and notes, with **Clear filters** and live **Showing X of Y** count.
- **Smart Inactivity & Target Alerts**:
  - Inactivity alert: `"You haven't studied {Subject} for {N} days. Time to revise it!"` triggered whenever `N >= 3` calendar days since the subject's last session; disappears immediately when a recent session is added or edited.
  - Weekly goal gap alert: `"You're {X} short of this week's target."` or `"Target achieved"`.

---

## Bonus Features & Calculation Rules

### Personalized Subject Management

- First-time onboarding with an optional student name.
- Select at least three unique subjects during initial setup.
- Add custom subjects instead of relying on fixed default subjects.
- Manage, rename and archive subjects while preserving study history.
- Selected subjects integrate with session logging, analytics, filters and revision recommendations.
- Fictional sample data uses Alex as the default demo name when no personal name is configured.
- Clear All Data resets personal information, study records and onboarding preferences.

### 1. Study Streak Counter
- **Current Streak**: Counts consecutive local calendar days backward from `today` with at least 1 logged session. If `today` has no session yet, checks `yesterday`—if `yesterday` has a session, the streak remains alive and prompts *"Study today to keep your streak!"*.
- **Longest Streak**: Scans all unique valid session dates in ascending order and records the longest run of consecutive 1-day steps.
- **14-Day Mini Calendar Strip**: Shows the rolling 14-day window (`[today - 13 .. today]`) with filled/empty dots and today highlighted.
- Uses pure local `YYYY-MM-DD` calendar math (`Date.UTC` day diffs on parsed Y/M/D) to prevent timezone and DST bugs.

### 2. Achievement Badges (9 Computed Badges)
Badges are computed purely from `sessions` and `weeklyGoalHours` (never stored separately), so editing or deleting sessions immediately updates earned status. Previously earned sample-data badges are pre-marked in `seenBadges` when loading sample data so celebratory confetti toasts only appear when the user unlocks a new badge:
- **First Step**: `sessions.length >= 1`
- **3-Day Streak**: `longestStreak >= 3`
- **7-Day Streak**: `longestStreak >= 7`
- **14-Day Streak**: `longestStreak >= 14`
- **Goal Getter**: Rolling 7-day study minutes `>= weeklyGoalHours * 60`
- **Marathon**: Any single local calendar day has `>= 240` minutes (`4+ hours`)
- **All-Rounder**: `>= 4` distinct subjects studied within the rolling 7-day window
- **Confidence Climber**: Any subject with `>= 2` sessions where the average confidence of its recent half of chronologically sorted sessions is at least `+1.0` higher than its earlier half
- **Century Club**: All-time total logged minutes `>= 6000` (`100 hours`)

### 3. Weekly Recap
- Compares `[today - 6d .. today]` against the prior 7 days `[today - 13d .. today - 7d]`: total time & delta, session count, goal %, most-studied subject, neglected subject, best study day, average confidence & delta, and a rule-based one-line verdict.
- Includes **Copy recap** (clipboard summary) and **Print / Save as PDF** (`window.print()` with clean `@media print` styling, plus client-side PDF download fallback in embedded previews).

### 4. Today's Study Plan (Smart Revision Suggestions)
- Scores every known subject using:
  `score = (6 - avgConfidence) * 2.5 + min(daysSinceLast, 14) * 1.5 + examUrgencyBoost`
  where `examUrgencyBoost = (15 - daysUntilExam) * 1.8` if an upcoming exam is within 14 days.
- Displays the top 3 subjects with suggested duration (`25m`, `40m`, or `50m`), clear explanation, and a **Start** button that opens and starts the Focus Timer for that subject.

### 5. Focus Timer (Pomodoro)
- Configurable `25/5`, `50/10`, and custom focus/break durations.
- Uses wall-clock target timestamps (`endTimestamp = Date.now() + remainingMs`) so countdowns stay exact across browser tab switches.
- Optional gentle Web Audio chime + vibration (off by default). On completion, prompts **"Save {n} minutes to my log"** with a confidence rating, optional topic, and note.

### 6. Exam Countdown
- Add, edit, and delete exams with past-date validation (`date >= today`).
- Displays days remaining with urgency labels and triggers a Dashboard alert when an exam is `<= 7 days` away and that subject has `< 120m` in the last 7 days or `< 3.0` average confidence.

### 7. Weekly Subject Targets
- Optional weekly hour targets per subject with compact progress bars and behind-pace alerts.

### 8. Daily Minimum Reminder ("What I need today")
- Calculates `ceil(remainingWeeklyMinutes / daysLeftInCalendarWeek)` (Monday–Sunday week, `1–7` days remaining) and handles the already-met state gracefully.

### 9. Session Notes & Topic Tags
- Optional `topic` tag and `note` per session, searchable in History.

### 10. Data Safety, Themes & Convenience
- All `localStorage` reads/writes are wrapped in `try/catch` with schema validation and automatic recovery from corrupted data.
- Starts completely empty on first visit with empty states across all cards; optional fictional sample data (dates relative to today) can be loaded anytime via **Load sample data** in Insights & Rewards.
- Includes 10 WCAG AA color themes (Paper default, Ocean, Forest, Sunset, Lavender, Rose, Mint, Slate, dark-only Midnight, and High Contrast) with light/dark mode support persisted in `localStorage` and applied before first paint.
- Includes JSON Backup Export/Import (validated), CSV Export, **Clear all data** (in-app confirmation modal), **Undo delete** toast, installable PWA offline app-shell caching, and automatic midnight rollover for `"today"`.

### 11. Cinematic Arrival Animation
- Premium 1.82-second branded splash screen.
- Theme-aware ambient glow and smooth logo reveal.
- Cinematic crossfade with staggered dashboard entrance.
- Instant dismissal and reduced-motion accessibility.
- Responsive and offline-compatible.
- Preserves existing user data and timers.
- 
---

## Tools, App Builders & Libraries Used

- **Architecture**: 100% client-side, local-first SPA using browser `localStorage` (no backend server, user accounts, or API keys)
- **Frontend Framework**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`) with CSS custom properties
- **Icons**: `lucide-react`
- **PWA**: `vite-plugin-pwa` (Web App Manifest + Workbox app-shell caching)
- **Charts & Exports**: Custom accessible SVG Bar & Donut charts and pure client-side PDF/CSV/JSON exports

---

## Security & Secrets Confirmation

This repository contains **no secrets, API keys, tokens, servers, or external backend calls**. All application state and sample data remain strictly client-side in browser `localStorage`.

---

## Installation & Local Setup

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- A modern web browser

### Setup Instructions

1. Clone the repository:

   git clone https://github.com/rajdeep1408/StudySprint-Smart-Study-Planner.git

2. Open the project directory:

   cd StudySprint-Smart-Study-Planner

3. Install dependencies:

   npm install

4. Start the development server:

   npm run dev

5. Open the local URL displayed in the terminal.

### Production Build

Run `npm run build` to generate the production build.

---

## AI Tools & Development Credits

- **Google AI Studio (Gemini):** AI-assisted application development, feature implementation, UI/UX design, and debugging.
- **ChatGPT:** Project planning, prompt refinement, feature evaluation, debugging assistance, and documentation.

AI tools were used to assist development, while project decisions, feature selection, and refinements were directed by the project creator.

---

## Application Screenshots

### Dashboard

### Personalized Onboarding
![Personalized Onboarding](welcome.webp.png)
![Dashboard](dashboard.png.png)

### Session Logging & Pomodoro Timer
![Session and Timer](session-timer.png.png)

### Study History
![Study History](history.png.png)

### Insights & Rewards
![Insights and Rewards](insights.png.png)

### Dark Mode
![Dark Mode](dark-mode.png.png)

### Mobile Experience
<img src="mobile.png.jpeg" alt="Mobile Dashboard" width="300">
---

## Live Demo

[Launch StudySprint](https://studysprint-smart-study-planner.ai.studio)

StudySprint is designed for desktop, tablet, and mobile browsers without requiring registration or login.

---

## Problem Statement

Students often struggle with inconsistent study habits, ineffective time management, neglected subjects, and examination preparation.

Traditional study planners require manual tracking and provide limited actionable insights.

---

## Our Solution

StudySprint transforms logged study sessions into meaningful academic insights through automated analytics, personalized revision suggestions, smart reminders, goal tracking, and productivity tools.

The application helps students make informed study decisions while keeping their data private through local-first storage.

---

## Target Users

- School and college students
- Students preparing for competitive examinations
- Students looking to improve study consistency and time management
