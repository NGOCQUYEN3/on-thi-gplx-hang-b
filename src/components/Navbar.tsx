import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  History,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { AppTab, AuthModalMode, UserAccount } from '../types/gplx';

interface NavbarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  totalQuestions: number;
  wrongCount: number;
  examInProgress?: boolean;
  currentUser: UserAccount | null;
  onOpenAuth: (mode: AuthModalMode) => void;
  onLogout: () => void;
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
  currentUser,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const initial = currentUser?.username.trim().charAt(0).toUpperCase() || 'U';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0f2942] text-white shadow-md">
        <div className="mx-auto flex h-[58px] max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 md:h-[66px] md:gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left transition hover:opacity-95 sm:gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40 sm:h-10 sm:w-10">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight whitespace-nowrap">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-extrabold tracking-tight sm:text-base">
                  Ôn Thi GPLX Hạng B
                </span>
                <span className="hidden rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 ring-1 ring-amber-300/30 xl:inline-block">
                  Chuẩn Bộ Công An
                </span>
              </div>
              <p className="hidden text-[11px] text-slate-300 sm:block">
                Ngân hàng {totalQuestions} câu chính thức Cục CSGT
              </p>
              <p className="text-[10px] text-slate-300 sm:hidden">
                {totalQuestions} câu chuẩn CSGT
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
                  className={`relative flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition lg:gap-2 lg:px-3.5 lg:text-sm ${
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

          {/* Account Button / User Menu */}
          <div className="relative shrink-0" ref={menuRef}>
            {currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex min-h-[38px] cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20 sm:px-3"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-extrabold text-slate-950">
                    {initial}
                  </span>
                  <span className="max-w-[78px] truncate sm:max-w-[110px]">
                    {currentUser.username}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 text-slate-800 shadow-xl animate-fade-in"
                  >
                    <div className="border-b border-slate-100 px-3.5 py-2">
                      <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                        Đang đăng nhập
                      </p>
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {currentUser.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenAuth('change-password');
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <KeyRound className="h-4 w-4 text-blue-600" />
                      Đổi mật khẩu
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Đăng xuất
                    </button>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap text-slate-950 shadow-xs transition hover:bg-amber-300"
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Đăng nhập</span>
                <span className="hidden sm:inline">Đăng nhập / Đăng ký</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Fixed Bottom Tab Bar on Mobile for effortless thumb navigation */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 shadow-[0_-4px_20px_rgba(15,41,66,0.08)] backdrop-blur-md md:hidden"
        aria-label="Điều hướng di động"
      >
        <div className="mx-auto flex max-w-md items-center justify-around gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex min-h-[48px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-bold transition ${
                  active
                    ? 'bg-[#0f2942]/10 text-[#0f2942]'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : ''}`} />
                  {item.id === 'exam' && examInProgress && (
                    <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                  {item.id === 'history' && wrongCount > 0 && (
                    <span className="absolute -top-1.5 -right-3 rounded-full bg-red-600 px-1 text-[9px] leading-tight font-extrabold text-white">
                      {wrongCount > 99 ? '99+' : wrongCount}
                    </span>
                  )}
                </div>
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
