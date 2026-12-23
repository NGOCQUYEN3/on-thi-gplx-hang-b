import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Flag,
  Grid2x2,
  Play,
  Repeat2,
  Send,
  ShieldCheck,
  ZoomIn,
} from 'lucide-react';
import { OFFICIAL_HANG_B_SPEC } from '../data/topics';
import type { GeneratedExam, Question } from '../types/gplx';
import { formatDuration, optionLetter, resolveImagePath } from '../utils/format';

interface ExamViewProps {
  questionMap: Map<number, Question>;
  activeExam: GeneratedExam | null;
  isRetryExam?: boolean;
  retrySourceExamNumber?: number;
  nextExamNumber: number;
  blockedPoolCount: number;
  cooldownExamsChecked: number;
  onGenerateAndStart: () => void;
  onSubmitExam: (
    answers: Record<number, number>,
    durationSeconds: number,
    flaggedQuestionIds: number[],
  ) => void;
  onCancelExam: () => void;
  onZoomImage: (src: string, alt?: string) => void;
}

const TOTAL_SECONDS = OFFICIAL_HANG_B_SPEC.durationMinutes * 60;

export function ExamView({
  questionMap,
  activeExam,
  isRetryExam = false,
  retrySourceExamNumber,
  nextExamNumber,
  blockedPoolCount,
  cooldownExamsChecked,
  onGenerateAndStart,
  onSubmitExam,
  onCancelExam,
  onZoomImage,
}: ExamViewProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [flagged, setFlagged] = useState<Record<number, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(TOTAL_SECONDS);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  // Reset exam state when a new active exam begins
  useEffect(() => {
    if (!activeExam) return;
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setRemainingSeconds(TOTAL_SECONDS);
    setConfirmOpen(false);
  }, [activeExam?.examNumber, activeExam?.questionIds.join(',')]);

  // Countdown timer
  useEffect(() => {
    if (!activeExam) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const left = Math.max(0, TOTAL_SECONDS - elapsed);
      setRemainingSeconds(left);
      if (left <= 0) {
        window.clearInterval(timer);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [activeExam?.examNumber, activeExam?.questionIds.join(',')]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (activeExam && remainingSeconds === 0) {
      const flaggedIds = activeExam.questionIds.filter((qid) => Boolean(flagged[qid]));
      onSubmitExam(answers, TOTAL_SECONDS, flaggedIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, activeExam]);

  const currentQuestion = activeExam
    ? questionMap.get(activeExam.questionIds[currentIdx]) ?? null
    : null;

  // Keyboard shortcuts during exam
  useEffect(() => {
    if (!activeExam || !currentQuestion || confirmOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentIdx((i) => Math.min(activeExam.questionIds.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const opt = currentQuestion.options[Number(e.key) - 1];
        if (opt) {
          setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt.id }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeExam, currentQuestion, confirmOpen]);

  // Pre-exam briefing card
  if (!activeExam) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 animate-fade-in">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800 ring-1 ring-blue-100">
            <ShieldCheck className="h-4 w-4" />
            Cấu trúc chuẩn Bộ Công An – Hạng B
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Tạo Đề Thi Ngẫu Nhiên #{nextExamNumber}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Mỗi đề thi gồm đúng <strong>30 câu hỏi</strong> theo phân bổ tỷ lệ của Cục CSGT. Hệ
            thống tự động{' '}
            <strong>
              khóa toàn bộ các câu đã xuất hiện trong {OFFICIAL_HANG_B_SPEC.cooldownExams} đề gần
              nhất
            </strong>{' '}
            để bạn luôn được thử sức với câu mới và ôn phủ tối đa bộ đề.
          </p>

          {/* Structure table */}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Khái niệm & Quy định', val: '1 câu (Câu 1)' },
              { label: 'Quy tắc GT + Điểm liệt', val: '8 câu (Câu 2–9)' },
              { label: 'Văn hóa, Đạo đức & PCCC', val: '1 câu (Câu 10)' },
              { label: 'Kỹ thuật lái xe ô tô', val: '1 câu (Câu 11)' },
              { label: 'Cấu tạo & Sửa chữa', val: '1 câu (Câu 12)' },
              { label: 'Hệ thống Biển báo', val: '9 câu (Câu 13–21)' },
              { label: 'Giải thế Sa hình', val: '9 câu (Câu 22–30)' },
              { label: 'Điểm đạt / Thời gian', val: '≥27/30 · 20 phút' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
              >
                <div className="text-[11px] font-semibold text-slate-500">{item.label}</div>
                <div className="mt-0.5 text-sm font-extrabold text-slate-900">{item.val}</div>
              </div>
            ))}
          </div>

          {/* Anti-repeat status banner */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
            <div className="flex items-start gap-3">
              <Repeat2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div className="text-sm text-emerald-950">
                <p className="font-bold">
                  Cơ chế chống lặp {OFFICIAL_HANG_B_SPEC.cooldownExams} đề đang hoạt động
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/80">
                  {cooldownExamsChecked > 0 ? (
                    <>
                      Đang tạm khóa <strong>{blockedPoolCount} câu</strong> đã xuất hiện trong{' '}
                      <strong>{cooldownExamsChecked} đề gần nhất</strong>. Các câu sẽ ưu tiên không
                      lặp lại cho đến sau {OFFICIAL_HANG_B_SPEC.cooldownExams} đề (riêng nhóm Sa
                      hình có 115 câu / 9 câu mỗi đề nên lặp xa nhất sau ~12 đề, Chương I sau ~16
                      đề khi đã dùng hết 100% câu mới).
                    </>
                  ) : (
                    <>
                      Đây là đề thi đầu tiên của bạn. Từ đề thứ 2 trở đi, toàn bộ câu đã ra sẽ được
                      khóa và chỉ cho phép lặp lại sau {OFFICIAL_HANG_B_SPEC.cooldownExams} đề mới
                      (tự động ưu tiên câu cũ nhất nếu nhóm đã hết 100% câu chưa ra).
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGenerateAndStart}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0f2942] px-6 py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#1a4d80]"
            >
              <Play className="h-4.5 w-4.5 fill-current" />
              Bắt đầu làm Đề #{nextExamNumber}
            </button>
          </div>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
            <span>
              Lưu ý thi thật: Trong đề luôn ẩn <strong>01 câu điểm liệt</strong> ở nhóm Câu 2–9. Hệ
              thống sẽ <strong>không tiết lộ</strong> vị trí câu điểm liệt khi đang làm bài, và chỉ
              công bố sau khi bạn nộp bài.
            </span>
          </div>
        </div>
      </div>
    );
  }

  const answeredCount = activeExam.questionIds.filter((id) => answers[id] !== undefined).length;
  const unansweredCount = activeExam.questionIds.length - answeredCount;
  const flaggedCount = activeExam.questionIds.filter((id) => Boolean(flagged[id])).length;
  const timerColor =
    remainingSeconds < 60
      ? 'bg-red-600 text-white animate-pulse'
      : remainingSeconds < 180
        ? 'bg-amber-500 text-slate-950'
        : 'bg-[#0f2942] text-white';

  const imgSrc = currentQuestion ? resolveImagePath(currentQuestion.image) : null;
  const elapsedSeconds = TOTAL_SECONDS - remainingSeconds;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Exam Header Bar */}
      <div className="sticky top-[58px] z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur-sm sm:gap-3 sm:px-4 sm:py-3 md:top-[66px]">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2.5">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ClipboardCheck className="h-4.5 w-4.5 shrink-0 text-blue-700 sm:h-5 sm:w-5" />
            <span className="truncate text-xs font-extrabold text-slate-900 sm:text-base">
              {isRetryExam
                ? `Làm lại Đề #${retrySourceExamNumber}`
                : `Đề Hạng B #${activeExam.examNumber}`}
            </span>
          </div>
          {!isRetryExam && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200 sm:px-2.5 sm:text-[11px]"
              title={`Số câu trùng với ${OFFICIAL_HANG_B_SPEC.cooldownExams} đề gần nhất`}
            >
              <Repeat2 className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
              <span className="sm:hidden">Trùng: {activeExam.overlapWithCooldown}/30</span>
              <span className="hidden sm:inline">
                Trùng {OFFICIAL_HANG_B_SPEC.cooldownExams} đề trước:{' '}
                {activeExam.overlapWithCooldown}/30
              </span>
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 sm:px-2.5 sm:text-[11px]">
            {answeredCount}/{activeExam.questionIds.length} câu
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono text-xs font-extrabold shadow-xs sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${timerColor}`}
          >
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>{formatDuration(remainingSeconds)}</span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Send className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            Nộp bài
          </button>
        </div>
      </div>

      {/* Main Split */}
      {currentQuestion && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#0f2942] px-3 py-1 text-xs font-extrabold text-white">
                    Câu {currentIdx + 1} / {activeExam.questionIds.length}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {currentIdx === 0
                      ? 'Khái niệm & Quy định'
                      : currentIdx <= 8
                        ? 'Quy tắc giao thông'
                        : currentIdx === 9
                          ? 'Văn hóa & PCCC'
                          : currentIdx === 10
                            ? 'Kỹ thuật lái xe'
                            : currentIdx === 11
                              ? 'Cấu tạo & Sửa chữa'
                              : currentIdx <= 20
                                ? 'Biển báo hiệu đường bộ'
                                : 'Sa hình & Tình huống'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFlagged((prev) => ({
                      ...prev,
                      [currentQuestion.id]: !prev[currentQuestion.id],
                    }))
                  }
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    flagged[currentQuestion.id]
                      ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Flag
                    className={`h-3.5 w-3.5 ${
                      flagged[currentQuestion.id] ? 'fill-amber-500' : ''
                    }`}
                  />
                  {flagged[currentQuestion.id] ? 'Đã gắn cờ lưu ý' : 'Gắn cờ lưu ý'}
                </button>
              </div>

              <h2 className="text-base leading-relaxed font-bold whitespace-pre-line text-slate-900 sm:text-lg">
                {currentQuestion.text}
              </h2>

              {imgSrc && (
                <div className="my-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => onZoomImage(imgSrc, currentQuestion.text)}
                    className="group flex max-w-full cursor-zoom-in flex-col items-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs transition hover:border-blue-300"
                  >
                    <img
                      src={imgSrc}
                      alt={`Hình minh họa câu ${currentIdx + 1}`}
                      className="max-h-80 w-auto rounded-xl object-contain"
                    />
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 transition group-hover:text-blue-700">
                      <ZoomIn className="h-3.5 w-3.5" />
                      Bấm vào ảnh để phóng to
                    </span>
                  </button>
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {currentQuestion.options.map((opt, oIdx) => {
                  const chosen = answers[currentQuestion.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: opt.id }))
                      }
                      className={`flex min-h-[48px] w-full cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                        chosen
                          ? 'border-blue-600 bg-blue-50 text-blue-950 ring-1 ring-blue-400'
                          : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-blue-300 hover:bg-blue-50/40'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                          chosen
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-slate-700 ring-1 ring-slate-200'
                        }`}
                      >
                        {optionLetter(oIdx)}
                      </span>
                      <span className="flex-1 pt-0.5 text-sm leading-relaxed font-medium">
                        {opt.text}
                      </span>
                      {chosen && <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-blue-600" />}
                    </button>
                  );
                })}
              </div>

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
                  <kbd className="rounded bg-slate-100 px-1.5 py-0.5">←/→</kbd> chuyển
                </span>
                {currentIdx < activeExam.questionIds.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => i + 1)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#1a4d80]"
                  >
                    Câu tiếp
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
                  >
                    <Send className="h-4 w-4" />
                    Nộp bài
                  </button>
                )}
              </div>
            </article>
          </div>

          {/* 30-question palette (collapsible on mobile) */}
          <aside className="lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:sticky lg:top-36">
              <button
                type="button"
                onClick={() => setMobilePaletteOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between lg:hidden"
                aria-expanded={mobilePaletteOpen}
              >
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Grid2x2 className="h-4 w-4 text-blue-700" />
                  Phiếu trả lời ({answeredCount}/30)
                </span>
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                  {mobilePaletteOpen ? 'Thu gọn' : 'Mở phiếu'}
                </span>
              </button>

              <div className={`${mobilePaletteOpen ? 'mt-3 block' : 'hidden'} lg:mt-0 lg:block`}>
                <div className="mb-3 hidden items-center justify-between lg:flex">
                  <h3 className="text-sm font-bold text-slate-900">Phiếu trả lời 30 câu</h3>
                  <span className="text-xs font-semibold text-slate-500">
                    Còn {unansweredCount} chưa làm
                  </span>
                </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                {activeExam.questionIds.map((qid, idx) => {
                  const isAnswered = answers[qid] !== undefined;
                  const isFlagged = Boolean(flagged[qid]);
                  const isActive = idx === currentIdx;

                  let cls = 'bg-slate-100 text-slate-700 hover:bg-slate-200';
                  if (isAnswered) cls = 'bg-blue-600 text-white hover:bg-blue-700';
                  if (isActive) cls = `${cls} ring-2 ring-amber-400 ring-offset-1`;

                  return (
                    <button
                      key={qid}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`relative flex h-10 cursor-pointer items-center justify-center rounded-xl text-xs font-extrabold transition ${cls}`}
                    >
                      {idx + 1}
                      {isFlagged && (
                        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-amber-400 ring-2 ring-white" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded-sm bg-blue-600" /> Đã chọn
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded-sm bg-slate-200" /> Chưa làm
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Gắn cờ
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
                >
                  Nộp bài ngay
                </button>
                <button
                  type="button"
                  onClick={onCancelExam}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-red-50 hover:text-red-700"
                >
                  Hủy bài thi
                </button>
              </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Confirm Submit Modal */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
          onClick={() => setConfirmOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-slate-900">Xác nhận nộp bài thi?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Bạn đã trả lời <strong>{answeredCount}/30 câu</strong>.
              {unansweredCount > 0 && (
                <span className="font-semibold text-amber-700">
                  {' '}
                  Vẫn còn <strong>{unansweredCount} câu chưa chọn đáp án</strong> (sẽ tính là sai).
                </span>
              )}
              {flaggedCount > 0 && (
                <span className="mt-1.5 block text-xs font-semibold text-amber-800">
                  Đã gắn cờ lưu ý: <strong>{flaggedCount} câu</strong> (bạn có thể lọc xem lại sau
                  khi nộp bài).
                </span>
              )}
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tiếp tục làm bài
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  const flaggedIds = activeExam.questionIds.filter((qid) => Boolean(flagged[qid]));
                  onSubmitExam(answers, Math.max(1, elapsedSeconds), flaggedIds);
                }}
                className="cursor-pointer rounded-xl bg-emerald-600 px-5 py-2 text-sm font-extrabold text-white hover:bg-emerald-700"
              >
                Chấm điểm &amp; Xem lời giải
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
