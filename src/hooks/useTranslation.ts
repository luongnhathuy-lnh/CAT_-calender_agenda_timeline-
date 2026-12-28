import { translations } from '@/i18n/translations';
import { useUiStore } from '@/store/uiStore';

export function useTranslation() {
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);
  return {
    t: translations[language],
    language,
    setLanguage,
  };
}
