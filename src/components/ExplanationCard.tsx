import { AlertTriangle, BookOpenCheck, CheckCircle2, Lightbulb } from 'lucide-react';
import type { QuestionExplanation } from '../types/gplx';

interface ExplanationCardProps {
  explanation: QuestionExplanation;
  isCritical?: boolean;
  isCorrectAnswer?: boolean;
  compact?: boolean;
}

export function ExplanationCard({
  explanation,
  isCritical = false,
  isCorrectAnswer,
  compact = false,
}: ExplanationCardProps) {
  const borderClass =
    isCorrectAnswer === false
      ? 'border-red-200 bg-red-50/60'
      : isCritical
        ? 'border-amber-200 bg-amber-50/50'
        : 'border-emerald-200 bg-emerald-50/50';

  const headerColor =
    isCorrectAnswer === false
      ? 'text-red-800'
      : isCritical
        ? 'text-amber-900'
        : 'text-emerald-900';

  return (
    <div
      className={`rounded-2xl border ${borderClass} ${compact ? 'p-3.5' : 'p-4 sm:p-5'} animate-fade-in`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className={`flex items-center gap-2 text-sm font-bold ${headerColor}`}>
          {isCorrectAnswer === false ? (
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-red-600" />
          ) : (
            <BookOpenCheck className="h-4.5 w-4.5 shrink-0 text-emerald-700" />
          )}
          <span>Giải thích chi tiết &amp; Căn cứ quy định</span>
        </div>
        {isCritical && (
          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase">
            <AlertTriangle className="h-3 w-3" />
            Câu điểm liệt
          </span>
        )}
      </div>

      {/* Summary */}
      <div className="mb-3 rounded-xl border border-white/80 bg-white/90 px-3.5 py-2.5 shadow-2xs">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
          <div>
            <p className="text-[11px] font-bold tracking-wider text-blue-800 uppercase">
              Kết luận cốt lõi
            </p>
            <p className="mt-0.5 text-sm leading-relaxed font-medium text-slate-800">
              {explanation.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Detailed Analysis */}
      <div className="mb-3 px-0.5">
        <p className="mb-1 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          Phân tích chi tiết
        </p>
        <div className="space-y-1.5 text-sm leading-relaxed whitespace-pre-line text-slate-700">
          {explanation.detail}
        </div>
      </div>

      {/* Memory Tip */}
      {explanation.tip && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50 px-3.5 py-2.5">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="text-sm leading-relaxed text-amber-950">
            <span className="font-bold text-amber-800">Mẹo ghi nhớ nhanh: </span>
            {explanation.tip}
          </div>
        </div>
      )}
    </div>
  );
}
