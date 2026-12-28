import {
  format,
  isSameDay,
  isSameWeek,
  parseISO,
  startOfDay,
  addMinutes,
} from 'date-fns';
import { enUS, vi } from 'date-fns/locale';
import {
  AppointmentCategory,
  AppointmentStatus,
  Language,
  RecurrenceRule,
} from '@/types';

export type DayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';

export function getDayPeriod(date: Date = new Date()): DayPeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 21) return 'evening';
  return 'night';
}

export function getDateLocale(lang: Language) {
  return lang === 'vi' ? vi : enUS;
}

export function formatTime(iso: string, lang: Language = 'en') {
  return format(parseISO(iso), 'HH:mm', { locale: getDateLocale(lang) });
}

export function formatTimeRange(startIso: string, endIso: string) {
  return `${format(parseISO(startIso), 'HH:mm')} – ${format(parseISO(endIso), 'HH:mm')}`;
}

export function formatDateLong(isoOrDate: string | Date, lang: Language) {
  const d = typeof isoOrDate === 'string' ? parseISO(isoOrDate) : isoOrDate;
  return format(d, lang === 'vi' ? "EEEE, dd 'tháng' MM, yyyy" : 'EEEE, MMM d, yyyy', {
    locale: getDateLocale(lang),
  });
}

export function formatDateShort(isoOrDate: string | Date, lang: Language) {
  const d = typeof isoOrDate === 'string' ? parseISO(isoOrDate) : isoOrDate;
  return format(d, lang === 'vi' ? 'dd/MM/yyyy' : 'MMM d, yyyy', {
    locale: getDateLocale(lang),
  });
}

export function toLocalInputValue(iso: string): string {
  const d = parseISO(iso);
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function fromLocalInputValue(value: string): string {
  return new Date(value).toISOString();
}

export function isAppointmentToday(startIso: string): boolean {
  return isSameDay(parseISO(startIso), new Date());
}

export function isAppointmentThisWeek(startIso: string): boolean {
  return isSameWeek(parseISO(startIso), new Date(), { weekStartsOn: 1 });
}

export function getTodayBaseIso(hour: number, minute = 0, dayOffset = 0): string {
  const base = startOfDay(new Date());
  base.setDate(base.getDate() + dayOffset);
  base.setHours(hour, minute, 0, 0);
  return base.toISOString();
}

export function addMinutesIso(iso: string, mins: number): string {
  return addMinutes(parseISO(iso), mins).toISOString();
}

export function formatRecurrenceSummary(rule: RecurrenceRule | undefined, lang: Language): string {
  if (!rule || rule.frequency === 'none') {
    return lang === 'vi' ? 'Không lặp lại' : 'Does not repeat';
  }

  const interval = rule.interval || 1;
  const freqLabel =
    lang === 'vi'
      ? rule.frequency === 'daily'
        ? interval === 1
          ? 'Hằng ngày'
          : `Mỗi ${interval} ngày`
        : rule.frequency === 'weekly'
          ? interval === 1
            ? 'Hằng tuần'
            : `Mỗi ${interval} tuần`
          : interval === 1
            ? 'Hằng tháng'
            : `Mỗi ${interval} tháng`
      : rule.frequency === 'daily'
        ? interval === 1
          ? 'Daily'
          : `Every ${interval} days`
        : rule.frequency === 'weekly'
          ? interval === 1
            ? 'Weekly'
            : `Every ${interval} weeks`
          : interval === 1
            ? 'Monthly'
            : `Every ${interval} months`;

  if (rule.end_type === 'after_count' && rule.count) {
    return lang === 'vi'
      ? `${freqLabel} • ${rule.count} lần`
      : `${freqLabel} • ${rule.count} times`;
  }

  if (rule.end_type === 'on_date' && rule.end_date) {
    return lang === 'vi'
      ? `${freqLabel} • đến ${rule.end_date}`
      : `${freqLabel} • until ${rule.end_date}`;
  }

  return freqLabel;
}

export const CATEGORY_STYLES: Record<
  AppointmentCategory,
  { badge: string; dot: string; border: string; bgSoft: string; text: string }
> = {
  meeting: {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-600',
    border: 'border-l-indigo-600',
    bgSoft: 'bg-indigo-50/90 hover:bg-indigo-100/90 text-indigo-950',
    text: 'text-indigo-700',
  },
  work: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-600',
    border: 'border-l-sky-600',
    bgSoft: 'bg-sky-50/90 hover:bg-sky-100/90 text-sky-950',
    text: 'text-sky-700',
  },
  personal: {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-600',
    border: 'border-l-emerald-600',
    bgSoft: 'bg-emerald-50/90 hover:bg-emerald-100/90 text-emerald-950',
    text: 'text-emerald-700',
  },
  health: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-600',
    border: 'border-l-rose-600',
    bgSoft: 'bg-rose-50/90 hover:bg-rose-100/90 text-rose-950',
    text: 'text-rose-700',
  },
  other: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    dot: 'bg-violet-600',
    border: 'border-l-violet-600',
    bgSoft: 'bg-violet-50/90 hover:bg-violet-100/90 text-violet-950',
    text: 'text-violet-700',
  },
};

export const STATUS_STYLES: Record<AppointmentStatus, string> = {
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200 line-through',
};
