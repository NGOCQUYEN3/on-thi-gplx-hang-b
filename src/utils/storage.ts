import type { AppStateData, ExamRecord, QuestionProgress } from '../types/gplx';

const BASE_STORAGE_KEY = 'gplx_hang_b_bca_state_v2';

function getStorageKey(usernameKey?: string | null): string {
  if (!usernameKey) return BASE_STORAGE_KEY;
  return `${BASE_STORAGE_KEY}::user::${usernameKey}`;
}

export function createEmptyState(): AppStateData {
  return {
    examHistory: [],
    recentGeneratedExams: [],
    topicProgress: {},
    nextExamNumber: 1,
  };
}

export function hasAnyProgress(state: AppStateData): boolean {
  return (
    state.examHistory.length > 0 ||
    Object.keys(state.topicProgress).length > 0 ||
    state.recentGeneratedExams.length > 0
  );
}

export function loadAppState(usernameKey?: string | null): AppStateData {
  try {
    const raw = window.localStorage.getItem(getStorageKey(usernameKey));
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<AppStateData>;
    return {
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      recentGeneratedExams: Array.isArray(parsed.recentGeneratedExams)
        ? parsed.recentGeneratedExams
        : [],
      topicProgress:
        parsed.topicProgress && typeof parsed.topicProgress === 'object'
          ? parsed.topicProgress
          : {},
      nextExamNumber:
        typeof parsed.nextExamNumber === 'number' && parsed.nextExamNumber >= 1
          ? parsed.nextExamNumber
          : 1,
    };
  } catch {
    return createEmptyState();
  }
}

export function saveAppState(state: AppStateData, usernameKey?: string | null): void {
  try {
    window.localStorage.setItem(getStorageKey(usernameKey), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function recordQuestionAttempt(
  prev: Record<number, QuestionProgress>,
  questionId: number,
  selectedOptionId: number,
  isCorrect: boolean,
): Record<number, QuestionProgress> {
  const existing = prev[questionId];
  return {
    ...prev,
    [questionId]: {
      answeredCount: (existing?.answeredCount ?? 0) + 1,
      correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
      wrongCount: (existing?.wrongCount ?? 0) + (isCorrect ? 0 : 1),
      lastOptionId: selectedOptionId,
      lastCorrect: isCorrect,
      lastSeenAt: new Date().toISOString(),
      bookmarked: existing?.bookmarked ?? false,
    },
  };
}

export function toggleQuestionBookmark(
  prev: Record<number, QuestionProgress>,
  questionId: number,
): Record<number, QuestionProgress> {
  const existing = prev[questionId];
  return {
    ...prev,
    [questionId]: {
      answeredCount: existing?.answeredCount ?? 0,
      correctCount: existing?.correctCount ?? 0,
      wrongCount: existing?.wrongCount ?? 0,
      lastOptionId: existing?.lastOptionId ?? null,
      lastCorrect: existing?.lastCorrect ?? null,
      lastSeenAt: existing?.lastSeenAt ?? new Date().toISOString(),
      bookmarked: !(existing?.bookmarked ?? false),
    },
  };
}

export function getRecentCooldownLists(state: AppStateData): number[][] {
  // Prefer completed exam history + any newly generated (in-progress/abandoned) exams
  // so cooldown strictly tracks the last 20 distinct generated exams.
  const seen = new Set<string>();
  const combined: Array<{ examNumber: number; questionIds: number[] }> = [];

  for (const r of state.recentGeneratedExams) {
    const key = `${r.examNumber}:${r.questionIds.join(',')}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push({ examNumber: r.examNumber, questionIds: r.questionIds });
    }
  }
  for (const h of state.examHistory) {
    if (h.isRetry) continue;
    const key = `${h.examNumber}:${h.questionIds.join(',')}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push({ examNumber: h.examNumber, questionIds: h.questionIds });
    }
  }

  combined.sort((a, b) => b.examNumber - a.examNumber);
  return combined.map((item) => item.questionIds);
}

export function recordExamIntoProgress(
  prevProgress: Record<number, QuestionProgress>,
  record: ExamRecord,
  correctIdLookup: Map<number, number>,
): Record<number, QuestionProgress> {
  const next = { ...prevProgress };
  for (const qid of record.questionIds) {
    const ans = record.answers[qid];
    if (ans === undefined || ans === null) continue;
    const correctId = correctIdLookup.get(qid);
    if (correctId === undefined) continue;
    const isCorrect = ans === correctId;
    const existing = next[qid];
    next[qid] = {
      answeredCount: (existing?.answeredCount ?? 0) + 1,
      correctCount: (existing?.correctCount ?? 0) + (isCorrect ? 1 : 0),
      wrongCount: (existing?.wrongCount ?? 0) + (isCorrect ? 0 : 1),
      lastOptionId: ans,
      lastCorrect: isCorrect,
      lastSeenAt: record.timestamp,
      bookmarked: existing?.bookmarked ?? false,
    };
  }
  return next;
}

export function exportStateAsJson(state: AppStateData): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `gplx-hang-b-tien-do-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedState(rawText: string): AppStateData | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<AppStateData>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.examHistory) ||
      typeof parsed.topicProgress !== 'object'
    ) {
      return null;
    }
    return {
      examHistory: parsed.examHistory,
      recentGeneratedExams: Array.isArray(parsed.recentGeneratedExams)
        ? parsed.recentGeneratedExams
        : [],
      topicProgress: parsed.topicProgress ?? {},
      nextExamNumber:
        typeof parsed.nextExamNumber === 'number' && parsed.nextExamNumber >= 1
          ? parsed.nextExamNumber
          : parsed.examHistory.length + 1,
    };
  } catch {
    return null;
  }
}
