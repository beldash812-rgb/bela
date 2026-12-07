import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { TabId } from '../types';
import { CulturalMotif } from './CulturalMotif';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: TabId;
  isOnline: boolean;
  unreadNotifications: number;
  onSwitchTab: (tab: TabId) => void;
  onOpenNotifications: () => void;
}

const NAV_ITEMS: Array<{ id: TabId; key: string; icon: string }> = [
  { id: 'inicio', key: 'nav.inicio', icon: 'home' },
  { id: 'mapa', key: 'nav.mapa', icon: 'map' },
  { id: 'reportar', key: 'nav.reportar', icon: 'add_alert' },
  { id: 'estadisticas', key: 'nav.estadisticas', icon: 'bar_chart' },
  { id: 'oficial', key: 'nav.oficial', icon: 'assured_workload' },
  { id: 'alertas', key: 'nav.alertas', icon: 'thunderstorm' },
  { id: 'directorio', key: 'nav.directorio', icon: 'contact_phone' },
  { id: 'guia', key: 'nav.guia', icon: 'health_and_safety' },
  { id: 'asistente', key: 'nav.asistente', icon: 'support_agent' },
  { id: 'offline', key: 'nav.offline', icon: 'cloud_download' },
];

export function Header({
  activeTab,
  isOnline,
  unreadNotifications,
  onSwitchTab,
  onOpenNotifications,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { locale, setLocale, setIsLanguageModalOpen, t } = useLanguage();

  const handleNavClick = (tab: TabId) => {
    onSwitchTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-light-primary text-light-on-primary border-b border-light-primary-container">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleNavClick('inicio')}
          className="flex items-center gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary rounded min-w-0"
        >
          <div className="w-10 h-10 rounded bg-light-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-light-on-secondary text-headline-sm" aria-hidden="true">
              water_damage
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-headline text-title-lg text-light-on-primary tracking-tight whitespace-nowrap">
                HUAMANGA PREVIENE
              </span>
              <span className="hidden sm:inline-block text-label-sm text-light-on-primary-container font-label whitespace-nowrap">
                · {isOnline ? t('common.online') : t('common.offline')}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-primary-container hidden sm:block truncate">
              {t('header.tagline')}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {/* Visible Language Switcher (Español | Quechua chanka – Ayacucho) */}
          <div
            role="group"
            aria-label={t('language.buttonLabel')}
            className="hidden md:flex items-center rounded border border-light-secondary/40 bg-light-primary-container overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setLocale('es')}
              className={`px-2.5 py-1.5 text-label-sm font-label transition-colors ${
                locale === 'es'
                  ? 'bg-light-secondary text-light-on-secondary font-bold'
                  : 'text-light-on-primary-container hover:bg-light-primary'
              }`}
            >
              Español
            </button>
            <button
              type="button"
              onClick={() => setLocale('qu-chanka')}
              className={`px-2.5 py-1.5 text-label-sm font-label transition-colors whitespace-nowrap ${
                locale === 'qu-chanka'
                  ? 'bg-light-secondary text-light-on-secondary font-bold'
                  : 'text-light-on-primary-container hover:bg-light-primary'
              }`}
            >
              Quechua chanka – Ayacucho
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsLanguageModalOpen(true)}
            aria-label={t('language.buttonLabel')}
            title={t('language.title')}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded bg-light-primary-container text-light-on-primary-container hover:bg-light-secondary transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              translate
            </span>
            <span className="md:hidden font-label text-label-sm">
              {locale === 'qu-chanka' ? 'QU-CH' : 'ES'}
            </span>
            <span className="hidden lg:inline font-label text-label-sm">
              {t('language.buttonLabel')}
            </span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`${t('header.openNotifications')} (${unreadNotifications})`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary-container text-light-on-primary-container hover:bg-light-secondary transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              notifications
            </span>
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-on-accent font-mono text-[11px] flex items-center justify-center tabular-nums">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick('reportar')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-accent text-on-accent font-label text-label-md sm:text-label-lg transition-colors hover:bg-light-tertiary whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              campaign
            </span>
            <span className="sm:hidden">{t('header.reportShort')}</span>
            <span className="hidden sm:inline">{t('header.reportFull')}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={t('header.openMenu')}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary-container text-light-on-primary-container hover:bg-light-secondary transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      <CulturalMotif />

      <nav aria-label="Navegación principal" className="bg-light-primary-container border-t border-light-primary">
        <div
          className={`${
            mobileMenuOpen ? 'flex' : 'hidden'
          } lg:flex max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex-wrap items-center gap-1`}
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-secondary text-light-on-secondary'
                    : 'text-light-on-primary-container hover:bg-light-primary'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{t(item.key)}</span>
              </button>
            );
          })}

          <div className="flex items-center gap-1 lg:ml-auto">
            <button
              type="button"
              onClick={() => handleNavClick('diagnostico')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'diagnostico'
                  ? 'bg-light-secondary text-light-on-secondary'
                  : 'text-light-on-primary-container hover:bg-light-primary'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                fact_check
              </span>
              <span>{t('nav.diagnostico')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'admin'
                  ? 'bg-light-secondary text-light-on-secondary'
                  : 'text-light-on-primary-container hover:bg-light-primary'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>{t('nav.admin')}</span>
            </button>
          </div>
        </div>
      </nav>
    </header>
  );
}
