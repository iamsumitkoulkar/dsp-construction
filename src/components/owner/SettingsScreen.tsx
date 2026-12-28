import React, { useState } from 'react';
import {
  Building2,
  Languages,
  Download,
  LogOut,
  ShieldCheck,
  Smartphone,
  Check,
  Settings as SettingsIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { DspLogo } from '../DspLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsScreenProps {
  installPrompt: BeforeInstallPromptEvent | null;
  onInstallApp: () => void;
  onExportLabors: () => Promise<void>;
  onExportAttendance: () => Promise<void>;
  onExportCashbook: () => Promise<void>;
  onSignOut: () => void;
  onToast: (type: 'success' | 'error', text: string) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  installPrompt,
  onInstallApp,
  onExportLabors,
  onExportAttendance,
  onExportCashbook,
  onSignOut,
  onToast,
}) => {
  const { user, profile } = useAuth();
  const { settings, t, updateSettings } = useSettings();
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [currency, setCurrency] = useState(settings.currency);
  const [exporting, setExporting] = useState<string | null>(null);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      businessName: businessName.trim() || 'DSP Construction',
      currency: currency || '₹',
    });
    onToast('success', t.settingsSaved);
  };

  const runExport = async (key: string, fn: () => Promise<void>) => {
    setExporting(key);
    try {
      await fn();
      onToast('success', 'CSV downloaded!');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 pb-nav">
      <header className="sticky top-0 z-20 bg-brand text-white shadow-md safe-top">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3.5">
          <div>
            <h1 className="text-[17px] font-extrabold leading-tight">
              {settings.businessName || t.appName}
            </h1>
            <p className="text-xs font-medium text-blue-100">{t.settings}</p>
          </div>
          <SettingsIcon className="h-5 w-5 text-blue-100" />
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4 space-y-4">
        {/* General Settings Card */}
        <form
          onSubmit={handleSaveGeneral}
          className="rounded-2xl bg-white p-4 shadow-card border border-gray-100 space-y-3.5"
        >
          <div className="flex items-center gap-3 pb-2 border-b border-gray-100">
            <DspLogo size={40} className="rounded-xl shrink-0" />
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">{t.businessSiteName}</h2>
              <p className="text-xs text-slate-500">Shown in header & PDF reports</p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {t.businessSiteName}
            </label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="DSP Construction"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t.currency}</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-brand focus:bg-white focus:outline-none"
            >
              <option value="₹">₹ (INR - Indian Rupee)</option>
              <option value="$">$ (USD)</option>
              <option value="AED ">AED</option>
            </select>
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-sm font-bold text-white hover:bg-brand-dark transition"
          >
            <Check className="h-4 w-4" />
            <span>{t.save}</span>
          </button>
        </form>

        {/* Language Toggle Card */}
        <section className="rounded-2xl bg-white p-4 shadow-card border border-gray-100">
          <div className="flex items-center gap-2 mb-3">
            <Languages className="h-4.5 w-4.5 text-brand" />
            <h2 className="text-sm font-extrabold text-slate-900">{t.language}</h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => updateSettings({ language: 'en' })}
              className={`rounded-xl border-2 py-2.5 text-sm font-bold transition ${
                settings.language === 'en'
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-gray-200 bg-white text-slate-600 hover:bg-gray-50'
              }`}
            >
              {t.english}
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ language: 'mr' })}
              className={`rounded-xl border-2 py-2.5 text-sm font-bold transition ${
                settings.language === 'mr'
                  ? 'border-brand bg-blue-50 text-brand'
                  : 'border-gray-200 bg-white text-slate-600 hover:bg-gray-50'
              }`}
            >
              {t.marathi}
            </button>
          </div>
        </section>

        {/* PWA Install Prompt Card */}
        {installPrompt && (
          <section className="rounded-2xl bg-gradient-to-r from-blue-600 to-blue-800 p-4 text-white shadow-card">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Smartphone className="h-6 w-6 shrink-0 text-amber-300" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">{t.installApp}</p>
                  <p className="text-xs text-blue-100">{t.installAppHint}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onInstallApp}
                className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-brand hover:bg-blue-50 transition"
              >
                {t.installBtn}
              </button>
            </div>
          </section>
        )}

        {/* Backup / Export CSV */}
        <section className="rounded-2xl bg-white p-4 shadow-card border border-gray-100 space-y-2.5">
          <div className="flex items-center gap-2 mb-1">
            <Download className="h-4.5 w-4.5 text-brand" />
            <h2 className="text-sm font-extrabold text-slate-900">{t.backupExport}</h2>
          </div>
          <p className="text-xs text-slate-500 pb-1">{t.exportAllHint}</p>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => runExport('labors', onExportLabors)}
            className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:border-blue-200 transition disabled:opacity-50"
          >
            <span>{t.exportLaborsCsv}</span>
            <Download className="h-4 w-4 text-brand" />
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => runExport('attendance', onExportAttendance)}
            className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:border-blue-200 transition disabled:opacity-50"
          >
            <span>{t.exportAttendanceCsv}</span>
            <Download className="h-4 w-4 text-brand" />
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => runExport('cashbook', onExportCashbook)}
            className="flex w-full items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:border-blue-200 transition disabled:opacity-50"
          >
            <span>{t.exportCashbookCsv}</span>
            <Download className="h-4 w-4 text-brand" />
          </button>
        </section>

        {/* Account Info & Sign Out */}
        <section className="rounded-2xl bg-white p-4 shadow-card border border-gray-100 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-brand">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">{t.accountInfo}</p>
              <p className="text-sm font-bold text-slate-900 truncate">{user?.email || '-'}</p>
              <p className="text-[11px] font-semibold text-brand">
                {t.role}: {profile?.role === 'owner' ? t.roleOwner : t.roleWorker}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-sm font-bold text-red-600 hover:bg-red-100 transition"
          >
            <LogOut className="h-4 w-4" />
            <span>{t.signOut}</span>
          </button>
        </section>
      </main>
    </div>
  );
};
