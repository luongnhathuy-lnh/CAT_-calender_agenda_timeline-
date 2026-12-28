import { useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  differenceInMinutes,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  setHours,
  setMinutes,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import { ChevronLeft, ChevronRight, MapPin, Repeat } from 'lucide-react';
import { Appointment } from '@/types';
import { useTranslation } from '@/hooks/useTranslation';
import { CATEGORY_STYLES, formatTime, getDateLocale } from '@/utils/dateUtils';

export type CalendarMode = 'day' | 'week' | 'month';

interface CalendarGridProps {
  appointments: Appointment[];
  mode: CalendarMode;
  onModeChange: (mode: CalendarMode) => void;
  onReschedule: (appt: Appointment, newStartIso: string, newEndIso: string) => void;
  onSelectAppointment: (appt: Appointment) => void;
  onCreateAtSlot: (startIso: string) => void;
}

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 06:00 to 21:00

export function CalendarGrid({
  appointments,
  mode,
  onModeChange,
  onReschedule,
  onSelectAppointment,
  onCreateAtSlot,
}: CalendarGridProps) {
  const { t, language } = useTranslation();
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const locale = getDateLocale(language);

  const navigatePrev = () => {
    if (mode === 'day') setCursorDate((d) => addDays(d, -1));
    else if (mode === 'week') setCursorDate((d) => subWeeks(d, 1));
    else setCursorDate((d) => subMonths(d, 1));
  };

  const navigateNext = () => {
    if (mode === 'day') setCursorDate((d) => addDays(d, 1));
    else if (mode === 'week') setCursorDate((d) => addWeeks(d, 1));
    else setCursorDate((d) => addMonths(d, 1));
  };

  const handleDropOnDayAndHour = (targetDay: Date, targetHour?: number) => {
    setDragOverKey(null);
    if (!draggedId) return;
    const appt = appointments.find((a) => a.id === draggedId);
    setDraggedId(null);
    if (!appt) return;

    const oldStart = parseISO(appt.start_time);
    const oldEnd = parseISO(appt.end_time);
    const durationMins = Math.max(30, differenceInMinutes(oldEnd, oldStart));

    let nextStart = new Date(targetDay);
    if (targetHour !== undefined) {
      nextStart = setHours(setMinutes(nextStart, 0), targetHour);
    } else {
      nextStart = setHours(
        setMinutes(nextStart, oldStart.getMinutes()),
        oldStart.getHours()
      );
    }
    const nextEnd = new Date(nextStart.getTime() + durationMins * 60_000);
    onReschedule(appt, nextStart.toISOString(), nextEnd.toISOString());
  };

  const headerTitle =
    mode === 'day'
      ? format(cursorDate, language === 'vi' ? 'dd MMMM, yyyy' : 'MMMM d, yyyy', { locale })
      : mode === 'week'
        ? `${format(startOfWeek(cursorDate, { weekStartsOn: 1 }), 'dd MMM', { locale })} – ${format(
          endOfWeek(cursorDate, { weekStartsOn: 1 }),
          'dd MMM, yyyy',
          { locale }
        )}`
        : format(cursorDate, 'MMMM yyyy', { locale });

  const renderMonthView = () => {
    const monthStart = startOfMonth(cursorDate);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(endOfMonth(cursorDate), { weekStartsOn: 1 });

    const days: Date[] = [];
    let d = gridStart;
    while (d <= gridEnd) {
      days.push(d);
      d = addDays(d, 1);
    }

    const weekDayHeaders = Array.from({ length: 7 }, (_, i) =>
      format(addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i), 'EEE', { locale })
    );

    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {weekDayHeaders.map((label) => (
            <div
              key={label}
              className="py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {days.map((day) => {
            const key = format(day, 'yyyy-MM-dd');
            const isToday = isSameDay(day, new Date());
            const inMonth = isSameMonth(day, cursorDate);
            const dayAppts = appointments
              .filter((a) => isSameDay(parseISO(a.start_time), day))
              .sort((a, b) => parseISO(a.start_time).getTime() - parseISO(b.start_time).getTime());

            return (
              <div
                key={key}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverKey(key);
                }}
                onDragLeave={() => setDragOverKey(null)}
                onDrop={() => handleDropOnDayAndHour(day)}
                onClick={() => {
                  const slot = setHours(setMinutes(new Date(day), 0), 9);
                  onCreateAtSlot(slot.toISOString());
                }}
                className={`min-h-28 sm:min-h-32 p-1.5 sm:p-2 transition cursor-pointer ${!inMonth ? 'bg-slate-50/60 text-slate-400' : 'bg-white'
                  } ${dragOverKey === key ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-400' : ''}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday
                        ? 'bg-indigo-600 text-white'
                        : inMonth
                          ? 'text-slate-700'
                          : 'text-slate-400'
                      }`}
                  >
                    {format(day, 'd')}
                  </span>
                </div>

                <div className="space-y-1">
                  {dayAppts.slice(0, 3).map((appt) => {
                    const style = CATEGORY_STYLES[appt.category];
                    return (
                      <div
                        key={appt.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedId(appt.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAppointment(appt);
                        }}
                        className={`rounded-md border-l-2 px-1.5 py-1 text-[11px] font-medium truncate cursor-grab active:cursor-grabbing ${style.bgSoft} ${style.border} ${appt.status === 'cancelled' ? 'opacity-50 line-through' : ''
                          }`}
                      >
                        <span className="font-mono-time mr-1 opacity-75">
                          {formatTime(appt.start_time, language)}
                        </span>
                        {appt.title}
                      </div>
                    );
                  })}
                  {dayAppts.length > 3 && (
                    <div className="px-1 text-[10px] font-semibold text-slate-500">
                      +{dayAppts.length - 3} {t.calendar.moreCount}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderTimeGrid = (days: Date[]) => {
    return (
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <div className="min-w-[640px]">
          {/* Header Row */}
          <div
            className="grid border-b border-slate-200 bg-slate-50"
            style={{ gridTemplateColumns: `68px repeat(${days.length}, minmax(0, 1fr))` }}
          >
            <div className="p-3 text-center text-[11px] font-semibold text-slate-400">
              GMT{format(new Date(), 'XXX')}
            </div>
            {days.map((day) => {
              const isToday = isSameDay(day, new Date());
              return (
                <div
                  key={day.toISOString()}
                  className={`border-l border-slate-200 py-2.5 px-2 text-center ${isToday ? 'bg-indigo-50/50' : ''
                    }`}
                >
                  <div className="text-[11px] font-semibold uppercase text-slate-500">
                    {format(day, 'EEE', { locale })}
                  </div>
                  <div
                    className={`mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${isToday ? 'bg-indigo-600 text-white' : 'text-slate-800'
                      }`}
                  >
                    {format(day, 'd')}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hourly Rows */}
          <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100">
            {HOURS.map((hour) => (
              <div
                key={hour}
                className="grid min-h-16"
                style={{ gridTemplateColumns: `68px repeat(${days.length}, minmax(0, 1fr))` }}
              >
                <div className="font-mono-time px-2 py-1.5 text-right text-[11px] font-medium text-slate-400">
                  {String(hour).padStart(2, '0')}:00
                </div>
                {days.map((day) => {
                  const slotKey = `${format(day, 'yyyy-MM-dd')}-${hour}`;
                  const slotAppts = appointments.filter((a) => {
                    const start = parseISO(a.start_time);
                    return isSameDay(start, day) && start.getHours() === hour;
                  });

                  return (
                    <div
                      key={slotKey}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverKey(slotKey);
                      }}
                      onDragLeave={() => setDragOverKey(null)}
                      onDrop={() => handleDropOnDayAndHour(day, hour)}
                      onClick={() => {
                        const slot = setHours(setMinutes(new Date(day), 0), hour);
                        onCreateAtSlot(slot.toISOString());
                      }}
                      className={`border-l border-slate-100 p-1 transition cursor-pointer hover:bg-slate-50/70 ${dragOverKey === slotKey
                          ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-400'
                          : ''
                        }`}
                    >
                      <div className="space-y-1">
                        {slotAppts.map((appt) => {
                          const style = CATEGORY_STYLES[appt.category];
                          return (
                            <div
                              key={appt.id}
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                setDraggedId(appt.id);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectAppointment(appt);
                              }}
                              className={`rounded-lg border-l-4 px-2 py-1.5 text-xs shadow-xs cursor-grab active:cursor-grabbing ${style.bgSoft} ${style.border} ${appt.status === 'cancelled' ? 'opacity-50 line-through' : ''
                                }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-semibold truncate flex items-center gap-1">
                                  {appt.recurrence?.frequency !== 'none' && (
                                    <Repeat className="h-3 w-3 shrink-0 opacity-75" />
                                  )}
                                  <span className="truncate">{appt.title}</span>
                                </span>
                                <span className="font-mono-time text-[10px] opacity-75 shrink-0">
                                  {formatTime(appt.start_time, language)}
                                </span>
                              </div>
                              {appt.location && mode === 'day' && (
                                <div className="mt-0.5 flex items-center gap-1 text-[11px] opacity-80 truncate">
                                  <MapPin className="h-3 w-3 shrink-0" />
                                  {appt.location}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const weekStart = startOfWeek(cursorDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={navigatePrev}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="rounded-lg px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t.common.today}
            </button>
            <button
              type="button"
              onClick={navigateNext}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 capitalize">
            {headerTitle}
          </h2>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {(
            [
              { id: 'day', label: t.calendar.dayView },
              { id: 'week', label: t.calendar.weekView },
              { id: 'month', label: t.calendar.monthView },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onModeChange(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${mode === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'month' && renderMonthView()}
      {mode === 'week' && renderTimeGrid(weekDays)}
      {mode === 'day' && renderTimeGrid([cursorDate])}
    </div>
  );
}
