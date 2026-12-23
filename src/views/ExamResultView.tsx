import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flag,
  RefreshCw,
  RotateCcw,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { ExplanationCard } from '../components/ExplanationCard';
import { OFFICIAL_HANG_B_SPEC, TOPIC_MAP } from '../data/topics';
import type { ExamRecord, Question } from '../types/gplx';
import { computeExamTopicBreakdown } from '../utils/examEngine';
import { formatDateTimeVi, formatDurationVi, optionLetter, resolveImagePath } from '../utils/format';

interface ExamResultViewProps {
  record: ExamRecord;
  questionMap: Map<number, Question>;
  onStartNewExam: () => void;
  onRetrySameExam: (record: ExamRecord) => void;
  onBackToHistory: () => void;
  onZoomImage: (src: string, alt?: string) => void;
  onToggleFlag: (recordId: string, questionId: number) => void;
}

type ReviewFilter = 'wrong' | 'flagged' | 'critical' | 'unanswered' | 'all';

export function ExamResultView({
  record,
  questionMap,
  onStartNewExam,
  onRetrySameExam,
  onBackToHistory,
  onZoomImage,
  onToggleFlag,
}: ExamResultViewProps) {
  const defaultFilter: ReviewFilter =
    record.wrongCount + record.unansweredCount > 0 ? 'wrong' : 'all';
  const [filter, setFilter] = useState<ReviewFilter>(defaultFilter);

  const flaggedSet = useMemo(
    () => new Set(record.flaggedQuestionIds ?? []),
    [record.flaggedQuestionIds],
  );

  const breakdown = useMemo(
    () => computeExamTopicBreakdown(questionMap, record),
    [questionMap, record],
  );

  const items = useMemo(() => {
    return record.questionIds
      .map((qid, idx) => {
        const q = questionMap.get(qid);
        if (!q) return null;
        const selected = record.answers[qid];
        const isUnanswered = selected === undefined || selected === null;
        const isCorrect = !isUnanswered && selected === q.correctOptionId;
        return { q, idx, selected, isUnanswered, isCorrect };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [record, questionMap]);

  const filteredItems = items.filter((item) => {
    if (filter === 'wrong') return !item.isCorrect;
    if (filter === 'flagged') return flaggedSet.has(item.q.id);
    if (filter === 'unanswered') return item.isUnanswered;
    if (filter === 'critical') return item.q.isCritical;
    return true;
  });

  const critPassed = record.criticalFailedIds.length === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToHistory}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại lịch sử
        </button>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onRetrySameExam(record)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Làm lại đề này
          </button>
          <button
            type="button"
            onClick={onStartNewExam}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#1a4d80]"
          >
            <RefreshCw className="h-4 w-4" />
            Thi đề ngẫu nhiên mới
          </button>
        </div>
      </div>

      {/* Verdict Scorecard */}
      <section
        className={`rounded-3xl border p-6 shadow-md sm:p-8 ${
          record.passed
            ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50'
            : 'border-red-200 bg-gradient-to-br from-red-50 via-white to-orange-50'
        }`}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-900/5 px-3 py-1 text-xs font-bold text-slate-700">
                Đề thi Hạng B #{record.examNumber}
                {record.isRetry ? ' (Làm lại)' : ''}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {formatDateTimeVi(record.timestamp)} · {formatDurationVi(record.durationSeconds)}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              {record.passed ? (
                <CheckCircle2 className="h-11 w-11 shrink-0 text-emerald-600" />
              ) : (
                <XCircle className="h-11 w-11 shrink-0 text-red-600" />
              )}
              <div>
                <h1
                  className={`text-2xl font-extrabold tracking-tight sm:text-3xl ${
                    record.passed ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {record.passed ? 'KẾT QUẢ: ĐẠT' : 'KẾT QUẢ: KHÔNG ĐẠT'}
                </h1>
                <p className="mt-0.5 text-sm font-medium text-slate-700">
                  {record.passed
                    ? `Chúc mừng! Bạn đạt ${record.correctCount}/${record.questionIds.length} câu (chuẩn ≥${OFFICIAL_HANG_B_SPEC.passingScore}) và không sai câu điểm liệt.`
                    : record.failReason}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/80 bg-white/90 px-4 py-3 text-center shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500">Điểm số</div>
              <div
                className={`mt-0.5 text-2xl font-extrabold ${
                  record.passed ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {record.correctCount}/{record.questionIds.length}
              </div>
            </div>
            <div className="rounded-2xl border border-white/80 bg-white/90 px-4 py-3 text-center shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500">Câu sai</div>
              <div className="mt-0.5 text-2xl font-extrabold text-red-600">{record.wrongCount}</div>
            </div>
            <div className="rounded-2xl border border-white/80 bg-white/90 px-4 py-3 text-center shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500">Chưa làm</div>
              <div className="mt-0.5 text-2xl font-extrabold text-amber-600">
                {record.unansweredCount}
              </div>
            </div>
            <div className="rounded-2xl border border-white/80 bg-white/90 px-4 py-3 text-center shadow-2xs">
              <div className="text-[11px] font-semibold text-slate-500">Điểm liệt</div>
              <div
                className={`mt-0.5 text-base font-extrabold ${
                  critPassed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {critPassed ? 'ĐÚNG' : 'SAI ⚠️'}
              </div>
            </div>
          </div>
        </div>

        {/* Breakdown by topic */}
        <div className="mt-6 border-t border-slate-200/70 pt-4">
          <h2 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
            Phân tích kết quả theo nhóm chức năng
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {breakdown.map((b) => {
              const allOk = b.correct === b.total;
              return (
                <div
                  key={b.topicId}
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    b.topicId === 'diem-liet' && !allOk
                      ? 'border-red-300 bg-red-100/80'
                      : allOk
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-slate-200 bg-white/80'
                  }`}
                >
                  <div className="font-bold text-slate-700">{b.title}</div>
                  <div className="mt-0.5 flex items-baseline justify-between">
                    <span
                      className={`text-sm font-extrabold ${
                        allOk ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {b.correct}/{b.total}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {b.wrong + b.unanswered > 0
                        ? `Sai/bỏ: ${b.wrong + b.unanswered}`
                        : 'Hoàn hảo'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-3.5">
        <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
          {(
            [
              ['wrong', `Câu sai & bỏ trống (${record.wrongCount + record.unansweredCount})`],
              ['flagged', `Câu đã lưu ý (${flaggedSet.size})`],
              ['critical', `Câu điểm liệt (${record.criticalQuestionIds.length})`],
              ['unanswered', `Chưa trả lời (${record.unansweredCount})`],
              ['all', `Tất cả (${record.questionIds.length})`],
            ] as Array<[ReviewFilter, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                filter === id
                  ? id === 'wrong' || id === 'critical'
                    ? 'bg-red-600 text-white'
                    : id === 'flagged'
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-[#0f2942] text-white'
                  : id === 'flagged' && flaggedSet.size > 0
                    ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 hover:bg-amber-100'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {id === 'flagged' && (
                <Flag
                  className={`h-3.5 w-3.5 ${
                    filter === 'flagged'
                      ? 'fill-slate-950'
                      : flaggedSet.size > 0
                        ? 'fill-amber-500 text-amber-600'
                        : ''
                  }`}
                />
              )}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Reviewed Questions List with Detailed Explanations */}
      <div className="space-y-5">
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 p-10 text-center">
            {filter === 'flagged' ? (
              <Flag className="mx-auto mb-2 h-10 w-10 text-amber-500" />
            ) : (
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
            )}
            <h3 className="text-base font-bold text-emerald-900">
              {filter === 'flagged'
                ? 'Bạn chưa gắn cờ lưu ý câu nào trong đề này.'
                : 'Không có câu nào trong mục lọc này!'}
            </h3>
            <p className="mt-1 text-sm text-emerald-800/80">
              {filter === 'flagged'
                ? 'Bạn có thể bấm nút "Gắn cờ lưu ý" khi đang làm bài hoặc ngay trong lúc xem lại đề.'
                : 'Bạn có thể chuyển sang "Tất cả (30)" để xem lại toàn bộ đề thi và lời giải chi tiết.'}
            </p>
          </div>
        ) : (
          filteredItems.map(({ q, idx, selected, isUnanswered, isCorrect }) => {
            const imgSrc = resolveImagePath(q.image);
            const isFlagged = flaggedSet.has(q.id);
            return (
              <article
                key={q.id}
                className={`rounded-2xl border bg-white p-5 shadow-2xs sm:p-6 ${
                  !isCorrect ? 'border-red-200' : 'border-slate-200'
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-lg px-2.5 py-1 text-xs font-extrabold text-white ${
                        isCorrect ? 'bg-emerald-600' : isUnanswered ? 'bg-amber-600' : 'bg-red-600'
                      }`}
                    >
                      Câu {idx + 1} · {isCorrect ? 'ĐÚNG' : isUnanswered ? 'CHƯA LÀM' : 'SAI'}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {TOPIC_MAP[q.topicId]?.shortTitle ?? q.topicId} · {q.subTopic}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500">
                      Câu #{q.id}
                    </span>
                    {q.isCritical && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-extrabold text-white uppercase">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Câu điểm liệt
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFlag(record.id, q.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      isFlagged
                        ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300 hover:bg-amber-200'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Flag
                      className={`h-3.5 w-3.5 ${isFlagged ? 'fill-amber-500 text-amber-600' : ''}`}
                    />
                    {isFlagged ? 'Đã gắn cờ lưu ý' : 'Gắn cờ lưu ý'}
                  </button>
                </div>

                <h3 className="text-base leading-relaxed font-bold whitespace-pre-line text-slate-900">
                  {q.text}
                </h3>

                {imgSrc && (
                  <div className="my-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => onZoomImage(imgSrc, q.text)}
                      className="group flex max-w-full cursor-zoom-in flex-col items-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs transition hover:border-blue-300"
                    >
                      <img
                        src={imgSrc}
                        alt={`Hình câu ${idx + 1}`}
                        className="max-h-72 w-auto rounded-xl object-contain"
                      />
                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 transition group-hover:text-blue-700">
                        <ZoomIn className="h-3 w-3" /> Bấm vào ảnh để phóng to
                      </span>
                    </button>
                  </div>
                )}

                <div className="my-4 space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isRightOpt = opt.id === q.correctOptionId;
                    const isPicked = selected === opt.id;
                    let cls = 'border-slate-100 bg-slate-50/50 text-slate-500';
                    let badge = 'bg-white text-slate-500 ring-1 ring-slate-200';
                    if (isRightOpt) {
                      cls = 'border-emerald-400 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-300';
                      badge = 'bg-emerald-600 text-white';
                    } else if (isPicked && !isRightOpt) {
                      cls = 'border-red-400 bg-red-50 text-red-950 ring-1 ring-red-300';
                      badge = 'bg-red-600 text-white';
                    }
                    return (
                      <div
                        key={opt.id}
                        className={`flex flex-wrap items-start gap-2.5 rounded-xl border p-3 text-sm sm:flex-nowrap sm:gap-3 ${cls}`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-extrabold ${badge}`}
                        >
                          {optionLetter(oIdx)}
                        </span>
                        <span className="min-w-0 flex-1 leading-relaxed font-medium">{opt.text}</span>
                        {isRightOpt && (
                          <span className="shrink-0 rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            ĐÁP ÁN ĐÚNG
                          </span>
                        )}
                        {isPicked && !isRightOpt && (
                          <span className="shrink-0 rounded-full bg-red-600/15 px-2 py-0.5 text-[10px] font-extrabold text-red-700">
                            BẠN ĐÃ CHỌN
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <ExplanationCard
                  explanation={q.explanation}
                  isCritical={q.isCritical}
                  isCorrectAnswer={isCorrect}
                />
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
