import React, { useMemo, useState } from 'react';
import {
  Plus,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Edit3,
  Link2,
  Wallet,
  Loader2,
} from 'lucide-react';
import type { CashbookEntry } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { formatCurrency, formatDisplayDate, getTodayISO } from '../../lib/calculations';
import { MonthSwitcher } from '../MonthSwitcher';
import { Modal } from '../Modal';

interface CashbookScreenProps {
  year: number;
  monthIndex: number;
  onMonthChange: (year: number, monthIndex: number) => void;
  entries: CashbookEntry[];
  loading: boolean;
  onAddEntry: (payload: {
    date: string;
    type: 'income' | 'expense';
    amount: number;
    category: string;
    note: string | null;
  }) => Promise<void>;
  onUpdateEntry: (
    id: string,
    payload: {
      date: string;
      type: 'income' | 'expense';
      amount: number;
      category: string;
      note: string | null;
    }
  ) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
}

const CATEGORIES = [
  'Client Payment',
  'Material',
  'Transport',
  'Equipment',
  'Food',
  'General',
  'Labor Advance',
] as const;

export const CashbookScreen: React.FC<CashbookScreenProps> = ({
  year,
  monthIndex,
  onMonthChange,
  entries,
  loading,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}) => {
  const { settings, t } = useSettings();
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CashbookEntry | null>(null);

  // Form state
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [date, setDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Material');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of entries) {
      if (e.type === 'income') income += Number(e.amount || 0);
      else expense += Number(e.amount || 0);
    }
    return { income, expense, balance: income - expense };
  }, [entries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return entries;
    return entries.filter((e) => e.type === filter);
  }, [entries, filter]);

  const openAdd = () => {
    setEditing(null);
    setType('expense');
    setDate(getTodayISO());
    setAmount('');
    setCategory('Material');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (entry: CashbookEntry) => {
    setEditing(entry);
    setType(entry.type);
    setDate(entry.date);
    setAmount(String(entry.amount));
    setCategory(entry.category || 'General');
    setNote(entry.note || '');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      const payload = {
        date,
        type,
        amount: num,
        category,
        note: note.trim() || null,
      };
      if (editing) await onUpdateEntry(editing.id, payload);
      else await onAddEntry(payload);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const categoryLabel = (cat: string) =>
    (t.categories as Record<string, string>)[cat] || cat;

  return (
    <div className="min-h-screen bg-gray-100 pb-nav">
      <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="text-[17px] font-extrabold leading-tight">
              {settings.businessName || t.appName}
            </h1>
            <p className="text-xs font-medium text-blue-100">{t.cashbook}</p>
          </div>
          <Wallet className="h-5 w-5 text-blue-100" />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 space-y-3.5">
        <MonthSwitcher year={year} monthIndex={monthIndex} onChange={onMonthChange} />

        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-white p-3 shadow-card border border-gray-100">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-present">
              <ArrowDownLeft className="h-3.5 w-3.5" />
              <span className="truncate">{t.totalIncome}</span>
            </div>
            <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
              {formatCurrency(totals.income, settings.currency)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3 shadow-card border border-gray-100">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-absent">
              <ArrowUpRight className="h-3.5 w-3.5" />
              <span className="truncate">{t.totalExpense}</span>
            </div>
            <p className="mt-1 text-sm sm:text-base font-extrabold text-slate-900 tabular-nums truncate">
              {formatCurrency(totals.expense, settings.currency)}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 p-3 shadow-card border border-blue-100">
            <p className="text-[11px] font-bold text-brand truncate">{t.balance}</p>
            <p
              className={`mt-1 text-sm sm:text-base font-extrabold tabular-nums truncate ${
                totals.balance >= 0 ? 'text-brand' : 'text-absent'
              }`}
            >
              {formatCurrency(totals.balance, settings.currency)}
            </p>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2">
          {(['all', 'income', 'expense'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition ${
                filter === f
                  ? 'border-brand bg-brand text-white'
                  : 'border-gray-200 bg-white text-slate-600 hover:bg-gray-50'
              }`}
            >
              {f === 'all' ? t.all : f === 'income' ? t.income : t.expense}
            </button>
          ))}
        </div>

        {/* Entries List */}
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-white shadow-card" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow-card border border-gray-100">
            <p className="text-sm font-semibold text-slate-500">{t.noCashEntries}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((entry) => {
              const isIncome = entry.type === 'income';
              const isSynced = Boolean(entry.labor_advance_id);
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-card border border-gray-100"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isIncome ? 'bg-emerald-50 text-present' : 'bg-red-50 text-absent'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft className="h-5 w-5" />
                      ) : (
                        <ArrowUpRight className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {categoryLabel(entry.category)}
                        </p>
                        {isSynced && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-brand shrink-0"
                            title={t.syncedFromAdvance}
                          >
                            <Link2 className="h-2.5 w-2.5" />
                            Auto
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDisplayDate(entry.date, settings.language)}
                        {entry.note ? ` • ${entry.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <p
                      className={`text-sm font-extrabold tabular-nums ${
                        isIncome ? 'text-present' : 'text-absent'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(Number(entry.amount), settings.currency)}
                    </p>
                    {!isSynced && (
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => openEdit(entry)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-blue-50 hover:text-brand"
                          aria-label={t.edit}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(t.deleteCashConfirm)) {
                              void onDeleteEntry(entry.id);
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-absent"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Add Entry Button */}
      <button
        type="button"
        onClick={openAdd}
        className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom,0px))] right-4 z-20 flex items-center gap-2 rounded-full bg-brand px-5 py-3.5 text-sm font-bold text-white shadow-fab hover:bg-brand-dark active:scale-95 transition"
      >
        <Plus className="h-5 w-5" />
        <span>{t.addCashEntry}</span>
      </button>

      {/* Add / Edit Cashbook Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.editCashEntry : t.addCashEntry}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setType('expense');
                if (category === 'Client Payment') setCategory('Material');
              }}
              className={`rounded-xl border-2 py-2.5 text-xs font-bold transition ${
                type === 'expense'
                  ? 'border-absent bg-red-50 text-absent'
                  : 'border-gray-200 bg-white text-slate-600'
              }`}
            >
              {t.expense}
            </button>
            <button
              type="button"
              onClick={() => {
                setType('income');
                setCategory('Client Payment');
              }}
              className={`rounded-xl border-2 py-2.5 text-xs font-bold transition ${
                type === 'income'
                  ? 'border-present bg-emerald-50 text-present'
                  : 'border-gray-200 bg-white text-slate-600'
              }`}
            >
              {t.income}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">{t.date}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.amount} ({settings.currency})
              </label>
              <input
                type="number"
                step="any"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1000"
                required
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-bold text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t.category}</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {categoryLabel(c)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.note} <span className="text-slate-400 font-normal">({t.optional})</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.cashNotePlaceholder}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-gray-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? t.saving : t.save}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
