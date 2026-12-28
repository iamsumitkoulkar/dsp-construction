import React, { useEffect, useState } from 'react';
import { KeyRound, Phone, User, Loader2, ShieldAlert } from 'lucide-react';
import type { Labor, SalaryType } from '../../types';
import { useSettings } from '../../contexts/SettingsContext';
import { isValidPin, normalizePhone } from '../../lib/supabase';
import { Modal } from '../Modal';

interface LaborFormModalProps {
  open: boolean;
  onClose: () => void;
  editingLabor?: Labor | null;
  onSave: (payload: {
    name: string;
    phone: string | null;
    salary_type: SalaryType;
    salary_amount: number;
    ot_rate: number;
    loginPin?: string;
  }) => Promise<void>;
}

export const LaborFormModal: React.FC<LaborFormModalProps> = ({
  open,
  onClose,
  editingLabor,
  onSave,
}) => {
  const { settings, t } = useSettings();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [salaryType, setSalaryType] = useState<SalaryType>('daily');
  const [salaryAmount, setSalaryAmount] = useState('');
  const [otRate, setOtRate] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingLabor) {
      setName(editingLabor.name);
      setPhone(editingLabor.phone || '');
      setSalaryType(editingLabor.salary_type);
      setSalaryAmount(String(editingLabor.salary_amount ?? ''));
      setOtRate(String(editingLabor.ot_rate ?? ''));
      setLoginPin('');
    } else {
      setName('');
      setPhone('');
      setSalaryType('daily');
      setSalaryAmount('');
      setOtRate('0');
      setLoginPin('');
    }
  }, [open, editingLabor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    const cleanPhone = normalizePhone(phone);
    if (phone.trim() && cleanPhone.length !== 10) {
      setError(t.invalidPhone);
      return;
    }

    if (loginPin.trim()) {
      if (cleanPhone.length !== 10) {
        setError('A 10-digit phone number is required when setting a Login PIN.');
        return;
      }
      if (!isValidPin(loginPin)) {
        setError(t.invalidPin);
        return;
      }
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        phone: cleanPhone || null,
        salary_type: salaryType,
        salary_amount: Math.max(0, Number(salaryAmount) || 0),
        ot_rate: Math.max(0, Number(otRate) || 0),
        loginPin: loginPin.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save worker.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingLabor ? t.editLabor : t.addLabor}
      variant="center"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t.workerName} *
          </label>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rajesh Patil"
              required
              className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t.phoneNumber}
          </label>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1.5">
            {t.salaryType}
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSalaryType('daily')}
              className={`rounded-xl border-2 py-2 text-xs font-bold transition ${
                salaryType === 'daily'
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-gray-200 bg-white text-slate-600'
              }`}
            >
              {t.daily}
            </button>
            <button
              type="button"
              onClick={() => setSalaryType('monthly')}
              className={`rounded-xl border-2 py-2 text-xs font-bold transition ${
                salaryType === 'monthly'
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-gray-200 bg-white text-slate-600'
              }`}
            >
              {t.monthly}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.salaryAmount} ({settings.currency}) *
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={salaryAmount}
              onChange={(e) => setSalaryAmount(e.target.value)}
              placeholder={salaryType === 'daily' ? '600' : '15000'}
              required
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.otRate} ({settings.currency})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={otRate}
              onChange={(e) => setOtRate(e.target.value)}
              placeholder="100"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3">
          <label className="flex items-center gap-1.5 text-xs font-bold text-blue-900 mb-1">
            <KeyRound className="h-3.5 w-3.5 text-brand" />
            <span>{t.loginPinOptional}</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={loginPin}
            onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={editingLabor ? 'Leave blank to keep unchanged' : 'e.g. 1234'}
            className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-sm font-bold tracking-[0.25em] text-slate-900 placeholder:text-xs placeholder:font-normal placeholder:tracking-normal focus:border-brand focus:outline-none"
          />
          <p className="mt-1.5 text-[11px] text-blue-700 leading-snug">{t.loginPinHint}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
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
  );
};

interface ManagePinModalProps {
  open: boolean;
  onClose: () => void;
  labor: Labor | null;
  onSavePin: (labor: Labor, phone: string, pin: string) => Promise<void>;
}

export const ManagePinModal: React.FC<ManagePinModalProps> = ({
  open,
  onClose,
  labor,
  onSavePin,
}) => {
  const { t } = useSettings();
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !labor) return;
    setPhone(labor.phone || '');
    setPin('');
    setError(null);
  }, [open, labor]);

  if (!labor) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length !== 10) {
      setError(t.invalidPhone);
      return;
    }
    if (!isValidPin(pin)) {
      setError(t.invalidPin);
      return;
    }
    setSaving(true);
    try {
      await onSavePin(labor, cleanPhone, pin);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update PIN.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t.managePinTitle} subtitle={labor.name}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t.phoneNumber}
          </label>
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="9876543210"
            required
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {t.setNewPin}
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="1234"
            required
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-base font-bold tracking-[0.35em] text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-800">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{t.pinUpdatedFallbackNote}</span>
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
            disabled={saving}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{saving ? t.saving : t.save}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
