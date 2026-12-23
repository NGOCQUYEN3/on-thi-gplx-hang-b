import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  History,
  Repeat2,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { OFFICIAL_HANG_B_SPEC, STUDY_TOPICS } from '../data/topics';
import type {
  AuthModalMode,
  ExamRecord,
  Question,
  QuestionProgress,
  StudyGroupId,
  UserAccount,
} from '../types/gplx';
import { formatDateTimeVi, formatDurationVi } from '../utils/format';

interface DashboardViewProps {
  questions: Question[];
  examHistory: ExamRecord[];
  topicProgress: Record<number, QuestionProgress>;
  nextExamNumber: number;
  blockedPoolCount: number;
  cooldownExamsChecked: number;
  wrongQuestionIds: number[];
  currentUser: UserAccount | null;
  onOpenAuth: (mode: AuthModalMode) => void;
  onStartExam: () => void;
  onOpenTopic: (topicId: StudyGroupId) => void;
  onOpenWrongPool: () => void;
  onOpenHistory: () => void;
  onReviewExam: (exam: ExamRecord) => void;
}

export function DashboardView({
  questions,
  examHistory,
  topicProgress,
  nextExamNumber,
  blockedPoolCount,
  cooldownExamsChecked,
  wrongQuestionIds,
  currentUser,
  onOpenAuth,
  onStartExam,
  onOpenTopic,
  onOpenWrongPool,
  onOpenHistory,
  onReviewExam,
}: DashboardViewProps) {
  const totalQuestions = questions.length;
  const criticalTotal = questions.filter((q) => q.isCritical).length;
  const imageTotal = questions.filter((q) => Boolean(q.image)).length;

  const totalExams = examHistory.length;
  const passedExams = examHistory.filter((e) => e.passed).length;
  const passRate = totalExams > 0 ? Math.round((passedExams / totalExams) * 100) : 0;
  const avgScore =
    totalExams > 0
      ? (examHistory.reduce((acc, e) => acc + e.correctCount, 0) / totalExams).toFixed(1)
      : '—';

  const seenCount = Object.values(topicProgress).filter((p) => p.answeredCount > 0).length;
  const coveragePct = totalQuestions > 0 ? Math.round((seenCount / totalQuestions) * 100) : 0;

  const recentExams = examHistory.slice(0, 5);

  return (
    <div className="space-y-4 sm:space-y-6 animate-fade-in">
      {/* Compact Account Status Strip */}
      {currentUser ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-950">
          <span className="inline-flex items-center gap-2 font-semibold">
            <UserCheck className="h-4 w-4 shrink-0 text-emerald-700" />
            Xin chào, <strong className="text-emerald-900">{currentUser.username}</strong> — tiến độ
            đang được lưu riêng cho tài khoản của bạn.
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-2.5 text-xs text-blue-950">
          <span className="leading-relaxed">
            <strong>Chế độ Khách:</strong> Đăng nhập hoặc đăng ký (mật khẩu tự do, cho phép trùng
            tên) để lưu riêng lịch sử thi của bạn.
          </span>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="flex-1 cursor-pointer rounded-xl bg-[#0f2942] px-3 py-1.5 text-xs font-bold whitespace-nowrap text-white transition hover:bg-[#1a4d80] sm:flex-none"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap text-blue-900 transition hover:bg-blue-100 sm:flex-none"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Đăng ký
            </button>
          </div>
        </div>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f2942] via-[#153b61] to-[#1d4e7f] p-4 text-white shadow-xl sm:rounded-3xl sm:p-8">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative z-10 grid gap-5 sm:gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8">
            <div className="mb-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-white/20 sm:rounded-full sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Dữ liệu gốc từ {OFFICIAL_HANG_B_SPEC.sourceName}</span>
              <a
                href={OFFICIAL_HANG_B_SPEC.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 underline decoration-amber-300/60 underline-offset-2 hover:text-white"
              >
                Nguồn <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <h1 className="text-xl leading-tight font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
              Ôn &amp; Thi Thử Lý Thuyết Lái Xe{' '}
              <span className="text-amber-300">Hạng B</span>
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-200 sm:mt-2.5 sm:text-base">
              Trọn bộ <strong>{totalQuestions} câu hỏi</strong> chuẩn Bộ Công An (gồm{' '}
              <strong>{criticalTotal} câu điểm liệt</strong> &amp;{' '}
              <strong>{imageTotal} câu có hình biển báo/sa hình</strong>), đối chiếu chuẩn xác từ
              Cục CSGT &amp; tài liệu chính thức, tạo đề ngẫu nhiên{' '}
              <strong>không lặp trong {OFFICIAL_HANG_B_SPEC.cooldownExams} đề liên tiếp</strong> và
              giải thích chi tiết từng đáp án.
            </p>

            <div className="mt-4 flex flex-col gap-2.5 sm:mt-5 sm:flex-row sm:flex-wrap sm:gap-3">
              <button
                type="button"
                onClick={onStartExam}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-900/20 transition hover:bg-amber-300 sm:w-auto"
              >
                <ClipboardCheck className="h-4.5 w-4.5" />
                Thi thử Đề #{nextExamNumber} (30 câu)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTopic('diem-liet')}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-red-600/90 px-4 py-3 text-sm font-bold text-white shadow-sm ring-1 ring-red-400/40 transition hover:bg-red-600 sm:w-auto"
              >
                <AlertTriangle className="h-4 w-4" />
                Luyện {criticalTotal} câu điểm liệt
              </button>
              <button
                type="button"
                onClick={() => onOpenTopic('bien-bao')}
                className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/20 sm:w-auto"
              >
                <BookOpen className="h-4 w-4" />
                Ôn theo chủ đề
              </button>
            </div>
          </div>

          {/* Official Spec Card */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-amber-300 uppercase">
                <Award className="h-4 w-4" />
                Quy chuẩn đề thi Hạng B (Bộ Công An)
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <div className="rounded-xl bg-slate-950/25 p-3">
                  <div className="text-[11px] text-slate-300">Số câu / đề</div>
                  <div className="mt-0.5 text-xl font-extrabold text-white">30 câu</div>
                </div>
                <div className="rounded-xl bg-slate-950/25 p-3">
                  <div className="text-[11px] text-slate-300">Thời gian làm bài</div>
                  <div className="mt-0.5 text-xl font-extrabold text-white">20 phút</div>
                </div>
                <div className="rounded-xl bg-slate-950/25 p-3">
                  <div className="text-[11px] text-slate-300">Điểm đạt</div>
                  <div className="mt-0.5 text-xl font-extrabold text-emerald-300">≥ 27/30</div>
                </div>
                <div className="rounded-xl bg-slate-950/25 p-3">
                  <div className="text-[11px] text-slate-300">Điểm liệt</div>
                  <div className="mt-0.5 text-xl font-extrabold text-red-300">0 câu sai</div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-100 ring-1 ring-emerald-400/30">
                <Repeat2 className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  Chống lặp {OFFICIAL_HANG_B_SPEC.cooldownExams} đề đang khóa{' '}
                  <strong>{blockedPoolCount}</strong> câu từ{' '}
                  <strong>{cooldownExamsChecked}</strong> đề gần nhất.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Đề thi đã hoàn thành</span>
            <ClipboardCheck className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">{totalExams}</span>
            <span className="text-xs font-medium text-emerald-600">
              {passedExams} đề đạt
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Tỷ lệ Đạt</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {totalExams > 0 ? `${passRate}%` : '—'}
            </span>
            <span className="text-xs text-slate-500">chuẩn ≥27/30</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Điểm trung bình</span>
            <Target className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900">{avgScore}</span>
            <span className="text-xs text-slate-500">/ 30 điểm</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Độ phủ bộ câu hỏi</span>
            <BookOpen className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">{coveragePct}%</span>
            <span className="text-xs text-slate-500">
              {seenCount}/{totalQuestions} câu
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${coveragePct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Split: Quick Topic Grid + Recent History / Wrong Pool */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Cấu trúc 8 nhóm ôn tập Hạng B
            </h2>
            <button
              type="button"
              onClick={() => onOpenTopic('khai-niem')}
              className="cursor-pointer text-xs font-bold text-blue-700 hover:underline"
            >
              Xem tất cả →
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {STUDY_TOPICS.map((topic) => {
              const pool =
                topic.id === 'diem-liet'
                  ? questions.filter((q) => q.isCritical)
                  : questions.filter((q) => q.topicId === topic.id);
              const practiced = pool.filter(
                (q) => (topicProgress[q.id]?.answeredCount ?? 0) > 0,
              ).length;
              const pct = pool.length > 0 ? Math.round((practiced / pool.length) * 100) : 0;
              const isCritical = topic.id === 'diem-liet';

              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => onOpenTopic(topic.id)}
                  className={`group cursor-pointer rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                    isCritical
                      ? 'border-red-200 bg-gradient-to-br from-red-50 to-white hover:border-red-300'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        isCritical
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {topic.chapterLabel}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {topic.badge}
                    </span>
                  </div>
                  <h3
                    className={`mt-2 text-sm font-bold transition ${
                      isCritical
                        ? 'text-red-900 group-hover:text-red-700'
                        : 'text-slate-900 group-hover:text-blue-700'
                    }`}
                  >
                    {topic.title}
                  </h3>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {practiced}/{pool.length} câu đã luyện
                    </span>
                    <span className="font-bold text-slate-700">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isCritical ? 'bg-red-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right column: Wrong pool CTA + Recent 5 exams */}
        <aside className="space-y-4 lg:col-span-5">
          {wrongQuestionIds.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-2xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                    <AlertTriangle className="h-4.5 w-4.5 text-amber-600" />
                    Kho câu hay làm sai ({wrongQuestionIds.length} câu)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900/80">
                    Tập trung ôn lại các câu bạn đã trả lời sai kèm giải thích chi tiết để tránh mất
                    điểm khi thi thật.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenWrongPool}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                Ôn lại ngay <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <History className="h-4.5 w-4.5 text-blue-700" />5 lần thi gần nhất
              </h2>
              {examHistory.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="cursor-pointer text-xs font-bold text-blue-700 hover:underline"
                >
                  Toàn bộ →
                </button>
              )}
            </div>

            {recentExams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <ClipboardCheck className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-700">
                  Bạn chưa làm đề thi thử nào
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Hệ thống sẽ lưu toàn bộ lịch sử, thống kê câu sai và chống lặp{' '}
                  {OFFICIAL_HANG_B_SPEC.cooldownExams} đề gần nhất.
                </p>
                <button
                  type="button"
                  onClick={onStartExam}
                  className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0f2942] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1a4d80]"
                >
                  Bắt đầu Đề #1
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentExams.map((exam) => (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => onReviewExam(exam)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-blue-200 hover:bg-blue-50/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Đề #{exam.examNumber}
                          {exam.isRetry ? ' (Làm lại)' : ''}
                        </span>
                        {exam.passed ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" /> ĐẠT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            <XCircle className="h-3 w-3" /> TRƯỢT
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        <span>{formatDateTimeVi(exam.timestamp)}</span>
                        <span>•</span>
                        <span>{formatDurationVi(exam.durationSeconds)}</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div
                        className={`text-base font-extrabold ${
                          exam.passed ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {exam.correctCount}/{exam.questionIds.length}
                      </div>
                      <div className="text-[10px] font-semibold text-blue-700">
                        Xem lời giải
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
