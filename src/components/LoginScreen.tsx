import React, { useState } from 'react';
import { Phone, KeyRound, Mail, Lock, ShieldCheck, HardHat, Languages, AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { isValidPin, normalizePhone } from '../lib/supabase';
import { DspLogo } from './DspLogo';

export const LoginScreen: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, signInWorkerWithPin, isConfigured } = useAuth();
  const { settings, t, toggleLanguage } = useSettings();

  const [mode, setMode] = useState<'owner' | 'worker'>('owner');
  const [ownerAuthMode, setOwnerAuthMode] = useState<'signin' | 'signup'>('signin');

  // Owner fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Worker fields
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    const { error } = await signInWithGoogle();
    if (error) {
      setErrorMsg(error);
      setSubmitting(false);
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter email and password.');
      return;
    }
    setSubmitting(true);
    if (ownerAuthMode === 'signin') {
      const { error } = await signInWithEmail(email, password);
      if (error) setErrorMsg(error);
    } else {
      const { error, needsConfirm } = await signUpWithEmail(email, password);
      if (error) setErrorMsg(error);
      else if (needsConfirm) {
        setInfoMsg('Account created! Please check your email to confirm your address before signing in.');
      }
    }
    setSubmitting(false);
  };

  const handleWorkerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length !== 10) {
      setErrorMsg(t.invalidPhone);
      return;
    }
    if (!isValidPin(pin)) {
      setErrorMsg(t.invalidPin);
      return;
    }
    setSubmitting(true);
    const { error } = await signInWorkerWithPin(cleanPhone, pin);
    if (error) {
      setErrorMsg(error);
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {/* Royal Blue Header */}
      <header className="bg-brand text-white safe-top pb-14 pt-6 px-5 rounded-b-[2rem] shadow-md">
        <div className="mx-auto max-w-md flex items-center justify-between mb-6">
          <div className="flex items-center gap-2 text-xs font-semibold bg-white/15 px-3 py-1.5 rounded-full">
            <HardHat className="h-3.5 w-3.5 text-amber-300" />
            <span>{t.subtitle}</span>
          </div>
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold transition"
          >
            <Languages className="h-3.5 w-3.5" />
            {settings.language === 'en' ? 'मराठी' : 'English'}
          </button>
        </div>
        <div className="mx-auto max-w-md flex flex-col items-center text-center">
          <div className="mb-3 rounded-3xl p-1 bg-white/15 shadow-lg">
            <DspLogo size={76} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{settings.businessName || t.appName}</h1>
          <p className="mt-1 text-sm text-blue-100 font-medium">{t.subtitle}</p>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 px-4 -mt-9 pb-8">
        <div className="mx-auto max-w-md">
          {!isConfigured && (
            <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-card">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-sm mb-1">{t.configRequiredTitle}</p>
                  <p>{t.configRequiredDesc}</p>
                </div>
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-white p-5 shadow-card border border-gray-100">
            {/* Role Tabs */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 mb-5">
              <button
                type="button"
                onClick={() => {
                  setMode('owner');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition ${
                  mode === 'owner'
                    ? 'bg-white text-brand shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{t.ownerLogin}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('worker');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition ${
                  mode === 'worker'
                    ? 'bg-white text-brand shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HardHat className="h-4 w-4" />
                <span>{t.workerLogin}</span>
              </button>
            </div>

            {errorMsg && (
              <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                {infoMsg}
              </div>
            )}

            {mode === 'owner' ? (
              <div>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={submitting || !isConfigured}
                  className="flex w-full items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-slate-800 shadow-sm hover:bg-gray-50 active:scale-[0.99] disabled:opacity-50 transition"
                >
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>{t.continueWithGoogle}</span>
                </button>

                <div className="my-4 flex items-center gap-3 text-xs text-slate-400 font-medium">
                  <div className="h-px flex-1 bg-gray-200" />
                  <span>{t.orWithEmail}</span>
                  <div className="h-px flex-1 bg-gray-200" />
                </div>

                <form onSubmit={handleOwnerSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.email}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      {t.password}
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        minLength={6}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !isConfigured}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark active:scale-[0.99] disabled:opacity-50 transition"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{ownerAuthMode === 'signin' ? t.signIn : t.createAccount}</span>
                  </button>
                </form>

                <div className="mt-4 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOwnerAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'));
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs font-semibold text-brand hover:underline"
                  >
                    {ownerAuthMode === 'signin' ? `${t.createAccount}?` : `${t.signIn}?`}
                  </button>
                  <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                    {t.ownerAccessNote}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleWorkerSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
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
                      required
                      className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-3.5 py-3 text-base font-semibold tracking-wider text-slate-900 placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    {t.fourDigitPin}
                  </label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      required
                      className="w-full rounded-xl border border-gray-200 bg-gray-50/70 pl-10 pr-3.5 py-3 text-lg font-bold tracking-[0.4em] text-slate-900 placeholder:text-slate-400 focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !isConfigured}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-dark active:scale-[0.99] disabled:opacity-50 transition"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t.signIn}</span>
                </button>

                <p className="text-[11px] text-slate-500 text-center leading-relaxed pt-1">
                  {t.workerLoginHint}
                </p>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
