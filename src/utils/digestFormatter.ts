import { parseISO } from 'date-fns';
import { Appointment, Language } from '@/types';
import { formatTime, isAppointmentToday } from './dateUtils';

export interface MorningDigestContent {
  title: string;
  summaryLine: string;
  items: { id: string; time: string; title: string; location: string }[];
}

export function buildMorningDigest(
  appointments: Appointment[],
  lang: Language,
  userName?: string
): MorningDigestContent {
  const todayScheduled = appointments
    .filter((a) => a.status === 'scheduled' && isAppointmentToday(a.start_time))
    .sort((a, b) => parseISO(a.start_time).getTime() - parseISO(b.start_time).getTime());

  const firstName = userName?.trim().split(' ').slice(-1)[0] || '';
  const items = todayScheduled.map((a) => ({
    id: a.id,
    time: formatTime(a.start_time, lang),
    title: a.title,
    location: a.location,
  }));

  if (lang === 'vi') {
    const greeting = firstName ? `Chào buổi sáng, ${firstName}!` : 'Chào buổi sáng!';
    if (items.length === 0) {
      return {
        title: `${greeting} Lịch hẹn hôm nay`,
        summaryLine: 'Hôm nay bạn chưa có cuộc hẹn nào. Chúc bạn một ngày làm việc hiệu quả!',
        items,
      };
    }
    const previewList = items
      .slice(0, 3)
      .map((i) => `${i.time} ${i.title}`)
      .join(', ');
    const more = items.length > 3 ? ` và ${items.length - 3} lịch hẹn khác` : '';
    return {
      title: `${greeting} Hôm nay bạn có ${items.length} cuộc hẹn`,
      summaryLine: `${previewList}${more}.`,
      items,
    };
  }

  const greeting = firstName ? `Good morning, ${firstName}!` : 'Good morning!';
  if (items.length === 0) {
    return {
      title: `${greeting} Today's Schedule`,
      summaryLine: 'You have no appointments scheduled today. Enjoy your open focus blocks!',
      items,
    };
  }

  const previewList = items
    .slice(0, 3)
    .map((i) => `${i.time} ${i.title}`)
    .join(', ');
  const more = items.length > 3 ? ` (+${items.length - 3} more)` : '';
  return {
    title: `${greeting} Today you have ${items.length} appointment${items.length > 1 ? 's' : ''}`,
    summaryLine: `${previewList}${more}.`,
    items,
  };
}
