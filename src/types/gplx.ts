export type TopicId =
  | 'khai-niem'
  | 'quy-tac'
  | 'van-hoa'
  | 'ky-thuat'
  | 'cau-tao'
  | 'bien-bao'
  | 'sa-hinh';

export type StudyGroupId = TopicId | 'diem-liet';

export interface QuestionOption {
  id: number;
  text: string;
}

export interface QuestionExplanation {
  summary: string;
  detail: string;
  tip: string;
}

export interface Question {
  id: number;
  officialNumber: number | null;
  topicId: TopicId;
  subTopic: string;
  isCritical: boolean;
  text: string;
  image: string | null;
  options: QuestionOption[];
  correctOptionId: number;
  explanation: QuestionExplanation;
  dominantSlot: number;
}

export interface TopicMeta {
  id: StudyGroupId;
  title: string;
  shortTitle: string;
  description: string;
  quotaInExam: number;
  accentColor: 'blue' | 'indigo' | 'crimson' | 'emerald' | 'amber' | 'violet' | 'cyan' | 'rose';
  badge: string;
  chapterLabel: string;
}

export interface ExamTopicBreakdown {
  topicId: TopicId | 'diem-liet';
  title: string;
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
}

export interface ExamRecord {
  id: string;
  examNumber: number;
  timestamp: string;
  durationSeconds: number;
  questionIds: number[];
  answers: Record<number, number>;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  criticalQuestionIds: number[];
  criticalFailedIds: number[];
  flaggedQuestionIds?: number[];
  passed: boolean;
  failReason: string | null;
  isRetry?: boolean;
  sourceExamNumber?: number;
}

export interface QuestionProgress {
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  lastOptionId: number | null;
  lastCorrect: boolean | null;
  lastSeenAt: string;
  bookmarked: boolean;
}

export interface AppStateData {
  examHistory: ExamRecord[];
  recentGeneratedExams: Array<{
    examNumber: number;
    questionIds: number[];
    createdAt: string;
  }>;
  topicProgress: Record<number, QuestionProgress>;
  nextExamNumber: number;
}

export interface GeneratedExam {
  examNumber: number;
  questionIds: number[];
  overlapWithCooldown: number;
  blockedPoolSize: number;
  cooldownExamsChecked: number;
  fallbackUsedCount: number;
}

export type AppTab = 'dashboard' | 'topics' | 'exam' | 'history';

export type AuthModalMode = 'login' | 'register' | 'forgot' | 'change-password';

export interface UserAccount {
  usernameKey: string;
  username: string;
  salt: string;
  passwordHash: string;
  recoveryHintHash: string | null;
  hasRecoveryHint: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSession {
  usernameKey: string;
  loggedInAt: string;
}

export interface AuthResult {
  ok: boolean;
  user?: UserAccount;
  error?: string;
}
