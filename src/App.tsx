import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { ImageZoomModal } from './components/ImageZoomModal';
import { Navbar } from './components/Navbar';
import { OFFICIAL_HANG_B_SPEC } from './data/topics';
import rawQuestions from './data/questions.json';
import type {
  AppStateData,
  AppTab,
  AuthModalMode,
  ExamRecord,
  GeneratedExam,
  Question,
  StudyGroupId,
  UserAccount,
} from './types/gplx';
import { getCurrentUser, logoutAccount } from './utils/auth';
import { generateOfficialExam, gradeExam } from './utils/examEngine';
import {
  createEmptyState,
  exportStateAsJson,
  getRecentCooldownLists,
  hasAnyProgress,
  loadAppState,
  parseImportedState,
  recordExamIntoProgress,
  recordQuestionAttempt,
  saveAppState,
  toggleQuestionBookmark,
} from './utils/storage';
import { DashboardView } from './views/DashboardView';
import { ExamResultView } from './views/ExamResultView';
import { ExamView } from './views/ExamView';
import { HistoryView } from './views/HistoryView';
import { TopicStudyView } from './views/TopicStudyView';

const ALL_QUESTIONS = rawQuestions as Question[];

export function App() {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => getCurrentUser());
  const [state, setState] = useState<AppStateData>(() =>
    loadAppState(getCurrentUser()?.usernameKey ?? null),
  );
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedTopic, setSelectedTopic] = useState<StudyGroupId | 'wrong-pool' | null>(null);
  const [historySubTab, setHistorySubTab] = useState<'history' | 'wrong'>('history');

  const [activeExam, setActiveExam] = useState<GeneratedExam | null>(null);
  const [retrySource, setRetrySource] = useState<number | null>(null);
  const [reviewRecord, setReviewRecord] = useState<ExamRecord | null>(null);
  const [zoomImg, setZoomImg] = useState<{ src: string; alt?: string } | null>(null);

  const [authModal, setAuthModal] = useState<{ open: boolean; mode: AuthModalMode }>({
    open: false,
    mode: 'login',
  });

  useEffect(() => {
    saveAppState(state, currentUser?.usernameKey ?? null);
  }, [state, currentUser]);

  const guestHasProgress = useMemo(() => {
    if (currentUser) return false;
    return hasAnyProgress(state);
  }, [currentUser, state]);

  const questionMap = useMemo(() => {
    const m = new Map<number, Question>();
    for (const q of ALL_QUESTIONS) m.set(q.id, q);
    return m;
  }, []);

  const correctIdLookup = useMemo(() => {
    const m = new Map<number, number>();
    for (const q of ALL_QUESTIONS) m.set(q.id, q.correctOptionId);
    return m;
  }, []);

  const wrongQuestionIds = useMemo(() => {
    return ALL_QUESTIONS.filter((q) => {
      const p = state.topicProgress[q.id];
      return p && (p.wrongCount > 0 || p.lastCorrect === false);
    }).map((q) => q.id);
  }, [state.topicProgress]);

  const recentLists = useMemo(() => getRecentCooldownLists(state), [state]);
  const cooldownInfo = useMemo(() => {
    const win = recentLists.slice(0, OFFICIAL_HANG_B_SPEC.cooldownExams);
    const blocked = new Set<number>();
    for (const l of win) for (const id of l) blocked.add(id);
    return {
      blockedPoolCount: blocked.size,
      cooldownExamsChecked: win.length,
    };
  }, [recentLists]);

  const handleOpenAuth = useCallback((mode: AuthModalMode) => {
    setAuthModal({ open: true, mode });
  }, []);

  const handleAuthSuccess = useCallback(
    (user: UserAccount, migrateGuest: boolean) => {
      setActiveExam(null);
      setRetrySource(null);
      setReviewRecord(null);

      let nextState = loadAppState(user.usernameKey);
      if (migrateGuest) {
        const guestState = loadAppState(null);
        if (hasAnyProgress(guestState) && !hasAnyProgress(nextState)) {
          nextState = guestState;
          saveAppState(nextState, user.usernameKey);
        }
      }
      setCurrentUser(user);
      setState(nextState);
    },
    [],
  );

  const handleLogout = useCallback(() => {
    logoutAccount();
    setActiveExam(null);
    setRetrySource(null);
    setReviewRecord(null);
    setCurrentUser(null);
    setState(loadAppState(null));
    setActiveTab('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    setReviewRecord(null);
    if (tab === 'topics') setSelectedTopic(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenTopic = useCallback((topicId: StudyGroupId) => {
    setSelectedTopic(topicId);
    setActiveTab('topics');
    setReviewRecord(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenWrongPool = useCallback(() => {
    setSelectedTopic('wrong-pool');
    setActiveTab('topics');
    setReviewRecord(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAttemptQuestion = useCallback(
    (questionId: number, selectedOptionId: number, isCorrect: boolean) => {
      setState((prev) => ({
        ...prev,
        topicProgress: recordQuestionAttempt(
          prev.topicProgress,
          questionId,
          selectedOptionId,
          isCorrect,
        ),
      }));
    },
    [],
  );

  const handleToggleBookmark = useCallback((questionId: number) => {
    setState((prev) => ({
      ...prev,
      topicProgress: toggleQuestionBookmark(prev.topicProgress, questionId),
    }));
  }, []);

  const handleStartNewExam = useCallback(() => {
    const lists = getRecentCooldownLists(state);
    const examNum = state.nextExamNumber;
    const generated = generateOfficialExam(
      ALL_QUESTIONS,
      lists,
      examNum,
      OFFICIAL_HANG_B_SPEC.cooldownExams,
    );
    setRetrySource(null);
    setReviewRecord(null);
    setActiveExam(generated);
    setActiveTab('exam');
    setState((prev) => ({
      ...prev,
      nextExamNumber: examNum + 1,
      recentGeneratedExams: [
        {
          examNumber: examNum,
          questionIds: generated.questionIds,
          createdAt: new Date().toISOString(),
        },
        ...prev.recentGeneratedExams,
      ].slice(0, 30),
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [state]);

  const handleRetryExam = useCallback((record: ExamRecord) => {
    setRetrySource(record.examNumber);
    setReviewRecord(null);
    setActiveExam({
      examNumber: record.examNumber,
      questionIds: [...record.questionIds],
      overlapWithCooldown: record.questionIds.length,
      blockedPoolSize: 0,
      cooldownExamsChecked: 0,
      fallbackUsedCount: 0,
    });
    setActiveTab('exam');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSubmitExam = useCallback(
    (answers: Record<number, number>, durationSeconds: number, flaggedQuestionIds: number[]) => {
      if (!activeExam) return;
      const record = gradeExam(questionMap, activeExam.questionIds, answers, {
        id: `${Date.now()}-${activeExam.examNumber}`,
        examNumber: activeExam.examNumber,
        durationSeconds,
        isRetry: retrySource !== null,
        sourceExamNumber: retrySource ?? undefined,
        flaggedQuestionIds,
      });

      setState((prev) => ({
        ...prev,
        examHistory: [record, ...prev.examHistory],
        topicProgress: recordExamIntoProgress(prev.topicProgress, record, correctIdLookup),
      }));

      setActiveExam(null);
      setRetrySource(null);
      setReviewRecord(record);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeExam, questionMap, correctIdLookup, retrySource],
  );

  const handleToggleFlagInExamRecord = useCallback((recordId: string, questionId: number) => {
    const toggle = (rec: ExamRecord): ExamRecord => {
      if (rec.id !== recordId) return rec;
      const current = rec.flaggedQuestionIds ?? [];
      const exists = current.includes(questionId);
      const nextFlags = exists
        ? current.filter((id) => id !== questionId)
        : [...current, questionId];
      return { ...rec, flaggedQuestionIds: nextFlags };
    };
    setState((prev) => ({
      ...prev,
      examHistory: prev.examHistory.map(toggle),
    }));
    setReviewRecord((prev) => (prev ? toggle(prev) : prev));
  }, []);

  const handleReviewExam = useCallback((exam: ExamRecord) => {
    setActiveExam(null);
    setReviewRecord(exam);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleImportJson = useCallback((raw: string) => {
    const parsed = parseImportedState(raw);
    if (!parsed) return false;
    setState(parsed);
    return true;
  }, []);

  const handleResetAll = useCallback(() => {
    setActiveExam(null);
    setReviewRecord(null);
    setState(createEmptyState());
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-[#f4f6fa]">
      <Navbar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        totalQuestions={ALL_QUESTIONS.length}
        wrongCount={wrongQuestionIds.length}
        examInProgress={Boolean(activeExam)}
        currentUser={currentUser}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-7 md:pb-8">
        {reviewRecord ? (
          <ExamResultView
            record={reviewRecord}
            questionMap={questionMap}
            onStartNewExam={handleStartNewExam}
            onRetrySameExam={handleRetryExam}
            onBackToHistory={() => {
              setReviewRecord(null);
              setHistorySubTab('history');
              setActiveTab('history');
            }}
            onZoomImage={(src, alt) => setZoomImg({ src, alt })}
            onToggleFlag={handleToggleFlagInExamRecord}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            questions={ALL_QUESTIONS}
            examHistory={state.examHistory}
            topicProgress={state.topicProgress}
            nextExamNumber={state.nextExamNumber}
            blockedPoolCount={cooldownInfo.blockedPoolCount}
            cooldownExamsChecked={cooldownInfo.cooldownExamsChecked}
            wrongQuestionIds={wrongQuestionIds}
            currentUser={currentUser}
            onOpenAuth={handleOpenAuth}
            onStartExam={() => {
              setActiveTab('exam');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenTopic={handleOpenTopic}
            onOpenWrongPool={handleOpenWrongPool}
            onOpenHistory={() => {
              setHistorySubTab('history');
              setActiveTab('history');
            }}
            onReviewExam={handleReviewExam}
          />
        ) : activeTab === 'topics' ? (
          <TopicStudyView
            questions={ALL_QUESTIONS}
            topicProgress={state.topicProgress}
            selectedTopic={selectedTopic}
            onSelectTopic={setSelectedTopic}
            onAttemptQuestion={handleAttemptQuestion}
            onToggleBookmark={handleToggleBookmark}
            onZoomImage={(src, alt) => setZoomImg({ src, alt })}
            wrongQuestionIds={wrongQuestionIds}
          />
        ) : activeTab === 'exam' ? (
          <ExamView
            questionMap={questionMap}
            activeExam={activeExam}
            isRetryExam={retrySource !== null}
            retrySourceExamNumber={retrySource ?? undefined}
            nextExamNumber={state.nextExamNumber}
            blockedPoolCount={cooldownInfo.blockedPoolCount}
            cooldownExamsChecked={cooldownInfo.cooldownExamsChecked}
            onGenerateAndStart={handleStartNewExam}
            onSubmitExam={handleSubmitExam}
            onCancelExam={() => {
              setActiveExam(null);
              setRetrySource(null);
            }}
            onZoomImage={(src, alt) => setZoomImg({ src, alt })}
          />
        ) : (
          <HistoryView
            questions={ALL_QUESTIONS}
            state={state}
            topicProgress={state.topicProgress}
            initialSubTab={historySubTab}
            onReviewExam={handleReviewExam}
            onRetryExam={handleRetryExam}
            onPracticeWrongPool={handleOpenWrongPool}
            onExportJson={() => exportStateAsJson(state)}
            onImportJson={handleImportJson}
            onResetAll={handleResetAll}
            onZoomImage={(src, alt) => setZoomImg({ src, alt })}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white pt-5 pb-24 text-center text-xs text-slate-500 md:pb-5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-semibold text-slate-700">
            Ôn Thi Lý Thuyết GPLX Hạng B – Nguồn câu hỏi &amp; đáp án chính thức từ{' '}
            <a
              href={OFFICIAL_HANG_B_SPEC.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
            >
              Cục Cảnh sát giao thông (Bộ Công An)
            </a>
          </p>
          <p className="mt-1">
            Toàn bộ tài khoản, lịch sử thi, đánh dấu và kho câu làm sai được lưu trữ riêng biệt
            ngay trên trình duyệt của bạn (hỗ trợ xuất/nhập file JSON).
          </p>
        </div>
      </footer>

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        currentUser={currentUser}
        hasGuestProgress={guestHasProgress}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onAuthSuccess={handleAuthSuccess}
      />

      <ImageZoomModal
        src={zoomImg?.src ?? null}
        alt={zoomImg?.alt}
        onClose={() => setZoomImg(null)}
      />
    </div>
  );
}

export default App;
