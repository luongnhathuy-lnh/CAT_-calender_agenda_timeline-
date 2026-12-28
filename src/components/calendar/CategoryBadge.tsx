import { useTranslation } from '@/hooks/useTranslation';
import { AppointmentCategory, AppointmentStatus } from '@/types';
import { CATEGORY_STYLES, STATUS_STYLES } from '@/utils/dateUtils';

export function CategoryBadge({ category }: { category: AppointmentCategory }) {
  const { t } = useTranslation();
  const style = CATEGORY_STYLES[category];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {t.categories[category]}
    </span>
  );
}

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { t } = useTranslation();
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {t.statuses[status]}
    </span>
  );
}
