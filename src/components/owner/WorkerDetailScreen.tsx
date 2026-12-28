import React, { useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  FileText,
  Plus,
  Edit3,
} from 'lucide-react';
import type { AdvanceRecord, AttendanceRecord, AttendanceStatus, Labor } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import {
  computeMonthlySummary,
  formatCurrency,
  formatDateISO,
  formatDayCount,
  formatOtDuration,
  getTodayISO,
  isOffFamily,
  isPresentFamily,
} from '../../lib/calculations';
import { getShortWeekday } from '../../lib/i18n';
import { MonthSwitcher } from '../MonthSwitcher';

interface WorkerDetailScreenProps {
  labor: Labor;
  year: number;
  monthIndex: number;
  onMonthChange: (year: number, monthIndex: number) => void;
  attendance: AttendanceRecord[];
  advances: AdvanceRecord[];
  readOnly?: boolean;
  hideHeader?: boolean;
  onBack?: () => void;
  onEditLabor?: () => void;
  onOpenReport: () => void;
  onQuickMark?: (date: string, status: AttendanceStatus) => void;
  onOpenMarkSheet?: (date: string, mode: 'present' | 'ot' | 'off') => void;
  onOpenAdvance?: (date: string) => void;
  topSlot?: React.ReactNode;
}

export const WorkerDetailScreen: React.FC<WorkerDetailScreenProps> = ({
  labor,
  year,
  monthIndex,
  onMonthChange,
  attendance,
  advances,
  readOnly = false,
  hideHeader = false,
  onBack,
  onEditLabor,
  onOpenReport,
  onQuickMark,
  onOpenMarkSheet,
  onOpenAdvance,
  topSlot,
}) => {
  const { settings, t } = useSettings();
  const todayISO = getTodayISO();

  const summary = useMemo(
    () => computeMonthlySummary(labor, attendance, advances, year, monthIndex),
    [labor, attendance, advances, year, monthIndex]
  );

  const attendanceByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) map.set(r.date, r);
    return map;
  }, [attendance]);

  const advanceByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of advances) {
      map.set(a.date, (map.get(a.date) || 0) + Number(a.amount || 0));
    }
    return map;
  }, [advances]);

  const days = useMemo(() => {
    const count = new Date(year, monthIndex + 1, 0).getDate();
    return Array.from({ length: count }, (_, idx) => {
      const day = idx + 1;
      const dateStr = formatDateISO(year, monthIndex, day);
      const weekday = new Date(year, monthIndex, day).getDay();
      return { day, dateStr, weekday };
    });
  }, [year, monthIndex]);

  const salarySubtitle = `${labor.phone || t.noPhone} • ${formatCurrency(
    Number(labor.salary_amount),
    settings.currency
  )}/${labor.salary_type === 'monthly' ? t.perMonth : t.perDay}`;

  return (
    <div className={hideHeader ? '' : 'min-h-screen bg-gray-100 pb-nav'}>
      {!hideHeader && (
        <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-3">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-white/15 active:scale-95 transition"
                  aria-label={t.back}
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <div className="min-w-0">
                <h1 className="text-base font-extrabold leading-tight truncate">{labor.name}</h1>
                <p className="text-[11px] font-medium text-blue-100 truncate">{salarySubtitle}</p>
              </div>
            </div>
            {!readOnly && onEditLabor && (
              <button
                type="button"
                onClick={onEditLabor}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold transition"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{t.edit}</span>
              </button>
            )}
          </div>
        </header>
      )}

      <main className={`mx-auto max-w-2xl space-y-3.5 ${hideHeader ? '' : 'px-4 pt-4'}`}>
        {topSlot}

        {/* 4 Summary Cards in a single row */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
            <CheckCircle2 className="mx-auto mb-1 h-4 w-4 text-present" />
            <p className="text-base font-extrabold text-slate-900 leading-tight">
              {formatDayCount(summary.presentDays)}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
              {t.present}
            </p>
          </div>
          <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
            <XCircle className="mx-auto mb-1 h-4 w-4 text-absent" />
            <p className="text-base font-extrabold text-slate-900 leading-tight">
              {summary.absentDays}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
              {t.absent}
            </p>
          </div>
          <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
            <Clock className="mx-auto mb-1 h-4 w-4 text-overtime" />
            <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight mt-0.5">
              {formatOtDuration(summary.otHours)}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
              {t.overtime}
            </p>
          </div>
          <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
            <IndianRupee className="mx-auto mb-1 h-4 w-4 text-brand" />
            <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight mt-0.5 truncate">
              {formatCurrency(summary.totalAdvance, settings.currency)}
            </p>
            <p className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
              {t.advance}
            </p>
          </div>
        </div>

        {/* Month Switcher */}
        <MonthSwitcher year={year} monthIndex={monthIndex} onChange={onMonthChange} />

        {/* Full-width Open Report Button */}
        <button
          type="button"
          onClick={onOpenReport}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark active:scale-[0.99] transition"
        >
          <FileText className="h-4.5 w-4.5" />
          <span>{t.openReport}</span>
        </button>

        {readOnly && (
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide pt-1">
            {t.readOnlyRegister}
          </p>
        )}

        {/* Date-wise Attendance List */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-card border border-gray-100">
          {/* Table Header */}
          <div className="grid grid-cols-[64px_1fr_92px] items-center border-b border-gray-100 bg-gray-50 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <div>{t.date}</div>
            <div className="text-center">{t.attendance}</div>
            <div className="text-right">{t.advance}</div>
          </div>

          {/* Rows */}
          <div className="divide-y divide-gray-100">
            {days.map(({ day, dateStr, weekday }) => {
              const rec = attendanceByDate.get(dateStr);
              const advTotal = advanceByDate.get(dateStr) || 0;
              const isToday = dateStr === todayISO;
              const isSunday = weekday === 0;
              const isPending = rec?.approval_status === 'pending';

              const pActive = isPresentFamily(rec?.status);
              const aActive = rec?.status === 'A';
              const otActive = rec?.status === 'OT' || Number(rec?.ot_hours || 0) > 0;
              const offActive = isOffFamily(rec?.status);

              const pLabel =
                rec?.status && ['½', 'P+½', 'P+P'].includes(rec.status) ? rec.status : 'P';
              const offLabel = rec?.status === 'PL' ? 'PL' : 'Off';

              return (
                <div
                  key={dateStr}
                  className={`grid grid-cols-[64px_1fr_92px] items-center px-3 py-2.5 ${
                    isToday ? 'bg-blue-50/60' : isSunday ? 'bg-slate-50/50' : ''
                  }`}
                >
                  {/* Date column */}
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => !readOnly && onOpenMarkSheet?.(dateStr, 'present')}
                    className={`flex flex-col items-start text-left ${
                      readOnly ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-sm font-extrabold leading-none ${
                          isToday
                            ? 'text-brand'
                            : isSunday
                              ? 'text-red-500'
                              : 'text-slate-800'
                        }`}
                      >
                        {day}
                      </span>
                      {isToday && (
                        <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                      )}
                    </div>
                    <span
                      className={`mt-1 text-[11px] font-medium leading-none ${
                        isSunday ? 'text-red-400' : 'text-slate-400'
                      }`}
                    >
                      {getShortWeekday(weekday, settings.language)}
                    </span>
                    {isPending && (
                      <span className="mt-1 rounded bg-amber-100 px-1 py-0.5 text-[8.5px] font-bold text-amber-800 leading-none">
                        Pending
                      </span>
                    )}
                  </button>

                  {/* Attendance 4 quick-tap circular buttons */}
                  <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => !readOnly && onOpenMarkSheet?.(dateStr, 'present')}
                      className={`flex h-9 min-w-[36px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold border transition ${
                        pActive
                          ? 'border-present bg-present text-white shadow-sm'
                          : 'border-gray-200 bg-white text-slate-600'
                      } ${!readOnly ? 'active:scale-90 hover:border-present' : 'cursor-default'}`}
                    >
                      {pLabel}
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => !readOnly && onQuickMark?.(dateStr, 'A')}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-extrabold border transition ${
                        aActive
                          ? 'border-absent bg-absent text-white shadow-sm'
                          : 'border-gray-200 bg-white text-slate-600'
                      } ${!readOnly ? 'active:scale-90 hover:border-absent' : 'cursor-default'}`}
                    >
                      A
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => !readOnly && onOpenMarkSheet?.(dateStr, 'ot')}
                      className={`flex h-9 min-w-[36px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold border transition ${
                        otActive
                          ? 'border-overtime bg-overtime text-white shadow-sm'
                          : 'border-gray-200 bg-white text-slate-600'
                      } ${!readOnly ? 'active:scale-90 hover:border-overtime' : 'cursor-default'}`}
                      title={rec && Number(rec.ot_hours) > 0 ? `${rec.ot_hours}h OT` : 'OT'}
                    >
                      {rec && Number(rec.ot_hours) > 0 ? `${formatDayCount(Number(rec.ot_hours))}h` : 'OT'}
                    </button>

                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => !readOnly && onQuickMark?.(dateStr, 'Off')}
                      className={`flex h-9 min-w-[36px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold border transition ${
                        offActive
                          ? 'border-weekoff bg-weekoff text-white shadow-sm'
                          : 'border-gray-200 bg-white text-slate-600'
                      } ${!readOnly ? 'active:scale-90 hover:border-weekoff' : 'cursor-default'}`}
                    >
                      {offLabel}
                    </button>
                  </div>

                  {/* Advance column */}
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        advTotal > 0 ? 'text-brand' : 'text-slate-400'
                      }`}
                    >
                      {advTotal > 0
                        ? formatCurrency(advTotal, settings.currency, 0)
                        : `${settings.currency}0.00`}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => onOpenAdvance?.(dateStr)}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-brand hover:bg-brand hover:text-white active:scale-90 transition"
                        aria-label={t.addAdvance}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};
