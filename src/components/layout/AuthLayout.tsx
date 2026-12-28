import { ReactNode } from 'react';
import { Sun, Globe, CheckCircle2 } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t, language, setLanguage } = useTranslation();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] bg-slate-50">
      <a
        href="#auth-content"
        className="skip-link"
      >
        {language === 'vi' ? 'Bỏ qua đến biểu mẫu' : 'Skip to form'}
      </a>

      <section className="hidden lg:flex flex-col justify-between border-r border-slate-200 bg-[#f1eee8] px-12 py-10 xl:px-16">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Sun className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">{t.brand}</p>
            <p className="text-xs text-slate-500">{t.brandTagline}</p>
          </div>
        </div>

        <div className="max-w-xl space-y-6">
          <p className="text-sm font-semibold text-indigo-700">
            {language === 'vi' ? 'CAT · LỊCH TRÌNH CỦA BẠN' : 'CAT · YOUR DAY, IN VIEW'}
          </p>
          <h1 className="max-w-lg text-4xl font-semibold leading-[1.12] tracking-tight text-slate-900 xl:text-5xl">
            {t.auth.heroHeadline}
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-slate-600">{t.auth.heroSub}</p>

          <ul className="space-y-3 pt-1 text-sm text-slate-700">
            {[t.auth.heroFeature1, t.auth.heroFeature2, t.auth.heroFeature3].map((feat) => (
              <li key={feat} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <div className="max-w-lg border-l-2 border-indigo-600 pl-4 py-1">
            <div className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-700 mb-2">
              <span className="inline-flex items-center gap-1.5">
                <Sun className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
                07:00 AM • Morning Digest
              </span>
              <span className="text-slate-500">Web Push + Email</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              {language === 'vi'
                ? '“Chào buổi sáng! Hôm nay bạn có 3 cuộc hẹn: 09:00 Họp lộ trình, 14:00 Review kiến trúc, 17:30 Khám nha khoa.”'
                : '“Good morning! Today you have 3 appointments: 09:00 Client Roadmap Sync, 14:00 Architecture Review, 17:30 Dental Checkup.”'}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {language === 'vi' ? 'Lịch rõ ràng. Ngày chủ động.' : 'A clearer calendar. A calmer day.'}
        </p>
      </section>

      <div className="relative flex min-h-screen flex-col justify-center px-6 py-20 sm:px-12 lg:px-16">
        <div className="absolute right-6 top-6">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'vi' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-700" aria-hidden="true" />
            <span>{language === 'en' ? 'Tiếng Việt' : 'English'}</span>
          </button>
        </div>

        <div className="mx-auto mb-8 flex w-full max-w-md items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Sun className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">{t.brand}</p>
            <p className="text-xs text-slate-500">{t.brandTagline}</p>
          </div>
        </div>

        <main id="auth-content" className="mx-auto w-full max-w-md">
          {children}
        </main>
      </div>
    </div>
  );
}
