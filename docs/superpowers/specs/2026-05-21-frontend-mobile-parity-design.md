# Frontend Mobile Parity Design

**Date:** 2026-05-21  
**Status:** Approved

## Goal

Rewrite the frontend (React + Vite + TailwindCSS) to have full feature parity with the mobile app (Expo React Native). Same screens, same data, same UX — web idioms instead of native ones.

## Tech Stack

No changes to the stack: React 19, Vite, TailwindCSS, React Query, React Router DOM. One new dependency: `react-markdown` for the AI explain chat.

## Architecture

```
src/
  auth/
    AuthContext.tsx          # JWT in localStorage, login/register/logout
  data/
    api.ts                   # axios instance (existing, minor updates)
    hooks/
      useHome.ts             # useOverview, useDailyStatus
      useQuestions.ts        # useQuestion, useTopics, useWrongReview, useQuestionHistory
      useSession.ts          # useSession, useCreateSession, useFinishSession
      useAnswers.ts          # useSubmitAnswer, useUpdateConfidence
      useStats.ts            # useByTopic
      useSettings.ts         # useSettings, useUpdateSettings
      useFlags.ts            # useFlagQuestion, useUnflagQuestion
      useAI.ts               # useConversation, useSendMessage
  pages/
    Auth.tsx                 # new
    Home.tsx                 # rewrite
    Study.tsx                # rewrite
    Session.tsx              # rewrite
    Result.tsx               # rewrite
    Stats.tsx                # rewrite
    Review.tsx               # rewrite
    Settings.tsx             # new
    Explain.tsx              # new
    AdminFlags.tsx           # keep as-is
  components/                # existing kept or replaced as needed
  App.tsx                    # auth guard + new routes
```

## Auth Guard

All routes except `/auth` require a valid JWT. Missing or expired token redirects to `/auth`. `AuthContext` stores the token in `localStorage` and exposes `user`, `login`, `register`, `logout`, `refreshUser`.

## Pages

### Auth (`/auth`)
Login/register toggle form. On success, stores JWT and redirects to `/`. Shows field validation errors from the API inline.

### Home (`/`)
- Stats tile grid: Total Questions, Answered, % Correct, Due Today, Leeches, Streak
- Daily goal progress bar with streak fire emoji
- Buttons: Start Studying, Drill Leeches (only if leeches > 0, red), View Stats, Review Wrong, Settings
- Invalidates overview query on focus (use `window` focus event)

### Study (`/study`)
Six cards, each launching a session via `POST /sessions`:
1. **Topic Drill** — topic multi-select + question counter (5–50, step 5)
2. **Mixed Random** — question counter (5–50, step 5)
3. **Spaced Repetition** — shows due count, disabled if 0
4. **Exam Simulator** — fixed 24 questions
5. **Wrong Pool** — re-attempt previously wrong questions
6. **Leeches** — questions wrong 3+ times, disabled if 0

### Session (`/session/:id`)
- Progress bar (answered / total)
- Meta line: question index, correct count, topic
- Question text + flag button + TTS button (Web Speech API, `window.speechSynthesis`)
- Shuffled answer choices (shuffled once on load, stable per question)
- Multi-select hint if `type === 'multi'`
- Submit → highlight correct (green) / wrong picks (red)
- Explanation box with "Explain with AI" button (only if `user.ai_enabled`)
- Confidence rating (Guessed / Unsure / Certain) if `settings.ask_confidence`
- Next / Finish button

**TTS:** Uses `window.speechSynthesis` with `lang: 'en-GB'`. Toggle button enables/disables auto-read. Reads question+choices before submit, reads result+explanation after submit.

**Flag:** Calls `POST /questions/:id/flag` or `DELETE /questions/:id/flag`. Visual toggle (amber when flagged).

### Result (`/session/:id/result`)
- Summary card: mode label, score (X/Y), percentage, PASS/FAIL for exam mode, duration
- Answer review list: each question with correct/wrong indicator, user's answer, correct answer
- "Drill weak topics" button (exam mode only) — creates a `weakest` session
- Back to Home button
- Calls `PATCH /sessions/:id` to mark completed on mount

### Stats (`/stats`)
- Overview tile grid: Total Questions, Answered, % Correct (all time), % Correct (7 days), Streak, Due Today
- Per-topic table: topic name, accuracy %, answered/total, attempts, correct, wrong, coverage
- Accuracy and coverage progress bars per topic, color-coded (green ≥75%, amber ≥50%, red <50%)

### Review (`/review`)
- List of wrong questions
- Each card: topic label, question text, all choices with correct ones highlighted green + checkmark
- Explanation shown if present
- Tap navigates to `/explain/:id`

### Settings (`/settings`)
- Account section: name + email display
- Theme: light / dark / system (stored in `localStorage`, applied via Tailwind `dark:` class on `<html>`)
- Learning: ask confidence toggle, auto-read TTS toggle, daily goal stepper (5–100, step 5)
- AI Explain: shows enabled/disabled status
- Question Library: list of libraries, active one marked, tap to switch
- Danger Zone: Reset progress (calls `DELETE /api/progress`), Sign out

### Explain (`/explain/:id`)
- Context card at top: topic + question text
- Chat bubbles: user messages right-aligned, AI messages left-aligned
- AI messages rendered with `react-markdown`
- First turn is auto-sent (context dump hidden from visible chat, same as mobile)
- Follow-up text input + Send button
- Auto-scrolls to bottom on new messages
- Persists conversation via `GET /questions/:id/conversation`

### AdminFlags (`/admin/flags`)
Unchanged from current implementation.

## Data Hooks

All hooks follow the mobile pattern: React Query for reads, mutations for writes. The `api.ts` axios instance attaches the JWT from `AuthContext` via a request interceptor. On 401, clears the token and redirects to `/auth`.

## Components to Keep/Replace

- `Spinner` — keep
- `ThemeToggle` — update to support system/light/dark three-way
- `Tile` — keep
- `ProgressBar` — keep (used in Session and Stats)
- `QuestionCard`, `Timer` — can be removed (Session is a full-page rewrite)

## Out of Scope

- Mobile-only features: expo-speech native voice selection, native push notifications
- AdminFlags page changes
