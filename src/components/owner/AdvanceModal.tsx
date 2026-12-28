import React, { useEffect, useState } from 'react';
import { Trash2, Plus, IndianRupee } from 'lucide-react';
import type { AdvanceRecord } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { formatCurrency, formatDisplayDate } from '../../lib/calculations';
import { formatTemplate } from '../../lib/i18n';
import { Modal } from '../Modal';

interface AdvanceModalProps {
  open: boolean;
  onClose: () => void;
  date: string;
  workerName: string;
  entries: AdvanceRecord[];
  onAdd: (amount: number, note: string | null) => Promise<void>;
  onUpdate: (id: string, amount: number, note: string | null) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const AdvanceModal: React.FC<AdvanceModalProps> = ({
  open,
  onClose,
  date,
  workerName,
  entries,
  onAdd,
  onUpdate,
  onDelete,
}) => {
  const { settings, t } = useSettings();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEditingId(null);
    setAmount('');
    setNote('');
  }, [open, date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdate(editingId, num, note.trim() || null);
      } else {
        await onAdd(num, note.trim() || null);
      }
      setEditingId(null);
      setAmount('');
      setNote('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (entry: AdvanceRecord) => {
    setEditingId(entry.id);
    setAmount(String(entry.amount));
    setNote(entry.note || '');
  };

  const handleDelete = async (id: string) => {
    setSaving(true);
    try {
      await onDelete(id);
      if (editingId === id) {
        setEditingId(null);
        setAmount('');
        setNote('');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={formatTemplate(t.advanceFor, { date: formatDisplayDate(date, settings.language) })}
      subtitle={workerName}
      variant="sheet"
    >
      <div className="space-y-4">
        {entries.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">{t.advanceHistory}</p>
            <div className="space-y-2">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                    editingId === entry.id
                      ? 'border-brand bg-blue-50/50'
                      : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleStartEdit(entry)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-sm font-bold text-slate-900">
                      {formatCurrency(Number(entry.amount), settings.currency, 2)}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-slate-500 truncate">{entry.note}</p>
                    )}
                  </button>
                  <div className="flex items-center gap-1 ml-2">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(entry)}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-brand hover:bg-blue-100"
                    >
                      {t.edit}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDelete(entry.id)}
                      className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      aria-label={t.delete}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.amount} ({settings.currency})
            </label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="number"
                step="any"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="500"
                autoFocus
                required
                className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[200, 500, 1000, 2000, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-brand hover:text-brand transition"
                >
                  +{settings.currency}
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.note} <span className="text-slate-400 font-normal">({t.optional})</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="UPI, Cash, etc."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-gray-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !amount || Number(amount) <= 0}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>{saving ? t.saving : editingId ? t.editAdvance : t.saveAdvance}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
