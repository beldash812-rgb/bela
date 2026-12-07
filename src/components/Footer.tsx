import { useLanguage } from '../i18n/LanguageContext';
import { TabId } from '../types';

interface FooterProps {
  onSwitchTab: (tab: TabId) => void;
}

export function Footer({ onSwitchTab }: FooterProps) {
  const { t, locale, setIsLanguageModalOpen } = useLanguage();

  return (
    <footer className="bg-light-surface-container-low border-t border-light-outline-variant mt-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="font-headline text-title-md text-light-primary">HUAMANGA PREVIENE</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t('footer.subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-body text-body-sm text-light-on-surface-variant">
          <button
            type="button"
            onClick={() => setIsLanguageModalOpen(true)}
            className="text-light-primary font-semibold hover:underline"
          >
            {locale === 'qu-chanka' ? 'Simi: Quechua chanka – Ayacucho' : 'Idioma: Español'}
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('asistente')}
            className="text-light-secondary hover:underline"
          >
            {t('footer.assistantLink')}
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('directorio')}
            className="text-light-secondary hover:underline"
          >
            {t('footer.directoryLink')}
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('diagnostico')}
            className="text-light-secondary hover:underline"
          >
            {t('footer.qualityLink')}
          </button>
          <span>{t('footer.emergencyLine')}</span>
        </div>
      </div>
    </footer>
  );
}
