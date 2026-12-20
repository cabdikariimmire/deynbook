import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, KeyRound, Lock, Phone, User } from 'lucide-react';
import { toast } from 'sonner';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useRequestRegisterOtpMutation,
  useVerifyRegisterOtpMutation,
} from '@/services/api';

export function RegisterPage() {
  const navigate = useNavigate();
  const [requestOtp, { isLoading: requesting }] = useRequestRegisterOtpMutation();
  const [verifyOtp, { isLoading: verifying }] = useVerifyRegisterOtpMutation();

  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM');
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
      toast.success(`WhatsApp OTP sent to ${res.data.phone}.`);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to send WhatsApp OTP.');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await verifyOtp({ phone: verifiedPhone || form.phone, otp: otp.trim() }).unwrap();
      toast.success('Account verified! Welcome to your DeynBook dashboard.');
      navigate('/', { replace: true });
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'OTP verification failed.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <DeynBookLogo darkText />
          <p className="mt-2 text-sm text-muted-foreground">
            Multi-Tenant Debt Ledger — Register with your WhatsApp Phone Number
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              {step === 'FORM' ? 'Create Your Business Account' : 'Verify WhatsApp OTP'}
            </CardTitle>
            <CardDescription>
              {step === 'FORM'
                ? 'We will send a 6-digit verification code to your WhatsApp number.'
                : `Enter the 6-digit OTP sent via WhatsApp to ${verifiedPhone}.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 'FORM' ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-biz">Business Name *</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-biz"
                      className="pl-9"
                      placeholder="e.g. Hormuud General Trading"
                      value={form.businessName}
                      onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-name">Owner Full Name *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-name"
                      className="pl-9"
                      placeholder="e.g. Hassan Ali"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-phone">WhatsApp Phone Number *</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-phone"
                      type="tel"
                      className="pl-9 tabular-nums"
                      placeholder="+252 61 500 1234"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-pass">Password (min 8 chars) *</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-pass"
                      type="password"
                      minLength={8}
                      className="pl-9"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Currency</Label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="SOS">SOS (Sh)</option>
                      <option value="KES">KES (KSh)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Language</Label>
                    <select
                      value={form.defaultLanguage}
                      onChange={(e) =>
                        setForm({ ...form, defaultLanguage: e.target.value as 'so' | 'en' })
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="so">Somali</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={requesting}>
                  {requesting ? 'Sending WhatsApp OTP...' : 'Send WhatsApp OTP'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Check your WhatsApp messages on {verifiedPhone} for your 6-digit code.</span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-otp">6-Digit OTP Code</Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="reg-otp"
                      inputMode="numeric"
                      maxLength={6}
                      className="pl-9 text-center font-mono text-xl tracking-[0.4em]"
                      placeholder="000000"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={verifying || otp.length !== 6}>
                  {verifying ? 'Verifying & Creating Workspace...' : 'Verify OTP & Open Dashboard'}
                </Button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('FORM')}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Change number
                  </button>
                  <button
                    type="button"
                    disabled={requesting}
                    onClick={handleRequestOtp}
                    className="font-semibold text-primary hover:underline"
                  >
                    Resend OTP
                  </button>
                </div>
              </form>
            )}

            <div className="mt-5 text-center text-xs text-muted-foreground">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-primary hover:underline">
                Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
