import { useMemo, useState } from 'react';
import { DANGER_LEVEL_LABELS } from '../../data/initialData';
import { useLanguage } from '../../i18n/LanguageContext';
import { AlertItem, TabId } from '../../types';

interface AlertasViewProps {
  alerts: AlertItem[];
  isOnline: boolean;
  lastSync: string;
  citizenReportsCount: number;
  onSwitchTab: (tab: TabId) => void;
}

export function AlertasView({
  alerts,
  isOnline,
  lastSync,
  citizenReportsCount,
  onSwitchTab,
}: AlertasViewProps) {
  const { locale, t } = useLanguage();
  const [showArchived, setShowArchived] = useState(false);

  const { activeAlerts, archivedAlerts } = useMemo(() => {
    const nowMs = Date.now();
    const active: AlertItem[] = [];
    const archived: AlertItem[] = [];
    for (const a of alerts) {
      const expMs = new Date(a.expiresAt).getTime();
      if (!Number.isNaN(expMs) && expMs < nowMs) {
        archived.push(a);
      } else {
        active.push(a);
      }
    }
    return { activeAlerts: active, archivedAlerts: archived };
  }, [alerts]);

  const dangerColor = (level: AlertItem['dangerLevel']) => {
    if (level === 'Muy Alto') return 'text-light-error';
    if (level === 'Alto') return 'text-accent';
    if (level === 'Moderado') return 'text-warning';
    return 'text-light-secondary';
  };

  const renderAlertCard = (alert: AlertItem, isArchived = false) => {
    const localizedDanger = DANGER_LEVEL_LABELS[alert.dangerLevel]?.[locale] || alert.dangerLevel;

    return (
      <article
        key={alert.id}
        className={`border border-light-outline-variant rounded-md p-5 flex flex-col gap-3 ${
          isArchived ? 'bg-light-surface-container-low opacity-85' : 'bg-light-surface-container-lowest'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 font-label text-label-sm">
          <span className="font-mono text-light-on-surface-variant">
            {alert.id} · {alert.communiqueNumber}
          </span>
          {isArchived ? (
            <span className="text-light-on-surface-variant">
              {t('alertas.archivedTag')} {alert.expiresAt.slice(0, 10)})
            </span>
          ) : (
            <span className={dangerColor(alert.dangerLevel)}>
              {t('alertas.dangerLabel')}: {localizedDanger} · {alert.verificationStatus}
            </span>
          )}
        </div>

        <div>
          <h3 className="font-title text-title-lg text-light-primary">{alert.entity}</h3>
          <p className="font-body text-body-sm text-light-secondary mt-0.5">
            {t('alertas.scopeLabel')}: {alert.geographicScope}
          </p>
        </div>

        {/* If Quechua mode is selected and translatedDescription exists, show translation transparently PLUS original official content */}
        {locale === 'qu-chanka' && alert.translatedDescription ? (
          <div className="flex flex-col gap-2.5">
            <div className="p-3 rounded bg-sky-soft/70 border border-light-secondary/30">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="font-label text-label-sm text-light-primary">
                  {t('alertas.translatedContentLabel')}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    alert.translationReviewed
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-orange-100 text-orange-900'
                  }`}
                >
                  {alert.translationReviewed
                    ? t('alertas.translationReviewed')
                    : t('alertas.translationPending')}
                </span>
              </div>
              <p className="font-body text-body-md text-light-on-surface">{alert.translatedDescription}</p>
            </div>
            <div className="text-body-sm text-light-on-surface-variant">
              <span className="font-label text-label-sm block">{t('alertas.originalContentLabel')}:</span>
              <p>{alert.description}</p>
            </div>
          </div>
        ) : (
          <p className="font-body text-body-md text-light-on-surface">{alert.description}</p>
        )}

        <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2 text-body-sm text-light-on-surface-variant">
          <div className="font-mono tabular-nums">
            {t('alertas.issuedLabel')}: {alert.publishedDate} {alert.publishedTime} · {t('alertas.expiresLabel')}:{' '}
            {alert.expiresAt.slice(0, 10)}
          </div>
          <span>
            {t('alertas.sourceLabel')}: {alert.source}
          </span>
        </div>

        {alert.sourceUrl && !isArchived && (
          <a
            href={alert.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="self-start inline-flex items-center gap-1.5 font-label text-label-md text-light-secondary hover:underline"
          >
            <span>{t('alertas.verifyLink')}</span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              open_in_new
            </span>
          </a>
        )}
      </article>
    );
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-primary">{t('alertas.title')}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{t('alertas.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowArchived((prev) => !prev)}
          className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-primary hover:bg-light-secondary-container transition-colors whitespace-nowrap"
        >
          {showArchived ? t('alertas.hideArchived') : `${t('alertas.showArchived')} (${archivedAlerts.length})`}
        </button>
      </div>

      {!isOnline && (
        <div
          className="p-4 rounded-md bg-warning-container text-on-warning-container border border-warning flex items-center gap-3"
          role="status"
        >
          <span className="material-symbols-outlined text-headline-sm shrink-0" aria-hidden="true">
            wifi_off
          </span>
          <p className="font-label text-label-md">
            {t('alertas.offlineBanner')} {lastSync}
          </p>
        </div>
      )}

      {/* Avisos vigentes */}
      <div className="flex flex-col gap-4">
        <h2 className="font-title text-title-lg text-light-primary">
          {t('alertas.activeTitle')} ({activeAlerts.length})
        </h2>

        {activeAlerts.length === 0 ? (
          <div className="p-5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface-variant">
            {t('alertas.emptyActive')}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activeAlerts.map((alert) => renderAlertCard(alert, false))}
          </div>
        )}
      </div>

      {/* Separación estricta de reportes ciudadanos */}
      <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-title text-title-md text-light-primary">
            {t('alertas.citizenSepTitle')} ({citizenReportsCount})
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('alertas.citizenSepBody')}</p>
        </div>
        <button
          type="button"
          onClick={() => onSwitchTab('guia')}
          className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors whitespace-nowrap"
        >
          {t('alertas.seeGuideBtn')}
        </button>
      </div>

      {/* Alertas archivadas automáticamente */}
      {showArchived && (
        <div className="flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-on-surface-variant">
            {t('alertas.archivedTitle')} ({archivedAlerts.length})
          </h2>
          {archivedAlerts.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">{t('alertas.noArchived')}</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {archivedAlerts.map((alert) => renderAlertCard(alert, true))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
