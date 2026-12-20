import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  useRequestForgotOtpMutation,
  useResetPasswordMutation,
  useVerifyForgotOtpMutation,
} from '@/services/api';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'PHONE' | 'OTP'>('PHONE');
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [requestOtp, { isLoading: requesting }] = useRequestForgotOtpMutation();
  const [verifyOtp, { isLoading: verifying }] = useVerifyForgotOtpMutation();

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await requestOtp({ phone: phone.trim() }).unwrap();
      setNormalizedPhone(res.data.phone);
      setStep('OTP');
      toast.success(`WhatsApp OTP sent to ${res.data.phone}.`);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to send WhatsApp OTP.');
    }
  };

  const handleVerifyAndEnterDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await verifyOtp({
        phone: normalizedPhone || phone.trim(),
        otp: otp.trim(),
        ...(newPassword.trim() ? { newPassword: newPassword.trim() } : {}),
      }).unwrap();
      toast.success('OTP verified! Opening your dashboard...');
      if (res.data.user.role === 'SUPERADMIN') {
        navigate('/superadmin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Invalid or expired OTP.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <DeynBookLogo darkText />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>
              {step === 'PHONE' ? 'Forgot Password (WhatsApp OTP)' : 'Enter WhatsApp OTP'}
            </CardTitle>
            <CardDescription>
              {step === 'PHONE'
                ? 'Enter your registered phone number to receive a 6-digit WhatsApp OTP and sign straight into your dashboard.'
                : `Enter the 6-digit OTP sent to ${normalizedPhone} to jump straight into your dashboard.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {step === 'PHONE' ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fp-phone">Registered Phone Number *</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="fp-phone"
                      type="tel"
                      className="pl-9 tabular-nums"
                      placeholder="+252 61 500 1234"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={requesting}>
                  {requesting ? 'Sending WhatsApp OTP...' : 'Send WhatsApp OTP'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyAndEnterDashboard} className="space-y-4">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>OTP sent via WhatsApp to {normalizedPhone}.</span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fp-otp">6-Digit WhatsApp OTP *</Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="fp-otp"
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

                <div className="space-y-1.5">
                  <Label htmlFor="fp-new-pass">New Password (Optional — leave blank to enter directly)</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="fp-new-pass"
                      type="password"
                      minLength={8}
                      className="pl-9"
                      placeholder="Optional new password (min 8 chars)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={verifying || otp.length !== 6}>
                  {verifying ? 'Verifying...' : 'Verify OTP & Go Straight to Dashboard'}
                </Button>

                <div className="flex justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('PHONE')}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Change phone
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

            <div className="mt-4 text-center text-xs">
              <Link to="/login" className="text-primary hover:underline">
                Back to Sign In
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const params = new URLSearchParams(window.location.search);
  const [token, setToken] = useState(params.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);
  const [resetPassword, { isLoading }] = useResetPasswordMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await resetPassword({ token: token.trim(), newPassword }).unwrap();
      toast.success('Password reset successfully. You can now sign in.');
      setDone(true);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Reset failed.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <DeynBookLogo darkText />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Reset Password</CardTitle>
            <CardDescription>Paste your reset token and choose a strong new password.</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="space-y-4 text-center">
                <p className="text-sm text-emerald-600 font-medium">
                  Your password has been updated and all old sessions were revoked.
                </p>
                <Button asChild className="w-full">
                  <Link to="/login">Return to Sign In</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Reset Token</Label>
                  <Input value={token} onChange={(e) => setToken(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label>New Password (min 8 chars)</Label>
                  <Input
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Updating...' : 'Reset Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
