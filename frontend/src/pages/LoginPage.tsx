import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { DeynBookLogo } from '@/components/shared/DeynBookLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useGetSetupStatusQuery, useLoginMutation } from '@/services/api';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: setupRes } = useGetSetupStatusQuery();
  const [login, { isLoading }] = useLoginMutation();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (setupRes?.data.needsSetup) {
      navigate('/setup', { replace: true });
    }
  }, [setupRes, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await login({ identifier: identifier.trim(), password }).unwrap();
      toast.success('Signed in successfully.');
      if (res.data.user.role === 'SUPERADMIN') {
        navigate('/superadmin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Invalid credentials.');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <DeynBookLogo darkText />
          <p className="mt-2 text-sm text-muted-foreground">{t('app.tagline')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t('auth.signIn')}</CardTitle>
            <CardDescription>
              Sign in with your registered Phone Number or Email and password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Phone Number or Email</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="text"
                    autoComplete="username"
                    className="pl-9"
                    placeholder="+252 61 500 1234 or owner@business.so"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password">{t('auth.password')}</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {t('auth.forgotPassword')} (WhatsApp OTP)
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    className="pl-9"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? 'Signing in...' : t('auth.signIn')}
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-border text-center text-xs text-muted-foreground space-y-1.5">
              <p>
                New business?{' '}
                <Link to="/register" className="font-semibold text-primary hover:underline">
                  Register with WhatsApp Number (OTP)
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
