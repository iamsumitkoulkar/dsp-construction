import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Share2,
  FileDown,
  MessageCircle,
  Printer,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarOff,
} from 'lucide-react';
import type { AdvanceRecord, AttendanceRecord, Labor } from '../types';
import { useSettings } from '../contexts/SettingsContext';
import { supabase } from '../lib/supabase';
import {
  computeMonthlySummary,
  computeRangeSummary,
  formatCurrency,
  formatDayCount,
  formatDisplayDate,
  formatWeekRangeLabel,
  getMonthDateRange,
  getWeekDates,
  getWeekEndSunday,
  getWeekStartMonday,
  parseISODate,
} from '../lib/calculations';
import { getMonthName, getShortWeekday } from '../lib/i18n';
import { buildWhatsAppReportUrl, shareOrDownloadPdf } from '../lib/pdf';
import { DspLogo } from './DspLogo';
import { MonthSwitcher } from './MonthSwitcher';
import { WeekSwitcher } from './WeekSwitcher';

interface ReportScreenProps {
  labor: Labor;
  year: number;
  monthIndex: number;
  onMonthChange: (year: number, monthIndex: number) => void;
  initialWeekStart?: string;
  onBack?: () => void;
  onToast?: (type: 'success' | 'error', text: string) => void;
}

export const ReportScreen: React.FC<ReportScreenProps> = ({
  labor,
  year,
  monthIndex,
  onMonthChange,
  initialWeekStart,
  onBack,
  onToast,
}) => {
  const { settings, t } = useSettings();
  const [mode, setMode] = useState<'weekly' | 'monthly'>('weekly');
  const [weekStart, setWeekStart] = useState<string>(
    () => initialWeekStart || getWeekStartMonday(new Date())
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Fetch exact date range (handles cross-month weeks cleanly, e.g. 28 Dec - 3 Jan)
  useEffect(() => {
    let active = true;
    const fetchRange = async () => {
      setLoading(true);
      try {
        const range =
          mode === 'weekly'
            ? { start: weekStart, end: getWeekEndSunday(weekStart) }
            : getMonthDateRange(year, monthIndex);

        const [attRes, advRes] = await Promise.all([
          supabase
            .from('attendance')
            .select('*')
            .eq('labor_id', labor.id)
            .gte('date', range.start)
            .lte('date', range.end)
            .order('date', { ascending: true }),
          supabase
            .from('advances')
            .select('*')
            .eq('labor_id', labor.id)
            .gte('date', range.start)
            .lte('date', range.end)
            .order('date', { ascending: true }),
        ]);

        if (!active) return;
        if (attRes.error) {
          onToast?.('error', attRes.error.message);
        } else {
          setAttendance((attRes.data || []) as AttendanceRecord[]);
        }
        if (advRes.error) {
          onToast?.('error', advRes.error.message);
        } else {
          setAdvances((advRes.data || []) as AdvanceRecord[]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchRange();
    return () => {
      active = false;
    };
  }, [labor.id, mode, weekStart, year, monthIndex, onToast]);

  const summary = useMemo(
    () =>
      mode === 'weekly'
        ? computeRangeSummary(labor, attendance, advances)
        : computeMonthlySummary(labor, attendance, advances, year, monthIndex),
    [mode, labor, attendance, advances, year, monthIndex]
  );

  const detailRows = useMemo(() => {
    const attByDate = new Map<string, AttendanceRecord>();
    for (const r of attendance) attByDate.set(r.date, r);
    const advByDate = new Map<string, number>();
    for (const a of advances) {
      advByDate.set(a.date, (advByDate.get(a.date) || 0) + Number(a.amount || 0));
    }
    const allDates =
      mode === 'weekly'
        ? getWeekDates(weekStart)
        : Array.from(new Set([...attByDate.keys(), ...advByDate.keys()])).sort();

    return allDates.map((date) => ({
      date,
      rec: attByDate.get(date) || null,
      advance: advByDate.get(date) || 0,
    }));
  }, [mode, weekStart, attendance, advances]);

  const periodLabel =
    mode === 'weekly'
      ? formatWeekRangeLabel(weekStart, settings.language, { includeYear: true, padDay: true })
      : `${getMonthName(monthIndex, settings.language)} ${year}`;

  const businessName = settings.businessName || t.appName;

  const handleGeneratePdf = async () => {
    setGenerating(true);
    try {
      const result = await shareOrDownloadPdf({
        businessName,
        labor,
        mode,
        year,
        monthIndex,
        weekStart,
        summary,
        attendance,
        advances,
      });
      if (result === 'downloaded') {
        onToast?.('success', 'PDF report downloaded!');
      }
    } catch (err) {
      onToast?.('error', err instanceof Error ? err.message : 'Could not generate PDF');
    } finally {
      setGenerating(false);
    }
  };

  const whatsappUrl = buildWhatsAppReportUrl({
    businessName,
    labor,
    mode,
    year,
    monthIndex,
    weekStart,
    summary,
    currency: settings.currency,
  });

  const statusBadgeClass = (status: string) => {
    if (status === 'A') return 'bg-red-100 text-absent';
    if (status === 'OT') return 'bg-orange-100 text-overtime';
    if (status === 'Off' || status === 'PL') return 'bg-purple-100 text-weekoff';
    return 'bg-emerald-100 text-present';
  };

  return (
    <div className="min-h-screen bg-gray-100 pb-36">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top no-print">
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
            <h1 className="text-base font-extrabold truncate">
              {labor.name} - {t.report}
            </h1>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 transition"
              title={t.printReport}
              aria-label={t.printReport}
            >
              <Printer className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={handleGeneratePdf}
              disabled={generating || loading}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/15 transition disabled:opacity-50"
              title={t.generateSharePdf}
              aria-label={t.generateSharePdf}
            >
              <Share2 className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 space-y-3.5 print-area">
        {/* Weekly | Monthly Toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 shadow-card border border-gray-100 no-print">
          <button
            type="button"
            onClick={() => setMode('weekly')}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              mode === 'weekly'
                ? 'bg-brand text-white shadow-sm'
                : 'text-slate-600 hover:bg-gray-50'
            }`}
          >
            {t.weekly} ({t.monToSun})
          </button>
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              mode === 'monthly'
                ? 'bg-brand text-white shadow-sm'
                : 'text-slate-600 hover:bg-gray-50'
            }`}
          >
            {t.monthlyTab}
          </button>
        </div>

        {/* Period Switcher */}
        <div className="no-print">
          {mode === 'weekly' ? (
            <WeekSwitcher weekStart={weekStart} onChange={setWeekStart} />
          ) : (
            <MonthSwitcher year={year} monthIndex={monthIndex} onChange={onMonthChange} />
          )}
        </div>

        {/* DSP Construction - Labor Report Card */}
        <section className="rounded-2xl bg-white p-4 shadow-card border border-gray-100">
          <div className="flex items-center gap-3 pb-3.5 border-b border-gray-100">
            <DspLogo size={42} className="rounded-xl shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-brand leading-tight">
                {businessName} - {mode === 'weekly' ? t.weeklyReport : t.laborReport}
              </h2>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                {mode === 'weekly' ? `${t.weeklyReport}: ${periodLabel}` : periodLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-3.5 text-xs">
            <div>
              <p className="text-slate-400 font-medium">{t.name}</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5 truncate">{labor.name}</p>
            </div>
            <div>
              <p className="text-slate-400 font-medium">{t.phone}</p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {labor.phone || t.noPhone}
              </p>
            </div>
            <div>
              <p className="text-slate-400 font-medium">{t.salary}</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {formatCurrency(Number(labor.salary_amount), settings.currency)} /{' '}
                {labor.salary_type === 'monthly' ? t.perMonth : t.perDay}
              </p>
            </div>
            <div>
              <p className="text-slate-400 font-medium">{t.otRate}</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {formatCurrency(Number(labor.ot_rate), settings.currency)} / {t.perHour}
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : (
          <>
            {/* Attendance Summary Row */}
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 px-1">
                {t.attendanceSummary}
              </h3>
              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
                  <CheckCircle2 className="mx-auto mb-1 h-4 w-4 text-present" />
                  <p className="text-base font-extrabold text-present">
                    {formatDayCount(summary.presentDays)}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500 truncate">{t.present}</p>
                </div>
                <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
                  <XCircle className="mx-auto mb-1 h-4 w-4 text-absent" />
                  <p className="text-base font-extrabold text-absent">{summary.absentDays}</p>
                  <p className="text-[10px] font-semibold text-slate-500 truncate">{t.absent}</p>
                </div>
                <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
                  <Clock className="mx-auto mb-1 h-4 w-4 text-overtime" />
                  <p className="text-base font-extrabold text-overtime">
                    {formatDayCount(summary.otHours)}h
                  </p>
                  <p className="text-[10px] font-semibold text-slate-500 truncate">{t.overtime}</p>
                </div>
                <div className="rounded-xl bg-white p-2.5 text-center shadow-card border border-gray-100">
                  <CalendarOff className="mx-auto mb-1 h-4 w-4 text-weekoff" />
                  <p className="text-base font-extrabold text-weekoff">{summary.weekOffDays}</p>
                  <p className="text-[10px] font-semibold text-slate-500 truncate">{t.weekOff}</p>
                </div>
              </div>
            </section>

            {/* Payment Summary Card */}
            <section className="rounded-2xl bg-white overflow-hidden shadow-card border border-gray-100">
              <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t.paymentSummary}
                </h3>
              </div>
              <div className="divide-y divide-gray-100 text-sm">
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-slate-600">{t.basicEarnings}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(summary.basicEarnings, settings.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="text-slate-600">{t.overtimeEarnings}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(summary.overtimeEarnings, settings.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 bg-gray-50/60">
                  <span className="font-bold text-slate-900">{t.totalEarnings}</span>
                  <span className="font-extrabold text-slate-900 tabular-nums">
                    {formatCurrency(summary.totalEarnings, settings.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3">
                  <span className="font-medium text-absent">{t.advancePayments}</span>
                  <span className="font-bold text-absent tabular-nums">
                    - {formatCurrency(summary.totalAdvance, settings.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5 bg-blue-50">
                  <span className="text-base font-extrabold text-brand">{t.netPayment}</span>
                  <span className="text-lg font-extrabold text-brand tabular-nums">
                    {formatCurrency(summary.netPayment, settings.currency)}
                  </span>
                </div>
              </div>
            </section>

            {/* Attendance Details Table */}
            <section className="rounded-2xl bg-white overflow-hidden shadow-card border border-gray-100">
              <div className="flex items-center justify-between bg-gray-50 px-4 py-2.5 border-b border-gray-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {t.attendanceDetails}
                </h3>
                {mode === 'weekly' && (
                  <span className="text-[11px] font-semibold text-slate-400">{t.monToSun}</span>
                )}
              </div>
              {detailRows.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-slate-500">
                  {t.noAttendanceInMonth}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-gray-100 bg-gray-50/50 text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">{t.date}</th>
                        <th className="px-2 py-2.5 text-center">{t.status}</th>
                        <th className="px-2 py-2.5 text-center">{t.otHrs}</th>
                        <th className="px-4 py-2.5 text-right">{t.advance}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {detailRows.map(({ date, rec, advance }) => {
                        const weekdayIdx = parseISODate(date).getDay();
                        const isSunday = weekdayIdx === 0;
                        return (
                          <tr key={date} className={isSunday && mode === 'weekly' ? 'bg-slate-50/70' : ''}>
                            <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                              {formatDisplayDate(date, settings.language)}
                              {mode === 'weekly' && (
                                <span
                                  className={`ml-1.5 text-[11px] font-semibold ${
                                    isSunday ? 'text-red-500' : 'text-slate-400'
                                  }`}
                                >
                                  ({getShortWeekday(weekdayIdx, settings.language)})
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              {rec ? (
                                <span
                                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-extrabold ${statusBadgeClass(
                                    rec.status
                                  )}`}
                                >
                                  {rec.status}
                                  {rec.approval_status === 'pending' ? '*' : ''}
                                </span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>
                            <td className="px-2 py-2.5 text-center font-semibold text-overtime tabular-nums">
                              {rec && Number(rec.ot_hours) > 0
                                ? `${formatDayCount(Number(rec.ot_hours))}h`
                                : '-'}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                                advance > 0 ? 'text-absent' : 'text-slate-400'
                              }`}
                            >
                              {advance > 0
                                ? formatCurrency(advance, settings.currency)
                                : `${settings.currency}0`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* Secondary Share Options (WhatsApp & Print) */}
        <div className="grid grid-cols-2 gap-2.5 no-print">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{t.shareWhatsApp}</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-gray-50 transition"
          >
            <Printer className="h-4 w-4" />
            <span>{t.printReport}</span>
          </button>
        </div>
      </main>

      {/* Sticky Bottom Generate & Share PDF Button */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 backdrop-blur px-4 py-3 safe-bottom no-print">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            disabled={generating || loading}
            onClick={handleGeneratePdf}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3.5 text-sm font-extrabold text-white shadow-fab hover:bg-brand-dark active:scale-[0.99] disabled:opacity-60 transition"
          >
            {generating ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <FileDown className="h-4.5 w-4.5" />
            )}
            <span>{generating ? t.generatingPdf : t.generateSharePdf}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
