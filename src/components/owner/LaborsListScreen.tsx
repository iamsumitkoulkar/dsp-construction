import React, { useMemo, useState } from 'react';
import {
  Phone,
  MoreVertical,
  Plus,
  Bell,
  Search,
  Edit3,
  Trash2,
  FileText,
  KeyRound,
  Users,
  LogOut,
  ChevronRight,
  ChevronLeft,
  CalendarRange,
} from 'lucide-react';
import type { Labor, PendingApprovalItem } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import {
  addDaysISO,
  formatCurrency,
  formatWeekRangeLabel,
  getAvatarColor,
  getInitials,
} from '../../lib/calculations';
import { formatTemplate } from '../../lib/i18n';
import { DspLogo } from '../DspLogo';

export interface WeeklyPayoutSummary {
  weekStart: string;
  totalEarnings: number;
  totalAdvance: number;
  netPayable: number;
  loading: boolean;
}

interface LaborsListScreenProps {
  labors: Labor[];
  pendingItems: PendingApprovalItem[];
  weeklySummary: WeeklyPayoutSummary;
  onChangeSummaryWeek: (weekStart: string) => void;
  onOpenBreakdown: () => void;
  loading: boolean;
  onSelectLabor: (labor: Labor) => void;
  onOpenReport: (labor: Labor) => void;
  onAddLabor: () => void;
  onEditLabor: (labor: Labor) => void;
  onDeleteLabor: (labor: Labor) => void;
  onManagePin: (labor: Labor) => void;
  onOpenPending: () => void;
  onSignOut: () => void;
}

export const LaborsListScreen: React.FC<LaborsListScreenProps> = ({
  labors,
  pendingItems,
  weeklySummary,
  onChangeSummaryWeek,
  onOpenBreakdown,
  loading,
  onSelectLabor,
  onOpenReport,
  onAddLabor,
  onEditLabor,
  onDeleteLabor,
  onManagePin,
  onOpenPending,
  onSignOut,
}) => {
  const { settings, t } = useSettings();
  const [search, setSearch] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return labors;
    return labors.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.phone || '').toLowerCase().includes(q)
    );
  }, [labors, search]);

  return (
    <div className="min-h-screen bg-gray-100 pb-nav">
      {/* Royal Blue Top App Bar */}
      <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <DspLogo size={38} className="rounded-xl shrink-0 shadow-sm" />
            <div className="min-w-0">
              <h1 className="text-[17px] font-extrabold leading-tight truncate">
                {settings.businessName || t.appName}
              </h1>
              <p className="text-xs font-medium text-blue-100 leading-tight">
                {t.labors} • {labors.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition shrink-0"
            title={t.signOut}
            aria-label={t.signOut}
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 space-y-3.5">
        {/* Pending Approvals Banner */}
        {pendingItems.length > 0 && (
          <button
            type="button"
            onClick={onOpenPending}
            className="flex w-full items-center justify-between rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3.5 text-left shadow-card active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm">
                <Bell className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white border-2 border-white">
                  {pendingItems.length}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-amber-950 truncate">
                  {formatTemplate(
                    pendingItems.length === 1
                      ? t.pendingApprovalBanner
                      : t.pendingApprovalBannerPlural,
                    { count: pendingItems.length }
                  )}
                </p>
                <p className="text-xs font-medium text-amber-700">{t.tapToReview}</p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-amber-700 shrink-0" />
          </button>
        )}

        {/* Weekly Summary (Sunday Payout Mon–Sun) Card — Clickable for Breakdown */}
        {labors.length > 0 && (
          <section
            role="button"
            tabIndex={0}
            onClick={onOpenBreakdown}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenBreakdown();
              }
            }}
            className="w-full cursor-pointer rounded-2xl bg-gradient-to-br from-brand to-blue-800 p-4 text-left text-white shadow-md hover:from-blue-600 hover:to-blue-900 active:scale-[0.99] transition"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <CalendarRange className="h-4 w-4 text-amber-300" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-blue-100 leading-tight">
                    {t.weeklySummary}
                  </h2>
                  <p className="text-[11px] font-medium text-blue-200 leading-tight">
                    {t.sundayPayout}
                  </p>
                </div>
              </div>
              <div
                className="flex items-center gap-1 rounded-full bg-white/15 px-1.5 py-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSummaryWeek(addDaysISO(weeklySummary.weekStart, -7));
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/20 active:scale-95 transition"
                  aria-label="Previous Week"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-[11px] font-bold px-1 whitespace-nowrap">
                  {formatWeekRangeLabel(weeklySummary.weekStart, settings.language)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSummaryWeek(addDaysISO(weeklySummary.weekStart, 7));
                  }}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/20 active:scale-95 transition"
                  aria-label="Next Week"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3 pt-1">
              <div>
                <p className="text-[11px] font-medium text-blue-100">{t.netPayableAll}</p>
                <p className="text-2xl font-extrabold tracking-tight tabular-nums leading-tight mt-0.5">
                  {weeklySummary.loading
                    ? '—'
                    : formatCurrency(weeklySummary.netPayable, settings.currency)}
                </p>
              </div>
              <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-blue-50 whitespace-nowrap">
                {formatTemplate(t.workersCount, { count: labors.length })}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-2.5 text-xs">
              <div>
                <p className="text-[10px] font-medium text-blue-200">{t.totalEarnings}</p>
                <p className="font-bold tabular-nums">
                  {weeklySummary.loading
                    ? '—'
                    : formatCurrency(weeklySummary.totalEarnings, settings.currency)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-medium text-blue-200">{t.advancePayments}</p>
                <p className="font-bold text-amber-200 tabular-nums">
                  {weeklySummary.loading
                    ? '—'
                    : `- ${formatCurrency(weeklySummary.totalAdvance, settings.currency)}`}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex justify-end">
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-blue-50 hover:bg-white/25 transition">
                <span>{t.viewBreakdown}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </section>
        )}

        {/* Search Bar */}
        {labors.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.search}
              className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 shadow-card focus:border-brand focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        )}

        {/* Workers List */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-white shadow-card" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-12 text-center shadow-card border border-gray-100">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 text-brand">
              <Users className="h-7 w-7" />
            </div>
            <p className="text-base font-bold text-slate-800">{t.noLaborsYet}</p>
            <p className="mt-1 text-xs text-slate-500 max-w-xs">{t.noLaborsDesc}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((labor) => {
              const isMenuOpen = openMenuId === labor.id;
              const pendingForWorker = pendingItems.some((p) => p.labor_id === labor.id);
              return (
                <div
                  key={labor.id}
                  className="relative rounded-2xl bg-white shadow-card border border-gray-100 transition hover:border-blue-200"
                >
                  <div className="flex items-center px-3.5 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectLabor(labor)}
                      className="flex flex-1 items-center gap-3.5 min-w-0 text-left"
                    >
                      <div
                        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-extrabold text-white shadow-sm ${getAvatarColor(
                          labor.id
                        )}`}
                      >
                        {getInitials(labor.name)}
                        {pendingForWorker && (
                          <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-amber-400 border-2 border-white" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-[15px] font-bold text-slate-900 truncate">
                            {labor.name}
                          </p>
                          {pendingForWorker && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 shrink-0">
                              {t.pendingApproval}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {labor.phone || t.noPhone}
                          </span>
                          <span className="font-semibold text-brand">
                            {formatCurrency(Number(labor.salary_amount), settings.currency)}/
                            {labor.salary_type === 'monthly' ? t.perMonth : t.perDay}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* 3-dot Menu Trigger */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(isMenuOpen ? null : labor.id);
                      }}
                      className="ml-2 flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-gray-100 hover:text-slate-700 transition"
                      aria-label="More options"
                    >
                      <MoreVertical className="h-5 w-5" />
                    </button>
                  </div>

                  {/* Dropdown Menu */}
                  {isMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setOpenMenuId(null)}
                      />
                      <div className="absolute right-3 top-12 z-30 w-48 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl animate-fade-scale">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onOpenReport(labor);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-brand"
                        >
                          <FileText className="h-4 w-4" />
                          <span>{t.viewReport}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onEditLabor(labor);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-brand"
                        >
                          <Edit3 className="h-4 w-4" />
                          <span>{t.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onManagePin(labor);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-brand"
                        >
                          <KeyRound className="h-4 w-4" />
                          <span>{t.managePinLogin}</span>
                        </button>
                        <div className="h-px bg-gray-100" />
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuId(null);
                            onDeleteLabor(labor);
                          }}
                          className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>{t.delete}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Add Labor Button */}
      <button
        type="button"
        onClick={onAddLabor}
        className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex items-center gap-2 rounded-full bg-brand px-5 py-3.5 text-sm font-bold text-white shadow-fab hover:bg-brand-dark active:scale-95 transition"
      >
        <Plus className="h-5 w-5" />
        <span>{t.addLabor}</span>
      </button>
    </div>
  );
};
