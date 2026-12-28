import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Info } from 'lucide-react';
import { CalendarGrid, CalendarMode } from '@/components/calendar/CalendarGrid';
import { AppointmentFormModal } from '@/components/appointment-form/AppointmentFormModal';
import { useAppointmentMutations, useAppointments } from '@/hooks/useAppointments';
import { useTranslation } from '@/hooks/useTranslation';
import { useUiStore } from '@/store/uiStore';
import { Appointment, AppointmentCategory } from '@/types';

const CATEGORIES: AppointmentCategory[] = ['meeting', 'work', 'personal', 'health', 'other'];

export function CalendarView() {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);

  const { data: appointments = [] } = useAppointments();
  const { updateAppointment } = useAppointmentMutations();

  const [mode, setMode] = useState<CalendarMode>('week');
  const [selectedCategory, setSelectedCategory] = useState<AppointmentCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [slotStartIso, setSlotStartIso] = useState<string | undefined>(undefined);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      if (selectedCategory !== 'all' && a.category !== selectedCategory) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.location.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [appointments, selectedCategory, search]);

  const handleReschedule = async (
    appt: Appointment,
    newStartIso: string,
    newEndIso: string
  ) => {
    await updateAppointment.mutateAsync({
      id: appt.id,
      payload: { start_time: newStartIso, end_time: newEndIso },
    });
    addToast(
      language === 'vi'
        ? `Đã dời "${appt.title}" sang thời gian mới`
        : `Rescheduled "${appt.title}"`
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            {t.calendar.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.calendar.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSlotStartIso(undefined);
            setModalOpen(true);
          }}
          className="sakuga-press inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {t.nav.newAppointment}
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {t.common.allCategories}
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.categories[cat]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 border-l-2 border-indigo-600 bg-white px-3.5 py-3 text-sm font-medium text-slate-700">
        <Info className="h-4 w-4 shrink-0 text-indigo-600" />
        <span>{t.calendar.dragHint}</span>
      </div>

      <CalendarGrid
        appointments={filtered}
        mode={mode}
        onModeChange={setMode}
        onReschedule={handleReschedule}
        onSelectAppointment={(appt) => navigate(`/appointments/${appt.id}`)}
        onCreateAtSlot={(iso) => {
          setSlotStartIso(iso);
          setModalOpen(true);
        }}
      />

      <AppointmentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultStartIso={slotStartIso}
      />
    </div>
  );
}
