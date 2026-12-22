import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Phone,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  useRequestRegisterOtpMutation,
  useVerifyRegisterOtpMutation,
} from '@/services/api';

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [requestOtp, { isLoading: requesting }] = useRequestRegisterOtpMutation();
  const [verifyOtp, { isLoading: verifying }] = useVerifyRegisterOtpMutation();

  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    businessName: '',
    fullName: '',
    phone: '',
    password: '',
    currency: 'USD',
    timezone: 'Africa/Mogadishu',
    defaultLanguage: 'so' as 'so' | 'en',
  });
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [otp, setOtp] = useState('');

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await requestOtp(form).unwrap();
      setVerifiedPhone(res.data.phone);
      setStep('OTP');
      toast.success(`WhatsApp OTP waxaa loo diray ${res.data.phone}.`);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Dirista WhatsApp OTP way fashilantay.');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await verifyOtp({ phone: verifiedPhone || form.phone, otp: otp.trim() }).unwrap();
      toast.success('Akoonkaaga waa la xaqiijiyay! Ku soo dhawoow DeynBook.');
      navigate('/', { replace: true });
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'OTP-ga waa qalad ama wuu dhacay.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F8F6] dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="relative w-full max-w-[390px] rounded-[28px] bg-white dark:bg-slate-900 shadow-[0_24px_60px_-18px_rgba(6,78,59,0.18)] border border-emerald-950/5 dark:border-slate-800 overflow-hidden px-7 pt-6 pb-8">
        {/* Subtle decorative emerald corner accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          className="pointer-events-none absolute -top-4 -right-4 h-28 w-28 opacity-20 text-[#2D6A5B]"
        >
          <path
            d="M110 10 C 60 15, 30 50, 25 105 C 75 95, 105 65, 110 10 Z"
            fill="currentColor"
          />
        </svg>

        {/* Top Back Button */}
        <div className="relative z-10 flex items-center justify-between mb-3">
          {step === 'OTP' ? (
            <button
              type="button"
              onClick={() => setStep('FORM')}
              aria-label="Back"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF3F1] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-100 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : (
            <Link
              to="/login"
              aria-label="Back to login"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF3F1] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-100 dark:hover:bg-slate-700 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
          )}
        </div>

        {/* Heading */}
        <div className="relative z-10 text-center mb-6">
          <h1 className="font-heading text-2xl font-bold text-[#1B4332] dark:text-emerald-100">
            {step === 'FORM' ? t('auth.registerTitle') : t('auth.verifyOtpTitle')}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {step === 'FORM'
              ? t('auth.registerSubtitle')
              : `${verifiedPhone}`}
          </p>
        </div>

        {step === 'FORM' ? (
          <form onSubmit={handleRequestOtp} className="space-y-3">
            {/* Business Name */}
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-biz"
                type="text"
                placeholder={t('auth.businessName')}
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                required
                className="h-11 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-4 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
              />
            </div>

            {/* Full Name */}
            <div className="relative">
              <User className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-name"
                type="text"
                placeholder={t('auth.fullName')}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
                className="h-11 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-4 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
              />
            </div>

            {/* WhatsApp Phone */}
            <div className="relative">
              <Phone className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-phone"
                type="tel"
                placeholder={t('auth.whatsappPhone')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                className="h-11 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-4 text-sm tabular-nums text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
              />
            </div>

            {/* Password */}
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-pass"
                type={showPassword ? 'text' : 'password'}
                minLength={8}
                placeholder={t('auth.passwordMin')}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                className="h-11 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-11 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {/* Currency & Language */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                aria-label="Currency"
                className="h-10 rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 border border-transparent focus:border-[#2D6A5B] focus:outline-none"
              >
                <option value="USD">USD ($)</option>
                <option value="SOS">SOS (Sh)</option>
                <option value="KES">KES (KSh)</option>
                <option value="EUR">EUR (€)</option>
              </select>
              <select
                value={form.defaultLanguage}
                onChange={(e) =>
                  setForm({ ...form, defaultLanguage: e.target.value as 'so' | 'en' })
                }
                aria-label="Language"
                className="h-10 rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 border border-transparent focus:border-[#2D6A5B] focus:outline-none"
              >
                <option value="so">Af-Soomaali</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Pill Submit Button */}
            <div className="pt-3">
              <button
                type="submit"
                disabled={requesting}
                className="h-12 w-full rounded-full bg-[#2D6A5B] hover:bg-[#235448] active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-[#2D6A5B]/25 transition-all disabled:opacity-60 disabled:pointer-events-none"
              >
                {requesting ? t('auth.sendingOtp') : t('auth.signup')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D6A5B]" />
              <span>Ka hubi fariimaha WhatsApp ee {verifiedPhone} koodka 6-da lambar.</span>
            </div>

            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="reg-otp"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                className="h-12 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-10 pr-4 text-center font-mono text-xl tracking-[0.4em] text-slate-800 dark:text-slate-100 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20"
              />
            </div>

            <button
              type="submit"
              disabled={verifying || otp.length !== 6}
              className="h-12 w-full rounded-full bg-[#2D6A5B] hover:bg-[#235448] active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-[#2D6A5B]/25 transition-all disabled:opacity-60 disabled:pointer-events-none"
            >
              {verifying ? t('auth.verifying') : t('auth.verifyContinue')}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setStep('FORM')}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
              >
                {t('auth.changeNumber')}
              </button>
              <button
                type="button"
                disabled={requesting}
                onClick={handleRequestOtp}
                className="font-semibold text-[#2D6A5B] dark:text-emerald-400 hover:underline"
              >
                {t('auth.resendOtp')}
              </button>
            </div>
          </form>
        )}

        {/* Bottom Login Link */}
        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {t('auth.haveAccount')}{' '}
          <Link
            to="/login"
            className="font-bold text-[#2D6A5B] dark:text-emerald-400 hover:underline"
          >
            {t('auth.loginLink')}
          </Link>
        </p>
      </div>
    </div>
  );
}
