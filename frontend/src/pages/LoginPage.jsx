import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Mail, Snowflake } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { PasswordInput } from '../components/common/PasswordInput';
import { InstallAppBanner } from '../components/common/InstallAppBanner';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/portal', { replace: true });
    }
  }, [user, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const data = await login(values.email, values.password);
      navigate(data.user.role === 'admin' ? '/admin' : '/portal', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Invalid credentials');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-b from-[#F8FAFC] via-[#F1F5F9] to-[#FEF2F2] flex flex-col items-center justify-center p-4">
      {/* Top-Left & Top-Right Red Half-Circle Corner Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-52 h-52 sm:w-64 sm:h-64 rounded-full bg-[#DC2626]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-52 h-52 sm:w-64 sm:h-64 rounded-full bg-[#B91C1C]"
      />

      {/* Subtle Winter Snowflake Accents */}
      <Snowflake
        aria-hidden="true"
        className="pointer-events-none absolute top-6 left-6 w-5 h-5 text-white/70"
      />
      <Snowflake
        aria-hidden="true"
        className="pointer-events-none absolute top-6 right-6 w-5 h-5 text-white/70"
      />

      <div className="relative z-10 w-full max-w-md space-y-4">
        {/* Jugarr Branding Header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#DC2626] text-white text-xl font-bold shadow-sm">
            J
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171923]">Jugarr</h1>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#E8EAF2] text-[11px] font-medium text-[#747B8C]">
            <Snowflake className="w-3.5 h-3.5 text-[#DC2626]" />
            <span>Client Delivery &amp; Progress Portal</span>
          </div>
        </div>

        <InstallAppBanner />

        {/* Login Card */}
        <div className="w-full bg-white/95 backdrop-blur-sm border border-[#E8EAF2] rounded-2xl shadow-[0_4px_20px_rgba(23,25,35,0.06)] p-6 sm:p-7">
          <h2 className="text-base font-bold text-[#171923] mb-1">Welcome back</h2>
          <p className="text-xs text-[#747B8C] mb-5">
            Sign in with your Jugarr agency or client credentials.
          </p>

          {serverError && (
            <div className="mb-4 px-3 py-2.5 rounded-xl bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8FAFC] border border-[#E8EAF2] rounded-xl focus:outline-none focus:border-[#DC2626]"
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-[#DC2626] mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#334155] mb-1.5">Password</label>
              <PasswordInput
                autoComplete="current-password"
                placeholder="••••••••"
                className="h-10 text-sm bg-[#F8FAFC] border-[#E8EAF2] rounded-xl focus:border-[#DC2626]"
                iconLeft={<Lock className="w-4 h-4 text-[#94A3B8]" />}
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-[#DC2626] mt-1">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" loading={isSubmitting} className="w-full h-10">
              Sign In
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
