import React, { useCallback, useEffect, useState } from 'react';
import type {
  AdvanceRecord,
  AttendanceRecord,
  AttendanceStatus,
  CashbookEntry,
  Labor,
  PendingApprovalItem,
  SalaryType,
} from '../../types';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { manageWorkerAuth, supabase } from '../../lib/supabase';
import {
  computeRangeSummary,
  downloadCsv,
  getMonthDateRange,
  getWeekEndSunday,
  getWeekStartMonday,
} from '../../lib/calculations';
import { formatTemplate } from '../../lib/i18n';
import { OwnerBottomNav, type OwnerTab } from '../BottomNav';
import { SignOutConfirmModal, Toast, type ToastMessage } from '../Modal';
import { LaborsListScreen } from './LaborsListScreen';
import { WorkerDetailScreen } from './WorkerDetailScreen';
import { LaborFormModal, ManagePinModal } from './LaborFormModal';
import { MarkAttendanceSheet } from './MarkAttendanceSheet';
import { AdvanceModal } from './AdvanceModal';
import { PendingApprovalsModal } from './PendingApprovalsModal';
import { CashbookScreen } from './CashbookScreen';
import { SettingsScreen } from './SettingsScreen';
import { ReportScreen } from '../ReportScreen';
import { TotalLaborScreen } from './TotalLaborScreen';
import {
  WeeklyBreakdownModal,
  type WorkerWeeklyBreakdownItem,
} from './WeeklyBreakdownModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type OwnerSubView =
  | { kind: 'list' }
  | { kind: 'detail'; laborId: string }
  | { kind: 'report'; laborId: string; returnTo: 'list' | 'detail' };

export const OwnerPortal: React.FC = () => {
  const { signOut } = useAuth();
  const { t } = useSettings();

  const now = new Date();
  const [activeTab, setActiveTab] = useState<OwnerTab>('labors');
  const [subView, setSubView] = useState<OwnerSubView>({ kind: 'list' });
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());

  // Data state
  const [labors, setLabors] = useState<Labor[]>([]);
  const [laborsLoading, setLaborsLoading] = useState(true);
  const [pendingItems, setPendingItems] = useState<PendingApprovalItem[]>([]);

  const [workerAttendance, setWorkerAttendance] = useState<AttendanceRecord[]>([]);
  const [workerAdvances, setWorkerAdvances] = useState<AdvanceRecord[]>([]);

  const [cashbook, setCashbook] = useState<CashbookEntry[]>([]);
  const [cashbookLoading, setCashbookLoading] = useState(false);

  // Weekly Payout Summary (Mon–Sun) state for Owner Home
  const [summaryWeekStart, setSummaryWeekStart] = useState<string>(() =>
    getWeekStartMonday(new Date())
  );
  const [weeklySummary, setWeeklySummary] = useState<{
    totalEarnings: number;
    totalAdvance: number;
    netPayable: number;
    items: WorkerWeeklyBreakdownItem[];
    loading: boolean;
  }>({
    totalEarnings: 0,
    totalAdvance: 0,
    netPayable: 0,
    items: [],
    loading: false,
  });
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  // Modals state
  const [laborModalOpen, setLaborModalOpen] = useState(false);
  const [editingLabor, setEditingLabor] = useState<Labor | null>(null);
  const [pinModalLabor, setPinModalLabor] = useState<Labor | null>(null);
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  const [markSheetState, setMarkSheetState] = useState<{
    open: boolean;
    laborId: string;
    workerName: string;
    date: string;
    mode: 'present' | 'ot' | 'off';
    existing: AttendanceRecord | null;
    fromPending?: boolean;
  } | null>(null);

  const [advanceModalDate, setAdvanceModalDate] = useState<string | null>(null);

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Load labors + pending approvals
  const loadLaborsAndPending = useCallback(async () => {
    setLaborsLoading(true);
    try {
      const [laborsRes, pendingRes] = await Promise.all([
        supabase.from('labors').select('*').order('name', { ascending: true }),
        supabase
          .from('attendance')
          .select('*, labor:labors(id, name, phone, salary_type, salary_amount, ot_rate)')
          .eq('approval_status', 'pending')
          .order('date', { ascending: false }),
      ]);

      if (laborsRes.error) throw laborsRes.error;
      setLabors((laborsRes.data || []) as Labor[]);

      if (!pendingRes.error && pendingRes.data) {
        setPendingItems(pendingRes.data as PendingApprovalItem[]);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load workers');
    } finally {
      setLaborsLoading(false);
    }
  }, [showToast]);

  // Load selected worker attendance & advances for selected month
  const activeLaborId =
    subView.kind === 'detail' || subView.kind === 'report' ? subView.laborId : null;

  const loadWorkerMonthData = useCallback(async () => {
    if (!activeLaborId) return;
    const { start, end } = getMonthDateRange(year, monthIndex);
    const [attRes, advRes] = await Promise.all([
      supabase
        .from('attendance')
        .select('*')
        .eq('labor_id', activeLaborId)
        .gte('date', start)
        .lte('date', end)
        .order('date', { ascending: true }),
      supabase
        .from('advances')
        .select('*')
        .eq('labor_id', activeLaborId)
        .gte('date', start)
        .lte('date', end)
        .order('date', { ascending: true }),
    ]);

    if (attRes.error) showToast('error', attRes.error.message);
    else setWorkerAttendance((attRes.data || []) as AttendanceRecord[]);

    if (advRes.error) showToast('error', advRes.error.message);
    else setWorkerAdvances((advRes.data || []) as AdvanceRecord[]);
  }, [activeLaborId, year, monthIndex, showToast]);

  // Load Cashbook for selected month
  const loadCashbook = useCallback(async () => {
    setCashbookLoading(true);
    try {
      const { start, end } = getMonthDateRange(year, monthIndex);
      const { data, error } = await supabase
        .from('cashbook')
        .select('*')
        .gte('date', start)
        .lte('date', end)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      setCashbook((data || []) as CashbookEntry[]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to load cashbook');
    } finally {
      setCashbookLoading(false);
    }
  }, [year, monthIndex, showToast]);

  const loadWeeklySummary = useCallback(async () => {
    if (labors.length === 0) {
      setWeeklySummary({ totalEarnings: 0, totalAdvance: 0, netPayable: 0, items: [], loading: false });
      return;
    }
    setWeeklySummary((prev) => ({ ...prev, loading: true }));
    try {
      const end = getWeekEndSunday(summaryWeekStart);
      const [attRes, advRes] = await Promise.all([
        supabase
          .from('attendance')
          .select('*')
          .gte('date', summaryWeekStart)
          .lte('date', end),
        supabase
          .from('advances')
          .select('*')
          .gte('date', summaryWeekStart)
          .lte('date', end),
      ]);

      const attByLabor = new Map<string, AttendanceRecord[]>();
      for (const r of (attRes.data || []) as AttendanceRecord[]) {
        const list = attByLabor.get(r.labor_id) || [];
        list.push(r);
        attByLabor.set(r.labor_id, list);
      }

      const advByLabor = new Map<string, AdvanceRecord[]>();
      for (const a of (advRes.data || []) as AdvanceRecord[]) {
        const list = advByLabor.get(a.labor_id) || [];
        list.push(a);
        advByLabor.set(a.labor_id, list);
      }

      let totalEarnings = 0;
      let totalAdvance = 0;
      let netPayable = 0;
      const items: WorkerWeeklyBreakdownItem[] = [];

      for (const labor of labors) {
        const s = computeRangeSummary(
          labor,
          attByLabor.get(labor.id) || [],
          advByLabor.get(labor.id) || []
        );
        totalEarnings += s.totalEarnings;
        totalAdvance += s.totalAdvance;
        netPayable += s.netPayment;
        items.push({ labor, summary: s });
      }

      setWeeklySummary({ totalEarnings, totalAdvance, netPayable, items, loading: false });
    } catch {
      setWeeklySummary((prev) => ({ ...prev, loading: false }));
    }
  }, [labors, summaryWeekStart]);

  useEffect(() => {
    void loadLaborsAndPending();
  }, [loadLaborsAndPending]);

  useEffect(() => {
    void loadWeeklySummary();
  }, [loadWeeklySummary]);

  useEffect(() => {
    if (activeLaborId) {
      void loadWorkerMonthData();
    }
  }, [activeLaborId, loadWorkerMonthData]);

  useEffect(() => {
    if (activeTab === 'cashbook') {
      void loadCashbook();
    }
  }, [activeTab, loadCashbook]);

  // --- CRUD: Labors ---
  const handleSaveLabor = async (payload: {
    name: string;
    phone: string | null;
    salary_type: SalaryType;
    salary_amount: number;
    ot_rate: number;
    loginPin?: string;
  }) => {
    const dbData = {
      name: payload.name,
      phone: payload.phone,
      salary_type: payload.salary_type,
      salary_amount: payload.salary_amount,
      ot_rate: payload.ot_rate,
    };

    let laborId: string;
    if (editingLabor) {
      const { error } = await supabase.from('labors').update(dbData).eq('id', editingLabor.id);
      if (error) throw new Error(error.message);
      laborId = editingLabor.id;
    } else {
      const { data, error } = await supabase.from('labors').insert(dbData).select('id').single();
      if (error) throw new Error(error.message);
      laborId = data.id;
    }

    if (payload.loginPin && payload.phone) {
      const authRes = await manageWorkerAuth({
        laborId,
        name: payload.name,
        phone: payload.phone,
        pin: payload.loginPin,
      });
      if (!authRes.ok) {
        showToast('error', `Worker saved, but PIN login failed: ${authRes.error}`);
      } else {
        showToast('success', t.pinSaved);
      }
    } else {
      showToast('success', editingLabor ? 'Worker updated!' : 'Worker added!');
    }

    await loadLaborsAndPending();
  };

  const handleDeleteLabor = async (labor: Labor) => {
    const ok = window.confirm(formatTemplate(t.deleteLaborConfirm, { name: labor.name }));
    if (!ok) return;
    const { error } = await supabase.from('labors').delete().eq('id', labor.id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', `${labor.name} deleted.`);
    if (activeLaborId === labor.id) setSubView({ kind: 'list' });
    await loadLaborsAndPending();
  };

  const handleSaveWorkerPin = async (labor: Labor, phone: string, pin: string) => {
    if (labor.phone !== phone) {
      const { error } = await supabase.from('labors').update({ phone }).eq('id', labor.id);
      if (error) throw new Error(error.message);
    }
    const authRes = await manageWorkerAuth({
      laborId: labor.id,
      name: labor.name,
      phone,
      pin,
    });
    if (!authRes.ok) {
      throw new Error(authRes.error || 'Could not configure worker PIN.');
    }
    showToast('success', t.pinSaved);
    await loadLaborsAndPending();
  };

  // --- CRUD: Attendance ---
  const handleUpsertAttendance = async (
    laborId: string,
    date: string,
    payload: {
      status: AttendanceStatus;
      ot_hours: number;
      check_in: string | null;
      check_out: string | null;
      notes: string | null;
    }
  ) => {
    const { error } = await supabase.from('attendance').upsert(
      {
        labor_id: laborId,
        date,
        status: payload.status,
        ot_hours: payload.ot_hours,
        check_in: payload.check_in,
        check_out: payload.check_out,
        notes: payload.notes,
        marked_by: 'owner',
        approval_status: 'approved',
      },
      { onConflict: 'labor_id,date' }
    );
    if (error) {
      showToast('error', error.message);
      return;
    }
    await Promise.all([
      activeLaborId === laborId ? loadWorkerMonthData() : Promise.resolve(),
      loadLaborsAndPending(),
      loadWeeklySummary(),
    ]);
  };

  const handleDeleteAttendance = async (laborId: string, date: string) => {
    const { error } = await supabase
      .from('attendance')
      .delete()
      .eq('labor_id', laborId)
      .eq('date', date);
    if (error) {
      showToast('error', error.message);
      return;
    }
    await Promise.all([
      activeLaborId === laborId ? loadWorkerMonthData() : Promise.resolve(),
      loadLaborsAndPending(),
      loadWeeklySummary(),
    ]);
  };

  const handleQuickMark = async (laborId: string, date: string, status: AttendanceStatus) => {
    const existing = workerAttendance.find((r) => r.date === date);
    // Toggle off if tapping the exact same quick status (A or Off)
    if (existing && existing.status === status && existing.approval_status === 'approved') {
      await handleDeleteAttendance(laborId, date);
      return;
    }
    await handleUpsertAttendance(laborId, date, {
      status,
      ot_hours: status === 'A' || status === 'Off' ? 0 : existing?.ot_hours || 0,
      check_in: existing?.check_in || null,
      check_out: existing?.check_out || null,
      notes: existing?.notes || null,
    });
  };

  // --- Approvals ---
  const handleApproveOne = async (item: PendingApprovalItem) => {
    const { error } = await supabase
      .from('attendance')
      .update({ approval_status: 'approved' })
      .eq('id', item.id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', `${item.labor?.name || 'Worker'} approved!`);
    await Promise.all([
      loadLaborsAndPending(),
      activeLaborId === item.labor_id ? loadWorkerMonthData() : Promise.resolve(),
    ]);
  };

  const handleApproveAll = async () => {
    const ids = pendingItems.map((p) => p.id);
    if (ids.length === 0) return;
    const { error } = await supabase
      .from('attendance')
      .update({ approval_status: 'approved' })
      .in('id', ids);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', `Approved ${ids.length} attendance records!`);
    await Promise.all([
      loadLaborsAndPending(),
      activeLaborId ? loadWorkerMonthData() : Promise.resolve(),
    ]);
  };

  // --- CRUD: Advances (auto-synced to cashbook by DB trigger) ---
  const handleAddAdvance = async (laborId: string, date: string, amount: number, note: string | null) => {
    const { error } = await supabase.from('advances').insert({
      labor_id: laborId,
      date,
      amount,
      note,
    });
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Advance saved & synced to Cashbook.');
    await Promise.all([loadWorkerMonthData(), loadWeeklySummary()]);
    if (activeTab === 'cashbook') await loadCashbook();
  };

  const handleUpdateAdvance = async (id: string, amount: number, note: string | null) => {
    const { error } = await supabase.from('advances').update({ amount, note }).eq('id', id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Advance updated.');
    await Promise.all([loadWorkerMonthData(), loadWeeklySummary()]);
  };

  const handleDeleteAdvance = async (id: string) => {
    const { error } = await supabase.from('advances').delete().eq('id', id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Advance deleted.');
    await Promise.all([loadWorkerMonthData(), loadWeeklySummary()]);
  };

  // --- CRUD: Cashbook ---
  const handleAddCashEntry = async (payload: {
    date: string;
    type: 'income' | 'expense';
    amount: number;
    category: string;
    note: string | null;
  }) => {
    const { error } = await supabase.from('cashbook').insert(payload);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Cashbook entry added.');
    await loadCashbook();
  };

  const handleUpdateCashEntry = async (
    id: string,
    payload: {
      date: string;
      type: 'income' | 'expense';
      amount: number;
      category: string;
      note: string | null;
    }
  ) => {
    const { error } = await supabase.from('cashbook').update(payload).eq('id', id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Cashbook entry updated.');
    await loadCashbook();
  };

  const handleDeleteCashEntry = async (id: string) => {
    const { error } = await supabase.from('cashbook').delete().eq('id', id);
    if (error) {
      showToast('error', error.message);
      return;
    }
    showToast('success', 'Entry deleted.');
    await loadCashbook();
  };

  // --- CSV Exports ---
  const handleExportLabors = async () => {
    const { data, error } = await supabase.from('labors').select('*').order('name');
    if (error) throw error;
    downloadCsv(
      'DSP_Construction_Labors.csv',
      ['ID', 'Name', 'Phone', 'Salary Type', 'Salary Amount', 'OT Rate', 'Created At'],
      (data || []).map((l) => [
        l.id,
        l.name,
        l.phone || '',
        l.salary_type,
        l.salary_amount,
        l.ot_rate,
        l.created_at,
      ])
    );
  };

  const handleExportAttendance = async () => {
    const { data, error } = await supabase
      .from('attendance')
      .select('*, labor:labors(name, phone)')
      .order('date', { ascending: false });
    if (error) throw error;
    downloadCsv(
      'DSP_Construction_Attendance.csv',
      ['Date', 'Worker Name', 'Phone', 'Status', 'OT Hours', 'Check-in', 'Check-out', 'Marked By', 'Approval', 'Notes'],
      (data || []).map((r) => [
        r.date,
        (r.labor as { name?: string } | null)?.name || '',
        (r.labor as { phone?: string } | null)?.phone || '',
        r.status,
        r.ot_hours,
        r.check_in || '',
        r.check_out || '',
        r.marked_by,
        r.approval_status,
        r.notes || '',
      ])
    );
  };

  const handleExportCashbook = async () => {
    const { data, error } = await supabase
      .from('cashbook')
      .select('*')
      .order('date', { ascending: false });
    if (error) throw error;
    downloadCsv(
      'DSP_Construction_Cashbook.csv',
      ['Date', 'Type', 'Category', 'Amount', 'Note', 'Synced Advance ID'],
      (data || []).map((c) => [
        c.date,
        c.type,
        c.category,
        c.amount,
        c.note || '',
        c.labor_advance_id || '',
      ])
    );
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const activeLabor = activeLaborId ? labors.find((l) => l.id === activeLaborId) ?? null : null;
  const hideBottomNav = activeTab === 'labors' && subView.kind === 'report';

  return (
    <>
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {/* Main Content */}
      {activeTab === 'labors' && subView.kind === 'report' && activeLabor ? (
        <ReportScreen
          labor={activeLabor}
          year={year}
          monthIndex={monthIndex}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonthIndex(m);
          }}
          initialWeekStart={summaryWeekStart}
          onBack={() =>
            setSubView(
              subView.returnTo === 'detail'
                ? { kind: 'detail', laborId: activeLabor.id }
                : { kind: 'list' }
            )
          }
          onToast={showToast}
        />
      ) : activeTab === 'labors' && subView.kind === 'detail' && activeLabor ? (
        <WorkerDetailScreen
          labor={activeLabor}
          year={year}
          monthIndex={monthIndex}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonthIndex(m);
          }}
          attendance={workerAttendance}
          advances={workerAdvances}
          onBack={() => setSubView({ kind: 'list' })}
          onEditLabor={() => {
            setEditingLabor(activeLabor);
            setLaborModalOpen(true);
          }}
          onOpenReport={() =>
            setSubView({ kind: 'report', laborId: activeLabor.id, returnTo: 'detail' })
          }
          onQuickMark={(date, status) => void handleQuickMark(activeLabor.id, date, status)}
          onOpenMarkSheet={(date, mode) => {
            const existing = workerAttendance.find((r) => r.date === date) || null;
            setMarkSheetState({
              open: true,
              laborId: activeLabor.id,
              workerName: activeLabor.name,
              date,
              mode,
              existing,
            });
          }}
          onOpenAdvance={(date) => setAdvanceModalDate(date)}
        />
      ) : activeTab === 'labors' ? (
        <LaborsListScreen
          labors={labors}
          pendingItems={pendingItems}
          weeklySummary={{
            weekStart: summaryWeekStart,
            totalEarnings: weeklySummary.totalEarnings,
            totalAdvance: weeklySummary.totalAdvance,
            netPayable: weeklySummary.netPayable,
            loading: weeklySummary.loading,
          }}
          onChangeSummaryWeek={setSummaryWeekStart}
          onOpenBreakdown={() => setBreakdownOpen(true)}
          loading={laborsLoading}
          onSelectLabor={(labor) => setSubView({ kind: 'detail', laborId: labor.id })}
          onOpenReport={(labor) =>
            setSubView({ kind: 'report', laborId: labor.id, returnTo: 'list' })
          }
          onAddLabor={() => {
            setEditingLabor(null);
            setLaborModalOpen(true);
          }}
          onEditLabor={(labor) => {
            setEditingLabor(labor);
            setLaborModalOpen(true);
          }}
          onDeleteLabor={(labor) => void handleDeleteLabor(labor)}
          onManagePin={(labor) => setPinModalLabor(labor)}
          onOpenPending={() => setPendingModalOpen(true)}
          onSignOut={() => setSignOutOpen(true)}
        />
      ) : activeTab === 'cashbook' ? (
        <CashbookScreen
          year={year}
          monthIndex={monthIndex}
          onMonthChange={(y, m) => {
            setYear(y);
            setMonthIndex(m);
          }}
          entries={cashbook}
          loading={cashbookLoading}
          onAddEntry={handleAddCashEntry}
          onUpdateEntry={handleUpdateCashEntry}
          onDeleteEntry={handleDeleteCashEntry}
        />
      ) : activeTab === 'totalLabor' ? (
        <TotalLaborScreen
          labors={labors}
          onSelectLabor={(labor) => {
            setActiveTab('labors');
            setSubView({ kind: 'detail', laborId: labor.id });
          }}
          onToast={showToast}
        />
      ) : (
        <SettingsScreen
          installPrompt={installPrompt}
          onInstallApp={() => void handleInstallApp()}
          onExportLabors={handleExportLabors}
          onExportAttendance={handleExportAttendance}
          onExportCashbook={handleExportCashbook}
          onSignOut={() => setSignOutOpen(true)}
          onToast={showToast}
        />
      )}

      {/* Fixed Bottom Navigation */}
      {!hideBottomNav && (
        <OwnerBottomNav
          active={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            if (tab === 'labors') setSubView({ kind: 'list' });
          }}
        />
      )}

      {/* Modals & Bottom Sheets */}
      <LaborFormModal
        open={laborModalOpen}
        onClose={() => {
          setLaborModalOpen(false);
          setEditingLabor(null);
        }}
        editingLabor={editingLabor}
        onSave={handleSaveLabor}
      />

      <ManagePinModal
        open={Boolean(pinModalLabor)}
        onClose={() => setPinModalLabor(null)}
        labor={pinModalLabor}
        onSavePin={handleSaveWorkerPin}
      />

      <PendingApprovalsModal
        open={pendingModalOpen}
        onClose={() => setPendingModalOpen(false)}
        items={pendingItems}
        onApproveOne={handleApproveOne}
        onApproveAll={handleApproveAll}
        onChangeOne={(item) => {
          setPendingModalOpen(false);
          setMarkSheetState({
            open: true,
            laborId: item.labor_id,
            workerName: item.labor?.name || 'Worker',
            date: item.date,
            mode: 'present',
            existing: item,
            fromPending: true,
          });
        }}
      />

      {markSheetState && (
        <MarkAttendanceSheet
          open={markSheetState.open}
          onClose={() => setMarkSheetState(null)}
          date={markSheetState.date}
          workerName={markSheetState.workerName}
          existing={markSheetState.existing}
          initialMode={markSheetState.mode}
          onSave={async (payload) => {
            await handleUpsertAttendance(markSheetState.laborId, markSheetState.date, payload);
            if (markSheetState.fromPending) {
              showToast('success', 'Attendance updated & approved!');
            }
          }}
          onDelete={
            markSheetState.existing
              ? async () => handleDeleteAttendance(markSheetState.laborId, markSheetState.date)
              : undefined
          }
        />
      )}

      {activeLabor && advanceModalDate && (
        <AdvanceModal
          open={Boolean(advanceModalDate)}
          onClose={() => setAdvanceModalDate(null)}
          date={advanceModalDate}
          workerName={activeLabor.name}
          entries={workerAdvances.filter((a) => a.date === advanceModalDate)}
          onAdd={(amount, note) => handleAddAdvance(activeLabor.id, advanceModalDate, amount, note)}
          onUpdate={handleUpdateAdvance}
          onDelete={handleDeleteAdvance}
        />
      )}

      <WeeklyBreakdownModal
        open={breakdownOpen}
        onClose={() => setBreakdownOpen(false)}
        weekStart={summaryWeekStart}
        items={weeklySummary.items}
        totalEarnings={weeklySummary.totalEarnings}
        totalAdvance={weeklySummary.totalAdvance}
        grandTotalNetPayable={weeklySummary.netPayable}
        onSelectWorker={(labor) => {
          setActiveTab('labors');
          setSubView({ kind: 'report', laborId: labor.id, returnTo: 'list' });
        }}
        onToast={showToast}
      />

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
