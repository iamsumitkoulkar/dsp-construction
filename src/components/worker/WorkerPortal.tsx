import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Languages,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { AdvanceRecord, AttendanceRecord, Labor } from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase } from '../../lib/supabase';
import { formatDisplayDate, getMonthDateRange, getTodayISO } from '../../lib/calculations';
import { DspLogo } from '../DspLogo';
import { WorkerBottomNav, type WorkerTab } from '../BottomNav';
import { WorkerDetailScreen } from '../owner/WorkerDetailScreen';
import { ReportScreen } from '../ReportScreen';
import { SignOutConfirmModal, Toast, type ToastMessage } from '../Modal';

export const WorkerPortal: React.FC = () => {
  const { profile, signOut } = useAuth();
  const { settings, t, toggleLanguage } = useSettings();

  const now = new Date();
  const [tab, setTab] = useState<WorkerTab>('attendance');
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());

  const [labor, setLabor] = useState<Labor | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);

  // Self-attendance form
  const [checkIn, setCheckIn] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [signOutOpen, setSignOutOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const todayISO = getTodayISO();

  const loadData = useCallback(async () => {
    if (!profile?.labor_id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { start, end } = getMonthDateRange(year, monthIndex);
      const [laborRes, attRes, advRes, todayRes] = await Promise.all([
        supabase.from('labors').select('*').eq('id', profile.labor_id).maybeSingle(),
        supabase
          .from('attendance')
          .select('*')
          .eq('labor_id', profile.labor_id)
          .gte('date', start)
          .lte('date', end)
          .order('date', { ascending: true }),
        supabase
          .from('advances')
          .select('*')
          .eq('labor_id', profile.labor_id)
          .gte('date', start)
          .lte('date', end)
          .order('date', { ascending: true }),
        supabase
          .from('attendance')
          .select('*')
          .eq('labor_id', profile.labor_id)
          .eq('date', todayISO)
          .maybeSingle(),
      ]);

      if (laborRes.data) setLabor(laborRes.data as Labor);
      if (attRes.data) setAttendance(attRes.data as AttendanceRecord[]);
      if (advRes.data) setAdvances(advRes.data as AdvanceRecord[]);
      const tRec = (todayRes.data as AttendanceRecord | null) ?? null;
      setTodayRecord(tRec);
      if (tRec?.check_in) setCheckIn(tRec.check_in.slice(0, 5));
      if (tRec?.notes) setNote(tRec.notes);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [profile?.labor_id, year, monthIndex, todayISO, showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSelfMark = async (status: 'P' | 'A') => {
    if (!profile?.labor_id) return;
    if (todayRecord && todayRecord.approval_status === 'approved') {
      showToast('error', t.alreadyApprovedToday);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        labor_id: profile.labor_id,
        date: todayISO,
        status,
        ot_hours: 0,
        check_in: status === 'P' && checkIn ? checkIn : null,
        check_out: null,
        notes: note.trim() || null,
        marked_by: 'worker' as const,
        approval_status: 'pending' as const,
      };

      const { error } = todayRecord
        ? await supabase
            .from('attendance')
            .update(payload)
            .eq('id', todayRecord.id)
        : await supabase.from('attendance').insert(payload);

      if (error) throw error;
      showToast(
        'success',
        status === 'P' ? 'Marked Present (Pending Approval)' : 'Marked Absent (Pending Approval)'
      );
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Could not save attendance');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !labor) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100">
        <Loader2 className="h-8 w-8 animate-spin text-brand" />
      </div>
    );
  }

  if (!profile?.labor_id || !labor) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-100 p-6 text-center">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-card border border-gray-100">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">{t.noWorkerLinkedTitle}</h1>
          <p className="mt-2 text-xs text-slate-500 leading-relaxed">{t.noWorkerLinkedDesc}</p>
          <button
            type="button"
            onClick={() => setSignOutOpen(true)}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-2.5 text-sm font-bold text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.signOut}</span>
          </button>
        </div>
        <SignOutConfirmModal
          open={signOutOpen}
          onClose={() => setSignOutOpen(false)}
          onConfirm={() => {
            setSignOutOpen(false);
            void signOut();
          }}
        />
      </div>
    );
  }

  const isApprovedToday = todayRecord?.approval_status === 'approved';
  const isPendingToday = todayRecord?.approval_status === 'pending';

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {tab === 'report' ? (
        <ReportScreen
          labor={labor}
          year={year}
          monthIndex={monthIndex}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonthIndex(m);
          }}
          attendance={attendance}
          advances={advances}
          onBack={() => setTab('attendance')}
          onToast={showToast}
        />
      ) : (
        <div className="min-h-screen bg-gray-100 pb-nav">
          {/* Header */}
          <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
            <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <DspLogo size={36} className="rounded-xl shrink-0" />
                <div className="min-w-0">
                  <h1 className="text-base font-extrabold leading-tight truncate">{labor.name}</h1>
                  <p className="text-[11px] font-medium text-blue-100 truncate">
                    {settings.businessName || t.appName} • {t.myAttendance}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleLanguage}
                className="flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-xs font-bold shrink-0"
              >
                <Languages className="h-3.5 w-3.5" />
                {settings.language === 'en' ? 'मराठी' : 'EN'}
              </button>
            </div>
          </header>

          <main className="mx-auto max-w-2xl px-4 pt-4 space-y-4">
            {/* Today's Self-Attendance Card */}
            <section className="rounded-2xl bg-white p-4 shadow-card border border-gray-100">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    {t.todaySelfAttendance}
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    {formatDisplayDate(todayISO, settings.language)}
                  </p>
                </div>

                {todayRecord && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      isApprovedToday
                        ? 'bg-emerald-100 text-present'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isApprovedToday ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    <span>{isApprovedToday ? t.approved : t.pendingApproval}</span>
                  </span>
                )}
              </div>

              {isApprovedToday ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${
                      todayRecord.status === 'A'
                        ? 'bg-absent'
                        : todayRecord.status === 'OT'
                          ? 'bg-overtime'
                          : todayRecord.status === 'Off' || todayRecord.status === 'PL'
                            ? 'bg-weekoff'
                            : 'bg-present'
                    }`}
                  >
                    {todayRecord.status}
                  </div>
                  <div className="text-xs">
                    <p className="font-bold text-emerald-900">{t.alreadyApprovedToday}</p>
                    {todayRecord.notes && (
                      <p className="text-emerald-700 mt-0.5">{todayRecord.notes}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {isPendingToday && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 flex items-center justify-between gap-2">
                      <span>
                        {t.pendingTodayNote}{' '}
                        <strong className="ml-1">({todayRecord.status})</strong>
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t.checkInOptional}
                      </label>
                      <input
                        type="time"
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {t.siteNoteOptional}
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder={t.notesPlaceholder}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelfMark('P')}
                      className={`flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-60 transition ${
                        todayRecord?.status === 'P'
                          ? 'bg-green-700 ring-2 ring-green-300'
                          : 'bg-present hover:bg-green-700'
                      }`}
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <span>{t.markPresentBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelfMark('A')}
                      className={`flex items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-extrabold text-white shadow-sm active:scale-[0.98] disabled:opacity-60 transition ${
                        todayRecord?.status === 'A'
                          ? 'bg-red-700 ring-2 ring-red-300'
                          : 'bg-absent hover:bg-red-700'
                      }`}
                    >
                      <XCircle className="h-5 w-5" />
                      <span>{t.markAbsentBtn}</span>
                    </button>
                  </div>

                  {isPendingToday && (
                    <p className="text-[11px] text-center text-slate-400">{t.updateTodayChoice}</p>
                  )}
                </div>
              )}
            </section>

            {/* Read-only Worker Detail */}
            <WorkerDetailScreen
              labor={labor}
              year={year}
              monthIndex={monthIndex}
              onMonthChange={(y, m) => {
                setYear(y);
                setMonthIndex(m);
              }}
              attendance={attendance}
              advances={advances}
              readOnly
              hideHeader
              onOpenReport={() => setTab('report')}
            />
          </main>
        </div>
      )}

      {/* Fixed Worker Bottom Nav */}
      {tab !== 'report' && (
        <WorkerBottomNav
          active={tab}
          onChange={setTab}
          onLogout={() => setSignOutOpen(true)}
        />
      )}

      <SignOutConfirmModal
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onConfirm={() => {
          setSignOutOpen(false);
          void signOut();
        }}
      />
    </>
  );
};
