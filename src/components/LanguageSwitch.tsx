import { Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const { language, toggleLanguage, t } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={`Switch language to ${t.common.switchTo}`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
    >
      <Globe className="h-3.5 w-3.5 text-indigo-600" />
      <span>{compact ? (language === 'en' ? 'EN / தமிழ்' : 'தமிழ் / EN') : t.common.switchTo}</span>
    </button>
  );
}
