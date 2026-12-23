import { OFFICIAL_HANG_B_SPEC, TOPIC_MAP } from '../data/topics';
import type {
  ExamRecord,
  ExamTopicBreakdown,
  GeneratedExam,
  Question,
  TopicId,
} from '../types/gplx';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Computes the set of blocked question IDs from the most recent `cooldown` exams,
 * as well as a recency map (0 = most recent exam, higher = older) for safe fallback.
 */
function buildCooldownMaps(
  recentQuestionLists: number[][],
  cooldown: number,
): { blockedIds: Set<number>; lastSeenExamGap: Map<number, number> } {
  const windowLists = recentQuestionLists.slice(0, cooldown);
  const blockedIds = new Set<number>();
  for (const list of windowLists) {
    for (const qid of list) {
      blockedIds.add(qid);
    }
  }

  const lastSeenExamGap = new Map<number, number>();
  recentQuestionLists.forEach((list, idx) => {
    for (const qid of list) {
      if (!lastSeenExamGap.has(qid)) {
        lastSeenExamGap.set(qid, idx);
      }
    }
  });

  return { blockedIds, lastSeenExamGap };
}

function pickFromPool(
  pool: Question[],
  count: number,
  alreadySelected: Set<number>,
  blockedIds: Set<number>,
  lastSeenExamGap: Map<number, number>,
): { picked: Question[]; fallbackUsed: number } {
  const available = pool.filter((q) => !alreadySelected.has(q.id));
  const eligible = shuffle(available.filter((q) => !blockedIds.has(q.id)));

  const picked: Question[] = [];
  let fallbackUsed = 0;

  for (const q of eligible) {
    if (picked.length >= count) break;
    picked.push(q);
    alreadySelected.add(q.id);
  }

  if (picked.length < count) {
    // Fallback only when a category pool is temporarily exhausted by cooldown:
    // choose questions with the LARGEST gap since last appearance (oldest first).
    const remaining = shuffle(available.filter((q) => !alreadySelected.has(q.id))).sort((a, b) => {
      const gapA = lastSeenExamGap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const gapB = lastSeenExamGap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return gapB - gapA;
    });
    for (const q of remaining) {
      if (picked.length >= count) break;
      picked.push(q);
      alreadySelected.add(q.id);
      fallbackUsed += 1;
    }
  }

  return { picked, fallbackUsed };
}

/**
 * Generates an official Hạng B exam (30 questions) following Bộ Công An structure:
 * - 1 Khái niệm & Quy định chung
 * - 7 Quy tắc giao thông đường bộ
 * - 1 Câu hỏi điểm liệt (shuffled inside Q2–Q9 so candidates cannot guess which slot it is)
 * - 1 Văn hóa giao thông, Đạo đức & PCCC
 * - 1 Kỹ thuật lái xe
 * - 1 Cấu tạo & Sửa chữa
 * - 9 Biển báo hiệu đường bộ
 * - 9 Giải thế Sa hình & Xử lý tình huống
 *
 * Enforces strict non-repetition across the last `cooldown` (default 5) exams.
 */
export function generateOfficialExam(
  questions: Question[],
  recentQuestionLists: number[][],
  examNumber: number,
  cooldown: number = OFFICIAL_HANG_B_SPEC.cooldownExams,
): GeneratedExam {
  const { blockedIds, lastSeenExamGap } = buildCooldownMaps(recentQuestionLists, cooldown);
  const selected = new Set<number>();
  let fallbackUsedCount = 0;

  const criticalPool = questions.filter((q) => q.isCritical);
  const byTopic = (tid: TopicId, excludeCritical = false) =>
    questions.filter((q) => q.topicId === tid && (!excludeCritical || !q.isCritical));

  // 1. Pick 1 critical question FIRST so it's never accidentally picked from quy-tac/khai-niem
  const critPick = pickFromPool(
    criticalPool,
    OFFICIAL_HANG_B_SPEC.quotas['diem-liet'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += critPick.fallbackUsed;

  // 2. Pick non-critical questions for each chapter quota
  const khaiNiemPick = pickFromPool(
    byTopic('khai-niem', true),
    OFFICIAL_HANG_B_SPEC.quotas['khai-niem'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += khaiNiemPick.fallbackUsed;

  const quyTacPick = pickFromPool(
    byTopic('quy-tac', true),
    OFFICIAL_HANG_B_SPEC.quotas['quy-tac'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += quyTacPick.fallbackUsed;

  const vanHoaPick = pickFromPool(
    byTopic('van-hoa', true),
    OFFICIAL_HANG_B_SPEC.quotas['van-hoa'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += vanHoaPick.fallbackUsed;

  const kyThuatPick = pickFromPool(
    byTopic('ky-thuat', true),
    OFFICIAL_HANG_B_SPEC.quotas['ky-thuat'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += kyThuatPick.fallbackUsed;

  const cauTaoPick = pickFromPool(
    byTopic('cau-tao', true),
    OFFICIAL_HANG_B_SPEC.quotas['cau-tao'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += cauTaoPick.fallbackUsed;

  const bienBaoPick = pickFromPool(
    byTopic('bien-bao', false),
    OFFICIAL_HANG_B_SPEC.quotas['bien-bao'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += bienBaoPick.fallbackUsed;

  const saHinhPick = pickFromPool(
    byTopic('sa-hinh', false),
    OFFICIAL_HANG_B_SPEC.quotas['sa-hinh'],
    selected,
    blockedIds,
    lastSeenExamGap,
  );
  fallbackUsedCount += saHinhPick.fallbackUsed;

  // Order Q1–Q9 cleanly: Q1 = Khái niệm; Q2–Q9 = Quy tắc + 1 Điểm liệt randomly placed
  const q2to9 = shuffle([...quyTacPick.picked, ...critPick.picked]);

  const ordered: Question[] = [
    ...khaiNiemPick.picked, // Q1
    ...q2to9, // Q2–Q9
    ...vanHoaPick.picked, // Q10
    ...kyThuatPick.picked, // Q11
    ...cauTaoPick.picked, // Q12
    ...bienBaoPick.picked, // Q13–Q21
    ...saHinhPick.picked, // Q22–Q30
  ];

  // Safety guarantee if total < 30 (should never happen with full bank)
  if (ordered.length < OFFICIAL_HANG_B_SPEC.totalQuestions) {
    const extra = pickFromPool(
      questions,
      OFFICIAL_HANG_B_SPEC.totalQuestions - ordered.length,
      selected,
      blockedIds,
      lastSeenExamGap,
    );
    ordered.push(...extra.picked);
    fallbackUsedCount += extra.fallbackUsed;
  }

  const questionIds = ordered.map((q) => q.id);
  const overlapWithLast5 = questionIds.filter((id) => blockedIds.has(id)).length;

  return {
    examNumber,
    questionIds,
    overlapWithLast5,
    blockedPoolSize: blockedIds.size,
    cooldownExamsChecked: Math.min(recentQuestionLists.length, cooldown),
    fallbackUsedCount,
  };
}

export function gradeExam(
  questionMap: Map<number, Question>,
  questionIds: number[],
  answers: Record<number, number>,
  meta: {
    id: string;
    examNumber: number;
    durationSeconds: number;
    timestamp?: string;
    isRetry?: boolean;
    sourceExamNumber?: number;
    flaggedQuestionIds?: number[];
  },
): ExamRecord {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const criticalQuestionIds: number[] = [];
  const criticalFailedIds: number[] = [];

  for (const qid of questionIds) {
    const q = questionMap.get(qid);
    if (!q) continue;
    if (q.isCritical) criticalQuestionIds.push(q.id);

    const selectedOpt = answers[qid];
    if (selectedOpt === undefined || selectedOpt === null) {
      unansweredCount += 1;
      if (q.isCritical) criticalFailedIds.push(q.id);
    } else if (selectedOpt === q.correctOptionId) {
      correctCount += 1;
    } else {
      wrongCount += 1;
      if (q.isCritical) criticalFailedIds.push(q.id);
    }
  }

  const hasCriticalFail = criticalFailedIds.length > 0;
  const hasScorePass = correctCount >= OFFICIAL_HANG_B_SPEC.passingScore;
  const passed = hasScorePass && !hasCriticalFail;

  let failReason: string | null = null;
  if (!passed) {
    if (hasCriticalFail && !hasScorePass) {
      failReason = `Không đủ điểm (${correctCount}/${questionIds.length}, yêu cầu ≥${OFFICIAL_HANG_B_SPEC.passingScore}) VÀ sai/bỏ trống ${criticalFailedIds.length} câu điểm liệt.`;
    } else if (hasCriticalFail) {
      failReason = `TRƯỢT DO SAI / BỎ TRỐNG CÂU ĐIỂM LIỆT (dù đạt ${correctCount}/${questionIds.length} câu).`;
    } else {
      failReason = `Chưa đạt điểm tối thiểu (${correctCount}/${questionIds.length}, yêu cầu ≥${OFFICIAL_HANG_B_SPEC.passingScore} câu).`;
    }
  }

  return {
    id: meta.id,
    examNumber: meta.examNumber,
    timestamp: meta.timestamp ?? new Date().toISOString(),
    durationSeconds: meta.durationSeconds,
    questionIds,
    answers: { ...answers },
    correctCount,
    wrongCount,
    unansweredCount,
    criticalQuestionIds,
    criticalFailedIds,
    flaggedQuestionIds: (meta.flaggedQuestionIds ?? []).filter((id) => questionIds.includes(id)),
    passed,
    failReason,
    isRetry: meta.isRetry,
    sourceExamNumber: meta.sourceExamNumber,
  };
}

export function computeExamTopicBreakdown(
  questionMap: Map<number, Question>,
  record: ExamRecord,
): ExamTopicBreakdown[] {
  const order: Array<TopicId | 'diem-liet'> = [
    'diem-liet',
    'khai-niem',
    'quy-tac',
    'van-hoa',
    'ky-thuat',
    'cau-tao',
    'bien-bao',
    'sa-hinh',
  ];

  const stats = new Map<TopicId | 'diem-liet', ExamTopicBreakdown>();
  for (const id of order) {
    stats.set(id, {
      topicId: id,
      title: TOPIC_MAP[id]?.shortTitle ?? id,
      total: 0,
      correct: 0,
      wrong: 0,
      unanswered: 0,
    });
  }

  for (const qid of record.questionIds) {
    const q = questionMap.get(qid);
    if (!q) continue;
    const ans = record.answers[qid];
    const isUnanswered = ans === undefined || ans === null;
    const isCorrect = !isUnanswered && ans === q.correctOptionId;

    const bump = (key: TopicId | 'diem-liet') => {
      const s = stats.get(key);
      if (!s) return;
      s.total += 1;
      if (isUnanswered) s.unanswered += 1;
      else if (isCorrect) s.correct += 1;
      else s.wrong += 1;
    };

    if (q.isCritical) bump('diem-liet');
    bump(q.topicId);
  }

  return order.map((id) => stats.get(id)!).filter((s) => s.total > 0);
}
