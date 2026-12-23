import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Flag,
  History,
  RotateCcw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { ExplanationCard } from '../components/ExplanationCard';
import { OFFICIAL_HANG_B_SPEC, STUDY_TOPICS, TOPIC_MAP } from '../data/topics';
import type { AppStateData, ExamRecord, Question, QuestionProgress } from '../types/gplx';
import { formatDateTimeVi, formatDurationVi, resolveImagePath } from '../utils/format';

interface HistoryViewProps {
  questions: Question[];
  state: AppStateData;
  topicProgress: Record<number, QuestionProgress>;
  initialSubTab?: 'history' | 'wrong';
  onReviewExam: (exam: ExamRecord) => void;
  onRetryExam: (exam: ExamRecord) => void;
  onPracticeWrongPool: () => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
  onZoomImage: (src: string, alt?: string) => void;
}

export function HistoryView({
  questions,
  state,
  topicProgress,
  initialSubTab = 'history',
  onReviewExam,
  onRetryExam,
  onPracticeWrongPool,
  onExportJson,
  onImportJson,
  onResetAll,
  onZoomImage,
}: HistoryViewProps) {
  const [subTab, setSubTab] = useState<'history' | 'wrong'>(initialSubTab);
  const [expandedWrongId, setExpandedWrongId] = useState<number | null>(null);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const wrongQuestions = useMemo(() => {
    return questions
      .filter((q) => {
        const p = topicProgress[q.id];
        return p && (p.wrongCount > 0 || p.lastCorrect === false);
      })
      .map((q) => ({
        q,
        stat: topicProgress[q.id],
      }))
      .sort((a, b) => {
        if (b.stat.wrongCount !== a.stat.wrongCount) return b.stat.wrongCount - a.stat.wrongCount;
        return a.q.id - b.q.id;
      });
  }, [questions, topicProgress]);

  const topicDiagnostics = useMemo(() => {
    return STUDY_TOPICS.map((topic) => {
      const pool =
        topic.id === 'diem-liet'
          ? questions.filter((q) => q.isCritical)
          : questions.filter((q) => q.topicId === topic.id);
      let answered = 0;
      let wrong = 0;
      let correct = 0;
      for (const q of pool) {
        const p = topicProgress[q.id];
        if (!p) continue;
        answered += p.answeredCount;
        correct += p.correctCount;
        wrong += p.wrongCount;
      }
      const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : null;
      return {
        topic,
        poolSize: pool.length,
        answered,
        correct,
        wrong,
        accuracy,
      };
    });
  }, [questions, topicProgress]);

  // Chart data (oldest -> newest, up to 20 most recent exams)
  const chartExams = useMemo(
    () => [...state.examHistory].slice(0, 20).reverse(),
    [state.examHistory],
  );

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result ?? ''));
      setImportMsg(
        ok
          ? { ok: true, text: 'Đã khôi phục tiến độ và lịch sử thành công!' }
          : { ok: false, text: 'File JSON không hợp lệ. Vui lòng kiểm tra lại.' },
      );
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + backup actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Lịch sử làm đề &amp; Thống kê câu sai
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Theo dõi điểm số từng đề thi thử, phát hiện nhóm kiến thức yếu và xem lại giải thích
            chi tiết mọi câu làm sai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Nhập JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa dữ liệu
          </button>
        </div>
      </div>

      {importMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
            importMsg.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {importMsg.text}
        </div>
      )}

      {/* Sub-tab switch */}
      <div className="flex w-full rounded-xl bg-white p-1 shadow-2xs ring-1 ring-slate-200 sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
            subTab === 'history'
              ? 'bg-[#0f2942] text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <History className="h-4 w-4 shrink-0" />
          Lịch sử ({state.examHistory.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('wrong')}
          className={`inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
            subTab === 'wrong'
              ? 'bg-red-600 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Câu sai ({wrongQuestions.length})
        </button>
      </div>

      {subTab === 'history' ? (
        <div className="space-y-6">
          {/* Score Progression Chart + Weak Topic Table */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <BarChart3 className="h-4.5 w-4.5 text-blue-700" />
                  Biểu đồ tiến bộ điểm số
                </h2>
                <span className="text-[11px] font-semibold text-slate-500">
                  Vạch đứt: chuẩn Đạt ({OFFICIAL_HANG_B_SPEC.passingScore}/30)
                </span>
              </div>

              {chartExams.length === 0 ? (
                <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
                  Chưa có dữ liệu thi thử để vẽ biểu đồ.
                </div>
              ) : (
                <div className="w-full">
                  <svg
                    viewBox="0 0 600 220"
                    className="h-auto w-full"
                    role="img"
                    aria-label="Biểu đồ điểm số các đề thi"
                  >
                    {/* Grid lines */}
                    {[0, 10, 20, 27, 30].map((v) => {
                      const y = 180 - (v / 30) * 155;
                      const isPassLine = v === 27;
                      return (
                        <g key={v}>
                          <line
                            x1="38"
                            x2="585"
                            y1={y}
                            y2={y}
                            stroke={isPassLine ? '#059669' : '#e2e8f0'}
                            strokeWidth={isPassLine ? '1.8' : '1'}
                            strokeDasharray={isPassLine ? '6 4' : undefined}
                          />
                          <text
                            x="32"
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fill={isPassLine ? '#059669' : '#64748b'}
                            fontWeight={isPassLine ? '700' : '500'}
                          >
                            {v}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bars / Line */}
                    {chartExams.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#1d4ed8"
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={chartExams
                          .map((e, i) => {
                            const x =
                              58 + (i / Math.max(1, chartExams.length - 1)) * 505;
                            const y = 180 - (e.correctCount / 30) * 155;
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                    )}

                    {chartExams.map((e, i) => {
                      const x =
                        chartExams.length === 1
                          ? 310
                          : 58 + (i / Math.max(1, chartExams.length - 1)) * 505;
                      const y = 180 - (e.correctCount / 30) * 155;
                      return (
                        <g key={e.id}>
                          <circle
                            cx={x}
                            cy={y}
                            r="6"
                            fill={e.passed ? '#059669' : '#dc2626'}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <text
                            x={x}
                            y={y - 10}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="700"
                            fill="#0f172a"
                          >
                            {e.correctCount}
                          </text>
                          <text
                            x={x}
                            y="198"
                            textAnchor="middle"
                            fontSize="10"
                            fill="#64748b"
                          >
                            #{e.examNumber}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </section>

            {/* Weak Topic Diagnostics */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-5">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Độ chính xác theo nhóm chức năng
              </h2>
              <div className="space-y-2.5">
                {topicDiagnostics.map(({ topic, answered, wrong, accuracy }) => (
                  <div key={topic.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {topic.shortTitle}
                      </span>
                      <span className="font-bold text-slate-900">
                        {accuracy !== null ? (
                          <>
                            <span
                              className={
                                accuracy >= 90
                                  ? 'text-emerald-700'
                                  : accuracy >= 75
                                    ? 'text-amber-700'
                                    : 'text-red-600'
                              }
                            >
                              {accuracy}%
                            </span>{' '}
                            <span className="font-normal text-slate-400">
                              ({answered} lượt · sai {wrong})
                            </span>
                          </>
                        ) : (
                          <span className="font-normal text-slate-400">Chưa có dữ liệu</span>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          accuracy === null
                            ? 'bg-slate-200'
                            : accuracy >= 90
                              ? 'bg-emerald-500'
                              : accuracy >= 75
                                ? 'bg-amber-500'
                                : 'bg-red-500'
                        }`}
                        style={{ width: `${accuracy ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Exam History Table */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Danh sách tất cả các đề đã làm
              </h2>
            </div>

            {state.examHistory.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Chưa có đề thi nào được lưu. Hoàn thành một bài thi thử để xem lịch sử tại đây.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.examHistory.map((exam) => (
                  <div
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          Đề #{exam.examNumber}
                          {exam.isRetry ? ' (Làm lại)' : ''}
                        </span>
                        {exam.passed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" /> ĐẠT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                            <XCircle className="h-3.5 w-3.5" /> KHÔNG ĐẠT
                          </span>
                        )}
                        {exam.criticalFailedIds.length > 0 && (
                          <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                            Sai điểm liệt
                          </span>
                        )}
                        {(exam.flaggedQuestionIds?.length ?? 0) > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                            <Flag className="h-3 w-3 fill-amber-500 text-amber-600" />
                            Đã lưu ý: {exam.flaggedQuestionIds!.length} câu
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {formatDateTimeVi(exam.timestamp)}
                        </span>
                        <span>Thời gian: {formatDurationVi(exam.durationSeconds)}</span>
                        <span>
                          Đúng {exam.correctCount} · Sai {exam.wrongCount} · Bỏ trống{' '}
                          {exam.unansweredCount}
                        </span>
                      </div>
                    </div>

                    <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
                      <span
                        className={`text-xl font-extrabold sm:mr-2 ${
                          exam.passed ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {exam.correctCount}/30
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onReviewExam(exam)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f2942] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1a4d80]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Xem giải thích
                        </button>
                        <button
                          type="button"
                          onClick={() => onRetryExam(exam)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                          title="Làm lại đề này"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Làm lại
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Wrong Answer Pool Tab */
        <div className="space-y-4">
          {wrongQuestions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="text-sm text-amber-950">
                Bạn có <strong>{wrongQuestions.length} câu hỏi</strong> từng trả lời sai, đã sắp
                xếp theo số lần sai giảm dần để ưu tiên ôn trước.
              </div>
              <button
                type="button"
                onClick={onPracticeWrongPool}
                className="cursor-pointer rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-amber-700"
              >
                Luyện tập toàn bộ {wrongQuestions.length} câu sai
              </button>
            </div>
          )}

          {wrongQuestions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 p-12 text-center">
              <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
              <h3 className="text-base font-bold text-emerald-900">
                Tuyệt vời! Bạn chưa có câu hỏi nào bị sai.
              </h3>
              <p className="mt-1 text-sm text-emerald-800/80">
                Hãy tiếp tục luyện tập theo chủ đề hoặc làm đề thi thử để theo dõi tiến độ.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {wrongQuestions.map(({ q, stat }) => {
                const isOpen = expandedWrongId === q.id;
                const imgSrc = resolveImagePath(q.image);
                const correctOpt = q.options.find((o) => o.id === q.correctOptionId);

                return (
                  <div
                    key={q.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedWrongId(isOpen ? null : q.id)}
                      className="flex w-full cursor-pointer items-start justify-between gap-4 p-4 text-left transition hover:bg-slate-50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                            Sai {stat.wrongCount} lần
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            {TOPIC_MAP[q.topicId]?.shortTitle ?? q.topicId} · Câu #{q.id}
                          </span>
                          {q.isCritical && (
                            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                              Điểm liệt
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-slate-900">{q.text}</p>
                        {correctOpt && (
                          <p className="mt-1 text-xs font-medium text-emerald-700">
                            Đáp án đúng: {correctOpt.text}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                        {isOpen ? 'Thu gọn' : 'Giải thích'}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 p-4">
                        {imgSrc && (
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() => onZoomImage(imgSrc, q.text)}
                              className="cursor-zoom-in rounded-xl border border-slate-200 bg-white p-1.5"
                            >
                              <img
                                src={imgSrc}
                                alt={`Hình câu ${q.id}`}
                                className="max-h-60 rounded-lg object-contain"
                              />
                            </button>
                          </div>
                        )}
                        <ExplanationCard
                          explanation={q.explanation}
                          isCritical={q.isCritical}
                          isCorrectAnswer={false}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Confirm reset modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
          onClick={() => setConfirmReset(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-red-700">Xóa toàn bộ dữ liệu học tập?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Thao tác này sẽ xóa vĩnh viễn lịch sử làm đề, bộ nhớ chống lặp 20 đề, câu đánh dấu và
              thống kê câu sai trên trình duyệt này. Bạn nên bấm <strong>Xuất JSON</strong> trước
              nếu muốn sao lưu.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetAll();
                }}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-extrabold text-white hover:bg-red-700"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
