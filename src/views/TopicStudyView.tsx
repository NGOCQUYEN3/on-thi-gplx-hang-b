import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Grid2x2,
  Search,
  Sparkles,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { ExplanationCard } from '../components/ExplanationCard';
import { STUDY_TOPICS, TOPIC_MAP } from '../data/topics';
import type { Question, QuestionProgress, StudyGroupId } from '../types/gplx';
import { optionLetter, resolveImagePath } from '../utils/format';

interface TopicStudyViewProps {
  questions: Question[];
  topicProgress: Record<number, QuestionProgress>;
  selectedTopic: StudyGroupId | 'wrong-pool' | null;
  onSelectTopic: (topic: StudyGroupId | 'wrong-pool' | null) => void;
  onAttemptQuestion: (questionId: number, selectedOptionId: number, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: number) => void;
  onZoomImage: (src: string, alt?: string) => void;
  wrongQuestionIds: number[];
}

type StatusFilter = 'all' | 'unseen' | 'wrong' | 'bookmarked';
type PracticeMode = 'practice' | 'instant';

export function TopicStudyView({
  questions,
  topicProgress,
  selectedTopic,
  onSelectTopic,
  onAttemptQuestion,
  onToggleBookmark,
  onZoomImage,
  wrongQuestionIds,
}: TopicStudyViewProps) {
  const [search, setSearch] = useState('');
  const [subTopicFilter, setSubTopicFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [mode, setMode] = useState<PracticeMode>('practice');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [localChoices, setLocalChoices] = useState<Record<number, number>>({});
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Reset filters when switching topics
  useEffect(() => {
    setSearch('');
    setSubTopicFilter('all');
    setStatusFilter('all');
    setCurrentIdx(0);
  }, [selectedTopic]);

  const basePool = useMemo(() => {
    if (!selectedTopic) return [];
    if (selectedTopic === 'diem-liet') return questions.filter((q) => q.isCritical);
    if (selectedTopic === 'wrong-pool') {
      const set = new Set(wrongQuestionIds);
      return questions
        .filter((q) => set.has(q.id))
        .sort((a, b) => (topicProgress[b.id]?.wrongCount ?? 0) - (topicProgress[a.id]?.wrongCount ?? 0));
    }
    return questions.filter((q) => q.topicId === selectedTopic);
  }, [questions, selectedTopic, wrongQuestionIds, topicProgress]);

  const subTopics = useMemo(() => {
    const s = new Set<string>();
    for (const q of basePool) {
      if (q.subTopic) s.add(q.subTopic);
    }
    return Array.from(s);
  }, [basePool]);

  const filteredPool = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return basePool.filter((q) => {
      if (subTopicFilter !== 'all' && q.subTopic !== subTopicFilter) return false;
      const p = topicProgress[q.id];
      if (statusFilter === 'unseen' && (p?.answeredCount ?? 0) > 0) return false;
      if (statusFilter === 'wrong' && !((p?.wrongCount ?? 0) > 0 || p?.lastCorrect === false)) {
        return false;
      }
      if (statusFilter === 'bookmarked' && !p?.bookmarked) return false;
      if (kw) {
        const hay = [
          q.text,
          q.subTopic,
          String(q.id),
          q.officialNumber ? String(q.officialNumber) : '',
          ...q.options.map((o) => o.text),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [basePool, subTopicFilter, statusFilter, search, topicProgress]);

  // Clamp current index when filter shrinks list
  useEffect(() => {
    if (currentIdx >= filteredPool.length) {
      setCurrentIdx(0);
    }
  }, [filteredPool.length, currentIdx]);

  const currentQuestion = filteredPool[currentIdx] ?? null;

  // Keyboard shortcuts: 1-4 select answer, arrow keys navigate
  useEffect(() => {
    if (!currentQuestion) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(filteredPool.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (mode === 'practice' && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = currentQuestion.options[Number(e.key) - 1];
        if (opt) {
          setLocalChoices((prev) => ({ ...prev, [currentQuestion.id]: opt.id }));
          onAttemptQuestion(
            currentQuestion.id,
            opt.id,
            opt.id === currentQuestion.correctOptionId,
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentQuestion, filteredPool.length, mode, onAttemptQuestion]);

  // Topic selection grid view
  if (!selectedTopic) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Ôn tập theo nhóm chức năng
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Tất cả câu hỏi Hạng B đã được phân loại chuẩn theo chương và nhóm chức năng của Bộ
              Công An, kèm giải thích chi tiết từng phương án đúng/sai.
            </p>
          </div>
          {wrongQuestionIds.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectTopic('wrong-pool')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-700"
            >
              <AlertTriangle className="h-4 w-4" />
              Ôn kho câu làm sai ({wrongQuestionIds.length})
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STUDY_TOPICS.map((topic) => {
            const pool =
              topic.id === 'diem-liet'
                ? questions.filter((q) => q.isCritical)
                : questions.filter((q) => q.topicId === topic.id);
            const practiced = pool.filter(
              (q) => (topicProgress[q.id]?.answeredCount ?? 0) > 0,
            ).length;
            const correctLast = pool.filter((q) => topicProgress[q.id]?.lastCorrect === true).length;
            const wrongLast = pool.filter((q) => topicProgress[q.id]?.lastCorrect === false).length;
            const pct = pool.length > 0 ? Math.round((practiced / pool.length) * 100) : 0;
            const isCritical = topic.id === 'diem-liet';

            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic(topic.id)}
                className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
                  isCritical
                    ? 'border-red-200 bg-gradient-to-br from-red-50 via-white to-red-50/40 hover:border-red-400'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isCritical
                          ? 'bg-red-600 text-white'
                          : 'bg-blue-50 text-blue-800 ring-1 ring-blue-100'
                      }`}
                    >
                      {topic.chapterLabel}
                    </span>
                    <span className="text-xs font-bold text-slate-500">{pool.length} câu</span>
                  </div>
                  <h2
                    className={`mt-3 text-base font-extrabold transition ${
                      isCritical
                        ? 'text-red-900 group-hover:text-red-700'
                        : 'text-slate-900 group-hover:text-blue-700'
                    }`}
                  >
                    {topic.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {topic.description}
                  </p>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">
                      Tiến độ: {practiced}/{pool.length} ({pct}%)
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      {correctLast > 0 && (
                        <span className="text-emerald-700">✓ {correctLast}</span>
                      )}
                      {wrongLast > 0 && <span className="text-red-600">✗ {wrongLast}</span>}
                    </div>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isCritical ? 'bg-red-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const meta =
    selectedTopic === 'wrong-pool'
      ? {
          title: 'Kho câu hỏi hay làm sai',
          chapterLabel: 'Ôn tập chuyên sâu',
          description: 'Các câu bạn đã từng trả lời sai trong khi luyện tập hoặc thi thử.',
        }
      : TOPIC_MAP[selectedTopic];

  const selectedOptionId = currentQuestion ? localChoices[currentQuestion.id] : undefined;
  const showExplanation =
    currentQuestion && (mode === 'instant' || selectedOptionId !== undefined);
  const isCurrentCorrect =
    currentQuestion && selectedOptionId !== undefined
      ? selectedOptionId === currentQuestion.correctOptionId
      : undefined;
  const imgSrc = currentQuestion ? resolveImagePath(currentQuestion.image) : null;
  const isBookmarked = currentQuestion
    ? Boolean(topicProgress[currentQuestion.id]?.bookmarked)
    : false;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTopic(null)}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            Chủ đề
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                {meta?.title}
              </h1>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                {filteredPool.length}/{basePool.length} câu
              </span>
            </div>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('practice')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === 'practice'
                ? 'bg-white text-blue-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Luyện tập
          </button>
          <button
            type="button"
            onClick={() => setMode('instant')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              mode === 'instant'
                ? 'bg-white text-emerald-800 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Xem đáp án
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 flex-1 sm:min-w-[200px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentIdx(0);
              }}
              placeholder="Tìm theo nội dung, đáp án hoặc số câu..."
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:bg-white"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
            <Filter className="mr-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            {(
              [
                ['all', 'Tất cả'],
                ['unseen', 'Chưa làm'],
                ['wrong', 'Làm sai'],
                ['bookmarked', 'Đánh dấu'],
              ] as Array<[StatusFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setStatusFilter(id);
                  setCurrentIdx(0);
                }}
                className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                  statusFilter === id
                    ? 'bg-[#0f2942] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {subTopics.length > 1 && (
          <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-2.5 pb-1 sm:flex-wrap sm:pb-0">
            <button
              type="button"
              onClick={() => {
                setSubTopicFilter('all');
                setCurrentIdx(0);
              }}
              className={`shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                subTopicFilter === 'all'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Tất cả nhóm con ({basePool.length})
            </button>
            {subTopics.map((st) => {
              const cnt = basePool.filter((q) => q.subTopic === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setSubTopicFilter(st);
                    setCurrentIdx(0);
                  }}
                  className={`shrink-0 cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition ${
                    subTopicFilter === st
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st} ({cnt})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content */}
      {!currentQuestion ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h3 className="text-base font-bold text-slate-800">Không có câu hỏi phù hợp bộ lọc</h3>
          <p className="mt-1 text-sm text-slate-500">
            Hãy thử xóa từ khóa tìm kiếm hoặc chuyển về bộ lọc "Tất cả".
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Question Card */}
          <div className="space-y-4 lg:col-span-8">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#0f2942] px-2.5 py-1 text-xs font-extrabold text-white">
                    Câu {currentIdx + 1}/{filteredPool.length}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    Mã #{currentQuestion.id}
                    {currentQuestion.officialNumber
                      ? ` · Câu gốc ${currentQuestion.officialNumber}`
                      : ''}
                  </span>
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                    {currentQuestion.subTopic}
                  </span>
                  {currentQuestion.isCritical && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white uppercase">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Điểm liệt
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleBookmark(currentQuestion.id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    isBookmarked
                      ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-amber-500' : ''}`} />
                  {isBookmarked ? 'Đã đánh dấu' : 'Đánh dấu'}
                </button>
              </div>

              <h2 className="text-base leading-relaxed font-bold whitespace-pre-line text-slate-900 sm:text-lg">
                {currentQuestion.text}
              </h2>

              {imgSrc && (
                <div className="my-4 flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => onZoomImage(imgSrc, currentQuestion.text)}
                    className="group flex max-w-full cursor-zoom-in flex-col items-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs transition hover:border-blue-300"
                  >
                    <img
                      src={imgSrc}
                      alt={`Hình minh họa câu ${currentQuestion.id}`}
                      className="max-h-80 w-auto rounded-xl object-contain"
                    />
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 transition group-hover:text-blue-700">
                      <ZoomIn className="h-3.5 w-3.5" />
                      Bấm vào ảnh để phóng to
                    </span>
                  </button>
                </div>
              )}

              {/* Options */}
              <div className="mt-4 space-y-2.5">
                {currentQuestion.options.map((opt, oIdx) => {
                  const isCorrectOpt = opt.id === currentQuestion.correctOptionId;
                  const isChosen = selectedOptionId === opt.id;
                  let classes =
                    'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-blue-300 hover:bg-blue-50/50';
                  let badgeClasses = 'bg-white text-slate-700 ring-1 ring-slate-200';

                  if (showExplanation) {
                    if (isCorrectOpt) {
                      classes =
                        'border-emerald-400 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300';
                      badgeClasses = 'bg-emerald-600 text-white';
                    } else if (isChosen && !isCorrectOpt) {
                      classes = 'border-red-400 bg-red-50 text-red-950 ring-1 ring-red-300';
                      badgeClasses = 'bg-red-600 text-white';
                    } else {
                      classes = 'border-slate-100 bg-slate-50/50 text-slate-500';
                    }
                  } else if (isChosen) {
                    classes = 'border-blue-500 bg-blue-50 text-blue-950 ring-1 ring-blue-300';
                    badgeClasses = 'bg-blue-600 text-white';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (mode === 'instant') return;
                        setLocalChoices((prev) => ({ ...prev, [currentQuestion.id]: opt.id }));
                        onAttemptQuestion(
                          currentQuestion.id,
                          opt.id,
                          opt.id === currentQuestion.correctOptionId,
                        );
                      }}
                      className={`flex min-h-[48px] w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition ${classes}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${badgeClasses}`}
                      >
                        {optionLetter(oIdx)}
                      </span>
                      <span className="flex-1 pt-0.5 text-sm leading-relaxed font-medium">
                        {opt.text}
                      </span>
                      {showExplanation && isCorrectOpt && (
                        <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-600" />
                      )}
                      {showExplanation && isChosen && !isCorrectOpt && (
                        <XCircle className="mt-1 h-5 w-5 shrink-0 text-red-600" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Navigation Buttons */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Câu trước
                </button>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  Phím tắt: <kbd className="rounded bg-slate-100 px-1.5 py-0.5">1-4</kbd> chọn ·{' '}
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5">←/→</kbd> chuyển câu
                </span>
                <button
                  type="button"
                  disabled={currentIdx >= filteredPool.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(filteredPool.length - 1, i + 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#1a4d80] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Câu tiếp
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </article>

            {showExplanation && (
              <ExplanationCard
                explanation={currentQuestion.explanation}
                isCritical={currentQuestion.isCritical}
                isCorrectAnswer={isCurrentCorrect}
              />
            )}
          </div>

          {/* Question Grid Navigator (collapsible on mobile) */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <button
                type="button"
                onClick={() => setMobilePaletteOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between lg:hidden"
                aria-expanded={mobilePaletteOpen}
              >
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Grid2x2 className="h-4 w-4 text-blue-700" />
                  Bảng chọn câu ({currentIdx + 1}/{filteredPool.length})
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                  {mobilePaletteOpen ? 'Thu gọn' : 'Mở bảng'}
                </span>
              </button>

              <div className={`${mobilePaletteOpen ? 'mt-3 block' : 'hidden'} lg:mt-0 lg:block`}>
                <div className="mb-3 hidden items-center justify-between lg:flex">
                  <h3 className="text-sm font-bold text-slate-900">Danh sách câu hỏi</h3>
                <span className="text-xs font-semibold text-slate-500">
                  {filteredPool.length} câu
                </span>
              </div>
              <div className="slim-scroll grid max-h-[420px] grid-cols-5 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
                {filteredPool.map((q, idx) => {
                  const p = topicProgress[q.id];
                  const active = idx === currentIdx;
                  const chosen = localChoices[q.id];
                  const isOk =
                    chosen !== undefined
                      ? chosen === q.correctOptionId
                      : p?.lastCorrect === true;
                  const isBad =
                    chosen !== undefined
                      ? chosen !== q.correctOptionId
                      : p?.lastCorrect === false;

                  let tile = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                  if (isOk) tile = 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300';
                  if (isBad) tile = 'bg-red-100 text-red-700 ring-1 ring-red-300';
                  if (active) tile = 'bg-[#0f2942] text-white ring-2 ring-amber-400';

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`relative flex h-9 cursor-pointer items-center justify-center rounded-lg text-xs font-bold transition ${tile}`}
                      title={`Câu ${idx + 1}${q.isCritical ? ' (Điểm liệt)' : ''}`}
                    >
                      {idx + 1}
                      {q.isCritical && (
                        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-red-600 ring-1 ring-white" />
                      )}
                      {p?.bookmarked && !q.isCritical && (
                        <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-amber-400 ring-1 ring-white" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-200 ring-1 ring-emerald-400" /> Đúng
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-red-200 ring-1 ring-red-400" /> Sai
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-red-600" /> Điểm liệt
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" /> Đánh dấu
                </span>
              </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
