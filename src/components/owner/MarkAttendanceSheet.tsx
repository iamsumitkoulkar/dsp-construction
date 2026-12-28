import React, { useEffect, useState } from 'react';
import { Check, Clock, Trash2 } from 'lucide-react';
import type { AttendanceRecord, AttendanceStatus } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { formatDisplayDate } from '../../lib/calculations';
import { Modal } from '../Modal';

interface MarkAttendanceSheetProps {
  open: boolean;
  onClose: () => void;
  date: string; // YYYY-MM-DD
  workerName: string;
  existing?: AttendanceRecord | null;
  initialMode?: 'present' | 'ot' | 'off';
  onSave: (payload: {
    status: AttendanceStatus;
    ot_hours: number;
    check_in: string | null;
    check_out: string | null;
    notes: string | null;
  }) => Promise<void>;
  onDelete?: () => Promise<void>;
}

const PRESENT_TYPES: AttendanceStatus[] = ['½', 'P', 'P+½', 'P+P', 'PL'];

export const MarkAttendanceSheet: React.FC<MarkAttendanceSheetProps> = ({
  open,
  onClose,
  date,
  workerName,
  existing,
  initialMode = 'present',
  onSave,
  onDelete,
}) => {
  const { settings, t } = useSettings();
  const [status, setStatus] = useState<AttendanceStatus>('P');
  const [otHours, setOtHours] = useState<string>('0');
  const [checkIn, setCheckIn] = useState<string>('');
  const [checkOut, setCheckOut] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setStatus(
        initialMode === 'ot'
          ? 'OT'
          : initialMode === 'off'
            ? existing.status === 'PL'
              ? 'PL'
              : 'Off'
            : existing.status
      );
      setOtHours(String(existing.ot_hours || (initialMode === 'ot' ? 2 : 0)));
      setCheckIn(existing.check_in ? existing.check_in.slice(0, 5) : '');
      setCheckOut(existing.check_out ? existing.check_out.slice(0, 5) : '');
      setNotes(existing.notes || '');
    } else {
      setStatus(initialMode === 'ot' ? 'OT' : initialMode === 'off' ? 'Off' : 'P');
      setOtHours(initialMode === 'ot' ? '2' : '0');
      setCheckIn('');
      setCheckOut('');
      setNotes('');
    }
  }, [open, existing, initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        status,
        ot_hours: Math.max(0, Number(otHours) || 0),
        check_in: checkIn || null,
        check_out: checkOut || null,
        notes: notes.trim() || null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (!onDelete) return;
    setSaving(true);
    try {
      await onDelete();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const isOtMode = initialMode === 'ot' || status === 'OT';
  const title = isOtMode
    ? `${t.markOtTitle} • ${formatDisplayDate(date, settings.language)}`
    : `${t.markPresent} • ${formatDisplayDate(date, settings.language)}`;

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={workerName} variant="sheet">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Check-in / Check-out */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.checkIn} <span className="text-slate-400 font-normal">({t.optional})</span>
            </label>
            <input
              type="time"
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.checkOut} <span className="text-slate-400 font-normal">({t.optional})</span>
            </label>
            <input
              type="time"
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-medium text-slate-800 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Attendance Type Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            {t.attendanceType}
          </label>
          <div className="grid grid-cols-5 gap-2">
            {PRESENT_TYPES.map((type) => {
              const active = status === type;
              const isPL = type === 'PL';
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setStatus(type)}
                  className={`flex h-12 items-center justify-center rounded-xl border-2 text-sm font-extrabold transition active:scale-95 ${
                    active
                      ? isPL
                        ? 'border-weekoff bg-weekoff text-white shadow-sm'
                        : 'border-present bg-present text-white shadow-sm'
                      : 'border-gray-200 bg-white text-slate-700 hover:border-blue-300'
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
          {/* Additional quick buttons: A, OT, Off */}
          <div className="grid grid-cols-3 gap-2 mt-2">
            <button
              type="button"
              onClick={() => setStatus('A')}
              className={`rounded-xl border-2 py-2 text-xs font-bold transition ${
                status === 'A'
                  ? 'border-absent bg-absent text-white'
                  : 'border-gray-200 bg-white text-slate-700 hover:border-red-300'
              }`}
            >
              A • {t.meaningA}
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus('OT');
                if (Number(otHours) <= 0) setOtHours('2');
              }}
              className={`rounded-xl border-2 py-2 text-xs font-bold transition ${
                status === 'OT'
                  ? 'border-overtime bg-overtime text-white'
                  : 'border-gray-200 bg-white text-slate-700 hover:border-orange-300'
              }`}
            >
              OT • {t.meaningOT}
            </button>
            <button
              type="button"
              onClick={() => setStatus('Off')}
              className={`rounded-xl border-2 py-2 text-xs font-bold transition ${
                status === 'Off'
                  ? 'border-weekoff bg-weekoff text-white'
                  : 'border-gray-200 bg-white text-slate-700 hover:border-purple-300'
              }`}
            >
              Off • {t.meaningOff}
            </button>
          </div>
        </div>

        {/* OT Hours (always editable if worker also did OT along with P/P+P/OT) */}
        <div className="rounded-xl bg-orange-50/70 border border-orange-100 p-3">
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-1.5 text-xs font-bold text-orange-800">
              <Clock className="h-4 w-4 text-overtime" />
              <span>{t.otHoursLabel}</span>
            </label>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3, 4].map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => setOtHours(String(hr))}
                  className={`h-8 w-8 rounded-lg text-xs font-bold border transition ${
                    Number(otHours) === hr
                      ? 'bg-overtime text-white border-overtime'
                      : 'bg-white text-slate-700 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  {hr}
                </button>
              ))}
              <input
                type="number"
                step="0.5"
                min="0"
                max="24"
                value={otHours}
                onChange={(e) => setOtHours(e.target.value)}
                className="w-14 rounded-lg border border-orange-200 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-900 focus:border-overtime focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t.notes} <span className="text-slate-400 font-normal">({t.optional})</span>
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t.notesPlaceholder}
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {/* Meaning Legend Grid */}
        <div className="rounded-xl bg-gray-50 border border-gray-200/80 p-3">
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase mb-2">
            {t.meaning}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 text-xs text-slate-700">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-red-100 px-1 text-[10px] font-extrabold text-absent">
                A
              </span>
              <span className="truncate">{t.meaningA}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-emerald-100 px-1 text-[10px] font-extrabold text-present">
                ½
              </span>
              <span className="truncate">{t.meaningHalf}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-emerald-100 px-1 text-[10px] font-extrabold text-present">
                P
              </span>
              <span className="truncate">{t.meaningP}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-orange-100 px-1 text-[10px] font-extrabold text-overtime">
                OT
              </span>
              <span className="truncate">{t.meaningOT}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-emerald-100 px-1 text-[10px] font-extrabold text-present">
                P+½
              </span>
              <span className="truncate">{t.meaningP15}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-emerald-100 px-1 text-[10px] font-extrabold text-present">
                P+P
              </span>
              <span className="truncate">{t.meaningPP}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-purple-100 px-1 text-[10px] font-extrabold text-weekoff">
                PL
              </span>
              <span className="truncate">{t.meaningPL}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-purple-100 px-1 text-[10px] font-extrabold text-weekoff">
                Off
              </span>
              <span className="truncate">{t.meaningOff}</span>
            </div>
          </div>
        </div>

        {/* Clear Mark link if existing */}
        {existing && onDelete && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClear}
              disabled={saving}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.removeMark}</span>
            </button>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 bg-white py-3 text-sm font-bold text-slate-700 hover:bg-gray-50 active:scale-[0.99] transition"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60 transition ${
              status === 'A'
                ? 'bg-absent hover:bg-red-700'
                : status === 'OT'
                  ? 'bg-overtime hover:bg-orange-700'
                  : status === 'Off' || status === 'PL'
                    ? 'bg-weekoff hover:bg-purple-700'
                    : 'bg-present hover:bg-green-700'
            }`}
          >
            <Check className="h-4 w-4" />
            <span>
              {saving
                ? t.saving
                : status === 'OT'
                  ? t.saveOt
                  : status === 'A' || status === 'Off' || status === 'PL'
                    ? t.saveStatus
                    : t.markPresent}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
