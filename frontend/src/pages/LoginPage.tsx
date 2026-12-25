import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { useGetMeQuery, useGetSetupStatusQuery, useLoginMutation } from '@/services/api';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: setupRes } = useGetSetupStatusQuery();
  const { data: meRes } = useGetMeQuery();
  const [login, { isLoading }] = useLoginMutation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (setupRes?.data.needsSetup) {
      navigate('/setup', { replace: true });
    }
  }, [setupRes, navigate]);

  useEffect(() => {
    if (meRes?.data.user) {
      navigate(meRes.data.user.role === 'SUPERADMIN' ? '/superadmin' : '/', { replace: true });
    }
  }, [meRes, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await login({ identifier: identifier.trim(), password }).unwrap();
      toast.success('Ku soo dhawoow DeynBook!');
      if (res.data.user.role === 'SUPERADMIN') {
        navigate('/superadmin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Lambarka ama ereyga sirta ah waa qalad.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F2F8F6] dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-[390px] rounded-[28px] bg-white dark:bg-slate-900 shadow-[0_24px_60px_-18px_rgba(6,78,59,0.18)] border border-emerald-950/5 dark:border-slate-800 overflow-hidden">
        {/* Curved Deep-Emerald Header */}
        <div className="relative h-48 bg-gradient-to-br from-[#042F2E] via-[#064E3B] to-[#115E59] overflow-hidden flex items-center justify-center">
          {/* Subtle organic botanical/glow shapes */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 220"
            className="absolute inset-0 h-full w-full opacity-25 pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
          >
            <circle cx="70" cy="40" r="95" fill="#10B981" fillOpacity="0.22" />
            <circle cx="330" cy="30" r="85" fill="#34D399" fillOpacity="0.16" />
            <path
              d="M40 160 C 90 95, 165 65, 220 20 C 175 85, 155 130, 120 180 Z"
              fill="#059669"
              fillOpacity="0.35"
            />
            <path
              d="M270 155 C 285 95, 330 60, 385 45 C 350 100, 330 135, 305 170 Z"
              fill="#10B981"
              fillOpacity="0.28"
            />
          </svg>

          {/* Centered DeynBook Emblem */}
          <div className="relative z-10 -mt-5 flex flex-col items-center gap-2">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 shadow-lg">
              <svg viewBox="0 0 36 36" className="h-9 w-9" fill="none" aria-hidden="true">
                <rect x="6" y="5" width="24" height="26" rx="5" stroke="white" strokeWidth="2.4" />
                <line x1="11.5" y1="5" x2="11.5" y2="31" stroke="white" strokeWidth="2" strokeOpacity="0.7" />
                <path
                  d="M15.5 18.5L18.5 21.5L24.5 14.5"
                  stroke="#6EE7B7"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <span className="font-heading text-sm font-bold tracking-wide text-white/95">
              DeynBook
            </span>
          </div>

          {/* Sweeping White Curve Wave */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 72"
            preserveAspectRatio="none"
            className="absolute -bottom-px left-0 w-full h-14 text-white dark:text-slate-900"
          >
            <path
              d="M0,26 C85,78 220,58 400,2 L400,72 L0,72 Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Form Body */}
        <div className="px-7 pt-2 pb-8">
          <div className="text-center mb-7">
            <h1 className="font-heading text-2xl font-bold text-[#1B4332] dark:text-emerald-100">
              {t('auth.welcomeBack')}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t('auth.loginSubtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Phone / Email Input */}
            <div className="relative">
              <Phone className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="login-email"
                type="text"
                autoComplete="username"
                placeholder={t('auth.phoneOrEmail')}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="h-12 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-4 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder={t('auth.password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12 w-full rounded-xl bg-[#EEF3F1] dark:bg-slate-800/90 pl-11 pr-11 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 border border-transparent focus:border-[#2D6A5B] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2D6A5B]/20 transition-all"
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

            {/* Forgot Password */}
            <div className="flex justify-end pt-0.5">
              <Link
                to="/forgot-password"
                className="text-xs font-semibold text-[#2D6A5B] dark:text-emerald-400 hover:underline"
              >
                {t('auth.forgotPassword')}
              </Link>
            </div>

            {/* Pill Submit Button */}
            <div className="pt-3">
              <button
                type="submit"
                disabled={isLoading}
                className="h-12 w-full rounded-full bg-[#2D6A5B] hover:bg-[#235448] active:scale-[0.99] text-white font-semibold text-sm shadow-lg shadow-[#2D6A5B]/25 transition-all disabled:opacity-60 disabled:pointer-events-none"
              >
                {isLoading ? t('auth.signingIn') : t('auth.signIn')}
              </button>
            </div>
          </form>

          {/* Bottom Signup Link */}
          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {t('auth.noAccount')}{' '}
            <Link
              to="/register"
              className="font-bold text-[#2D6A5B] dark:text-emerald-400 hover:underline"
            >
              {t('auth.signup')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
