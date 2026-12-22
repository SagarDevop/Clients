import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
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
    <div className="min-h-screen bg-[#F5F6FC] flex flex-col items-center justify-center p-4 gap-3">
      <div className="w-full max-w-md">
        <InstallAppBanner />
      </div>
      <div className="w-full max-w-md bg-white border border-[#E8EAF2] rounded-2xl shadow-[0_2px_10px_rgba(23,25,35,0.04)] p-6 sm:p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-[#DC2626] text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#171923] leading-tight">Client Portal</h1>
            <p className="text-xs text-[#747B8C]">Agency Delivery & Progress Management</p>
          </div>
        </div>

        <h2 className="text-base font-semibold text-[#0F172A] mb-1">Sign in to your account</h2>
        <p className="text-xs text-[#64748B] mb-5">
          Enter your agency or client credentials to continue.
        </p>

        {serverError && (
          <div className="mb-4 px-3 py-2.5 rounded-md bg-[#FEE2E2] border border-[#FECACA] text-xs text-[#B91C1C]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#334155] mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                className="w-full h-10 pl-9 pr-3 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#172B4D]"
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
              className="h-10 text-sm"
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
  );
}
