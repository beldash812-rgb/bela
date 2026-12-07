import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../i18n/LanguageContext';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const { t } = useLanguage();

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors whitespace-nowrap shrink-0"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          install_mobile
        </span>
        <span>{t('pwa.installApp')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-primary-container text-light-on-primary-container font-label text-label-md hover:bg-light-secondary transition-colors whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            install_mobile
          </span>
          <span>{t('pwa.installIOS')}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-md bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant p-6 shadow-xl">
              <h3 className="font-headline text-title-lg text-light-primary">{t('pwa.iosTitle')}</h3>
              <p className="mt-2 font-body text-body-md text-light-on-surface-variant">
                1. {t('pwa.iosStep1')}
                <br />
                2. {t('pwa.iosStep2')}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded bg-light-primary py-2 font-label text-label-md text-light-on-primary hover:bg-light-primary-container"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
