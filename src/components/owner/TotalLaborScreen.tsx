import React, { useEffect, useState } from 'react';
import { ClipboardList, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { AttendanceRecord, Labor } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase } from '../../lib/supabase';
import {
  addDaysISO,
  formatDayCount,
  formatDisplayDate,
  getAvatarColor,
  getInitials,
  getTodayISO,
  getWeekEndSunday,
  getWeekStartMonday,
  statusDayWeight,
} from '../../lib/calculations';
import { WeekSwitcher } from '../WeekSwitcher';

interface TotalLaborScreenProps {
  labors: Labor[];
  onSelectLabor: (labor: Labor) => void;
  onToast?: (type: 'success' | 'error', text: string) => void;
}

interface WorkerTally {
  present: number;
  absent: number;
  otHours: number;
  off: number;
  dayStatus?: string | null;
}

export const TotalLaborScreen: React.FC<TotalLaborScreenProps> = ({
  labors,
  onSelectLabor,
  onToast,
}) => {
  const { settings, t } = useSettings();
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [weekStart, setWeekStart] = useState<string>(() => getWeekStartMonday(new Date()));
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayISO());
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      try {
        const start = viewMode === 'week' ? weekStart : selectedDate;
        const end = viewMode === 'week' ? getWeekEndSunday(weekStart) : selectedDate;
        const { data, error } = await supabase
          .from('attendance')
          .select('*')
          .gte('date', start)
          .lte('date', end);

        if (!active) return;
        if (error) {
          onToast?.('error', error.message);
        } else {
          setRecords((data || []) as AttendanceRecord[]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchData();
    return () => {
      active = false;
    };
  }, [viewMode, weekStart, selectedDate, onToast]);

  const tallies = new Map<string, WorkerTally>();
  let totalP = 0;
  let totalA = 0;
  let totalOT = 0;
  let totalOff = 0;

  for (const r of records) {
    const cur = tallies.get(r.labor_id) || { present: 0, absent: 0, otHours: 0, off: 0, dayStatus: null };
    const pW = statusDayWeight(r.status);
    cur.present += pW;
    if (r.status === 'A') cur.absent += 1;
    if (r.status === 'Off' || r.status === 'PL') cur.off += 1;
    cur.otHours += Number(r.ot_hours || 0);
    if (viewMode === 'day') cur.dayStatus = r.status;
    tallies.set(r.labor_id, cur);

    totalP += pW;
    if (r.status === 'A') totalA += 1;
    if (r.status === 'Off' || r.status === 'PL') totalOff += 1;
    totalOT += Number(r.ot_hours || 0);
  }

  return (
    <div className="min-h-screen bg-gray-100 pb-nav">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="text-[17px] font-extrabold leading-tight">
              {settings.businessName || t.appName}
            </h1>
            <p className="text-xs font-medium text-blue-100">
              {t.totalLabor} • {labors.length}
            </p>
          </div>
          <ClipboardList className="h-5 w-5 text-blue-100" />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 space-y-3">
        {/* Week | Day Toggle */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-white p-1 shadow-card border border-gray-100">
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              viewMode === 'week'
                ? 'bg-brand text-white shadow-sm'
                : 'text-slate-600 hover:bg-gray-50'
            }`}
          >
            {t.weekView} ({t.monToSun})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('day')}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              viewMode === 'day'
                ? 'bg-brand text-white shadow-sm'
                : 'text-slate-600 hover:bg-gray-50'
            }`}
          >
            {t.dayView} ({t.today})
          </button>
        </div>

        {/* Date / Week Switcher */}
        {viewMode === 'week' ? (
          <WeekSwitcher weekStart={weekStart} onChange={setWeekStart} />
        ) : (
          <div className="flex items-center justify-between rounded-xl bg-white px-2 py-2 shadow-card border border-gray-100">
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysISO(selectedDate, -1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
              aria-label="Previous Day"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold text-slate-800">
                {formatDisplayDate(selectedDate, settings.language)}
              </span>
              {selectedDate === getTodayISO() && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-brand">
                  {t.today}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(addDaysISO(selectedDate, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-blue-50 hover:text-brand active:scale-95 transition"
              aria-label="Next Day"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Crew-wide Totals Bar */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2 py-2 text-center">
            <p className="text-sm font-extrabold text-present tabular-nums">{formatDayCount(totalP)}</p>
            <p className="text-[10px] font-bold text-emerald-700">P</p>
          </div>
          <div className="rounded-xl bg-red-50 border border-red-200 px-2 py-2 text-center">
            <p className="text-sm font-extrabold text-absent tabular-nums">{totalA}</p>
            <p className="text-[10px] font-bold text-red-700">A</p>
          </div>
          <div className="rounded-xl bg-orange-50 border border-orange-200 px-2 py-2 text-center">
            <p className="text-sm font-extrabold text-overtime tabular-nums">{formatDayCount(totalOT)}h</p>
            <p className="text-[10px] font-bold text-orange-700">OT</p>
          </div>
          <div className="rounded-xl bg-purple-50 border border-purple-200 px-2 py-2 text-center">
            <p className="text-sm font-extrabold text-weekoff tabular-nums">{totalOff}</p>
            <p className="text-[10px] font-bold text-purple-700">Off</p>
          </div>
        </div>

        {/* Compact Single-Line Overview Table */}
        <div className="overflow-hidden rounded-2xl bg-white shadow-card border border-gray-100">
          {/* Header Row */}
          <div className="grid grid-cols-[1fr_46px_42px_50px_44px] items-center gap-1 border-b border-gray-100 bg-gray-50 px-3 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            <div>{t.name}</div>
            <div className="text-center text-present">P</div>
            <div className="text-center text-absent">A</div>
            <div className="text-center text-overtime">OT</div>
            <div className="text-center text-weekoff">Off</div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-brand" />
            </div>
          ) : labors.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">{t.noLaborsYet}</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {labors.map((labor) => {
                const tally = tallies.get(labor.id) || {
                  present: 0,
                  absent: 0,
                  otHours: 0,
                  off: 0,
                  dayStatus: null,
                };
                const pActive = tally.present > 0;
                const aActive = tally.absent > 0;
                const otActive = tally.otHours > 0;
                const offActive = tally.off > 0;

                return (
                  <button
                    key={labor.id}
                    type="button"
                    onClick={() => onSelectLabor(labor)}
                    className="grid w-full grid-cols-[1fr_46px_42px_50px_44px] items-center gap-1 px-3 py-2.5 text-left hover:bg-blue-50/50 active:bg-blue-50 transition"
                  >
                    {/* Worker Name */}
                    <div className="flex items-center gap-2 min-w-0 pr-1">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white ${getAvatarColor(
                          labor.id
                        )}`}
                      >
                        {getInitials(labor.name)}
                      </span>
                      <span className="text-[13px] font-bold text-slate-900 truncate">
                        {labor.name}
                      </span>
                    </div>

                    {/* P Badge */}
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex h-6 min-w-[34px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${
                          pActive
                            ? 'bg-present text-white'
                            : 'bg-gray-100 text-slate-400'
                        }`}
                      >
                        {viewMode === 'day' && tally.dayStatus && ['½', 'P+½', 'P+P'].includes(tally.dayStatus)
                          ? tally.dayStatus
                          : formatDayCount(tally.present)}
                      </span>
                    </div>

                    {/* A Badge */}
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex h-6 min-w-[30px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${
                          aActive
                            ? 'bg-absent text-white'
                            : 'bg-gray-100 text-slate-400'
                        }`}
                      >
                        {tally.absent}
                      </span>
                    </div>

                    {/* OT Badge */}
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex h-6 min-w-[38px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${
                          otActive
                            ? 'bg-overtime text-white'
                            : 'bg-gray-100 text-slate-400'
                        }`}
                      >
                        {otActive ? `${formatDayCount(tally.otHours)}h` : '0'}
                      </span>
                    </div>

                    {/* Off Badge */}
                    <div className="flex justify-center">
                      <span
                        className={`inline-flex h-6 min-w-[30px] items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums ${
                          offActive
                            ? 'bg-weekoff text-white'
                            : 'bg-gray-100 text-slate-400'
                        }`}
                      >
                        {tally.off}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
