import { BookOpen, ClipboardCheck, History, LayoutDashboard, ShieldCheck } from 'lucide-react';
import type { AppTab } from '../types/gplx';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalQuestions: number;
  wrongCount: number;
  examInProgress?: boolean;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Tổng quan', shortLabel: 'Trang chủ', icon: LayoutDashboard },
  { id: 'topics', label: 'Ôn theo chủ đề', shortLabel: 'Chủ đề', icon: BookOpen },
  { id: 'exam', label: 'Thi thử chuẩn BCA', shortLabel: 'Thi thử', icon: ClipboardCheck },
  { id: 'history', label: 'Lịch sử & Câu sai', shortLabel: 'Lịch sử', icon: History },
];

export function Navbar({
  activeTab,
  onSelectTab,
  totalQuestions,
  wrongCount,
  examInProgress = false,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#0f2942] text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('dashboard')}
          className="flex cursor-pointer items-center gap-3 text-left transition hover:opacity-95"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
            <ShieldCheck className="h-5.5 w-5.5" />
          </div>
          <div className="leading-tight whitespace-nowrap">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-tight sm:text-base">
                Ôn Thi GPLX Hạng B
              </span>
              <span className="hidden rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-300/30 xl:inline-block">
                Chuẩn Bộ Công An
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              Ngân hàng {totalQuestions} câu chính thức Cục CSGT
            </p>
          </div>
        </button>

        {/* Desktop nav */}
        <nav className="hidden shrink-0 items-center gap-1 md:flex" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition lg:gap-2 lg:px-3.5 lg:text-sm ${
                  active
                    ? 'bg-white text-[#0f2942] shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.id === 'exam' && examInProgress && (
                  <span className="h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0f2942]" />
                )}
                {item.id === 'history' && wrongCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-red-100 text-red-700' : 'bg-red-500/90 text-white'
                    }`}
                  >
                    {wrongCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Mobile bottom-strip nav inside header for simplicity */}
      <nav
        className="flex items-center justify-around border-t border-white/10 bg-[#0b1f33] px-2 py-1.5 md:hidden"
        aria-label="Điều hướng di động"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative flex flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                active ? 'bg-white/15 text-amber-300' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
              {item.id === 'history' && wrongCount > 0 && (
                <span className="absolute top-0.5 right-3 rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {wrongCount > 99 ? '99+' : wrongCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
