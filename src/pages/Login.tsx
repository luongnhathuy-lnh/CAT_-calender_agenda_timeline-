import { FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Lock, Sparkles, KeyRound, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { useTranslation } from '@/hooks/useTranslation';
import { authService } from '@/services/authService';
import { IS_LIVE_API } from '@/services/apiClient';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

type AuthViewMode = 'login' | 'forgot' | 'reset';

export function Login() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const addToast = useUiStore((s) => s.addToast);
  const [authError, setAuthError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');

  // Forgot / Reset password state
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().email(t.form.validation.invalidEmail),
        password: z.string().min(6, t.form.validation.passwordMin),
      }),
    [t]
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: IS_LIVE_API ? '' : 'minh.nguyen@cat.dev',
      password: IS_LIVE_API ? '' : 'password123',
    },
  });

  const onSubmit = async (values: FormValues) => {
    setAuthError(null);
    try {
      const res = await authService.login(values.email, values.password);
      setSession(res.user, res.access_token);
      addToast(
        language === 'vi' ? 'Đăng nhập thành công!' : 'Signed in successfully!'
      );
      navigate('/');
    } catch {
      setAuthError(
        language === 'vi'
          ? 'Đăng nhập thất bại. Vui lòng kiểm tra email và mật khẩu.'
          : 'Sign in failed. Please check your email and password.'
      );
    }
  };

  const handleDemoLogin = async () => {
    const res = await authService.login('minh.nguyen@cat.dev', 'password123');
    setSession(res.user, res.access_token);
    addToast(
      language === 'vi' ? 'Đã đăng nhập chế độ Demo' : 'Signed in with Demo account',
      'info'
    );
    navigate('/');
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetBusy(true);
    try {
      await authService.forgotPassword(resetEmail.trim());
      addToast(
        language === 'vi'
          ? 'Nếu email tồn tại, mã đặt lại mật khẩu đã được tạo.'
          : 'If the email exists, reset instructions have been sent.',
        'info'
      );
      setViewMode('reset');
    } catch {
      setAuthError(
        language === 'vi' ? 'Không thể gửi yêu cầu lúc này.' : 'Unable to send reset request.'
      );
    } finally {
      setResetBusy(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (newPassword.length < 8 || newPassword.length > 64) {
      setAuthError(
        language === 'vi'
          ? 'Mật khẩu mới phải từ 8 đến 64 ký tự.'
          : 'New password must be 8 to 64 characters.'
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAuthError(
        language === 'vi'
          ? 'Mật khẩu xác nhận không khớp.'
          : 'Confirmation password does not match.'
      );
      return;
    }
    setResetBusy(true);
    try {
      await authService.resetPassword(resetToken.trim(), newPassword);
      addToast(
        language === 'vi'
          ? 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.'
          : 'Password reset successful. Please sign in.'
      );
      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
      setViewMode('login');
    } catch {
      setAuthError(
        language === 'vi'
          ? 'Mã đặt lại không hợp lệ hoặc đã hết hạn.'
          : 'Invalid or expired reset token.'
      );
    } finally {
      setResetBusy(false);
    }
  };

  if (viewMode === 'forgot') {
    return (
      <AuthLayout>
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setViewMode('login');
              }}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.common.back}
            </button>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
              {language === 'vi' ? 'Quên mật khẩu' : 'Forgot password'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {language === 'vi'
                ? 'Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.'
                : 'Enter your registered email to receive a password reset token.'}
            </p>
          </div>

          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t.auth.email}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {authError && (
              <div role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={resetBusy}
              className="sakuga-press w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {language === 'vi' ? 'Gửi yêu cầu đặt lại' : 'Send reset token'}
            </button>
          </form>
        </div>
      </AuthLayout>
    );
  }

  if (viewMode === 'reset') {
    return (
      <AuthLayout>
        <div className="space-y-6">
          <div>
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setViewMode('login');
              }}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.common.back}
            </button>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
              {language === 'vi' ? 'Đặt lại mật khẩu mới' : 'Reset your password'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {language === 'vi'
                ? 'Nhập mã xác nhận và mật khẩu mới (tối thiểu 6 ký tự).'
                : 'Enter your reset token and choose a new password (min 6 characters).'}
            </p>
          </div>

          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {language === 'vi' ? 'Mã đặt lại (Token)' : 'Reset Token'}
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {language === 'vi' ? 'Mật khẩu mới' : 'New password'}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {language === 'vi' ? 'Xác nhận mật khẩu mới' : 'Confirm new password'}
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {authError && (
              <div role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={resetBusy}
              className="sakuga-press w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
            >
              {language === 'vi' ? 'Cập nhật mật khẩu' : 'Update password'}
            </button>
          </form>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            {t.auth.loginTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">{t.auth.loginSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-semibold text-slate-700">
                {t.auth.password}
              </label>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setViewMode('forgot');
                }}
                className="text-sm font-semibold text-indigo-700 hover:text-indigo-800"
              >
                {language === 'vi' ? 'Quên mật khẩu?' : 'Forgot password?'}
              </button>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                {...register('password')}
                className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          {authError && (
            <div role="alert" className="rounded-lg bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="sakuga-press w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            {t.auth.signIn}
          </button>
        </form>

        {!IS_LIVE_API && (
          <button
            type="button"
            onClick={handleDemoLogin}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 py-3 text-sm font-semibold text-amber-800 transition-colors hover:bg-amber-100"
          >
            <Sparkles className="h-4 w-4" />
            {t.auth.demoSignIn}
          </button>
        )}

        <p className="text-center text-sm text-slate-500">
          {t.auth.noAccount}{' '}
          <Link to="/register" className="font-semibold text-indigo-700 hover:text-indigo-800">
            {t.auth.goToRegister}
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
