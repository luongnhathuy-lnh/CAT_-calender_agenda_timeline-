import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, User, Globe } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useTranslation } from '@/hooks/useTranslation';
import { authService } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

const COMMON_TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Asia/Bangkok',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];

export function Register() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const addToast = useUiStore((s) => s.addToast);
  const [registerError, setRegisterError] = useState<string | null>(null);

  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';

  const schema = useMemo(
    () =>
      z
        .object({
          full_name: z.string().trim().min(2, t.form.validation.nameRequired),
          email: z.string().email(t.form.validation.invalidEmail),
          password: z
            .string()
            .min(
              8,
              language === 'vi'
                ? 'Mật khẩu phải từ 8 đến 64 ký tự'
                : 'Password must be 8 to 64 characters'
            )
            .max(
              64,
              language === 'vi'
                ? 'Mật khẩu tối đa 64 ký tự'
                : 'Password must be at most 64 characters'
            ),
          confirm_password: z.string(),
          timezone: z.string().min(1),
        })
        .refine((data) => data.password === data.confirm_password, {
          message:
            language === 'vi'
              ? 'Mật khẩu xác nhận không khớp'
              : 'Confirmation password does not match',
          path: ['confirm_password'],
        }),
    [t, language]
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: '',
      email: '',
      password: '',
      confirm_password: '',
      timezone: COMMON_TIMEZONES.includes(detectedTz) ? detectedTz : 'Asia/Ho_Chi_Minh',
    },
  });

  const onSubmit = async (values: FormValues) => {
    setRegisterError(null);
    try {
      const res = await authService.register({
        email: values.email,
        password: values.password,
        full_name: values.full_name,
        timezone: values.timezone,
      });
      setSession(res.user, res.access_token);
      addToast(
        language === 'vi' ? 'Đăng ký tài khoản thành công!' : 'Account created successfully!'
      );
      navigate('/');
    } catch {
      setRegisterError(
        language === 'vi'
          ? 'Đăng ký thất bại. Email có thể đã được sử dụng.'
          : 'Registration failed. Email may already be in use.'
      );
    }
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            {t.auth.registerTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">{t.auth.registerSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.auth.fullName}
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                {...register('full_name')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {errors.full_name && (
              <p className="mt-1 text-xs text-rose-600">{errors.full_name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.auth.email}
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.auth.password}
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                minLength={8}
                maxLength={64}
                placeholder={language === 'vi' ? 'Từ 8 đến 64 ký tự' : '8–64 characters'}
                {...register('password')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {language === 'vi' ? 'Xác nhận mật khẩu' : 'Confirm password'}
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                minLength={8}
                maxLength={64}
                {...register('confirm_password')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {errors.confirm_password && (
              <p className="mt-1 text-xs text-rose-600">{errors.confirm_password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.auth.timezone}
            </label>
            <div className="relative">
              <Globe className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <select
                {...register('timezone')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {registerError && (
            <div role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {registerError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="sakuga-press w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {t.auth.signUp}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500">
          {t.auth.hasAccount}{' '}
          <Link to="/login" className="font-semibold text-indigo-700 hover:text-indigo-800">
            {t.auth.goToLogin}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
