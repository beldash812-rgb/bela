import { useState } from 'react';
import { RISK_GLOSSARY, SITUATION_MODES } from '../../data/assistantKnowledge';
import {
  DEFENSORIA_SECTORS,
  getIncidentLabel,
  INDECI_DAMAGE_ROWS,
} from '../../data/initialData';
import { DICTIONARIES, LINGUISTIC_UPDATED_AT } from '../../i18n';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  AlertItem,
  CitizenReport,
  HelpContact,
  LocaleCode,
  OfflineReadyState,
  OfflineResourceItem,
  OfficialDoc,
} from '../../types';
import {
  downloadHuamangaMapTiles,
  saveAssistantToolState,
  saveBundleToIDB,
} from '../../utils/storage';

interface OfflineViewProps {
  officialDocs: OfficialDoc[];
  alerts: AlertItem[];
  contacts: HelpContact[];
  citizenReports: CitizenReport[];
  resources: OfflineResourceItem[];
  offlineReady: OfflineReadyState | null;
  lastSync: string;
  isOnline: boolean;
  onUpdateResources: (items: OfflineResourceItem[]) => void;
  onOfflineBundleSaved: (state: OfflineReadyState) => void;
  onSyncPendingReports: () => Promise<void>;
}

export const INITIAL_OFFLINE_RESOURCES: OfflineResourceItem[] = [
  {
    key: 'app_shell',
    label: 'Aplicación y Service Worker',
    description: 'Código principal de la interfaz web y registro activo de Service Worker.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'icons_assets',
    label: 'Iconos y recursos gráficos PWA',
    description: 'Iconos instalables (192px, 512px, SVG) en Cache Storage.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'guides',
    label: 'Guías, traducciones bilingües y Kori offline',
    description:
      'Diccionarios Español + Quechua chanka – Ayacucho, glosario, simulador, protocolos y biblioteca de Kori en IndexedDB.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'huamanga_sectors',
    label: 'Información de Huamanga y sectores',
    description: '8 sectores documentados por Defensoría del Pueblo y comunicados base.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'map_tiles',
    label: 'Mapa base de Huamanga (OpenStreetMap)',
    description: 'Teselas cartográficas de Huamanga (zoom 13–14) en Cache Storage.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'official_stats',
    label: 'Estadísticas oficiales y alertas',
    description: 'Registros INDECI SINPAD 261193 y alertas guardadas en IndexedDB.',
    status: 'pending',
    bytes: 0,
  },
  {
    key: 'help_directory',
    label: 'Directorio de ayuda de emergencia',
    description: 'Teléfonos verificados (116, 105, 115, 106) almacenados localmente.',
    status: 'pending',
    bytes: 0,
  },
];

const RESOURCE_LABELS_QU: Record<
  OfflineResourceItem['key'],
  { label: string; description: string }
> = {
  app_shell: {
    label: 'Aplicación hinaspa Service Worker',
    description: 'Web aplicacionpa hinaspa Service Workerpa waqaychasqa llamkaynin.',
  },
  icons_assets: {
    label: 'PWA siqikuna hinaspa iconokuna',
    description: 'Dispositivopi churanapaq siqikuna Cache Storagepi.',
  },
  guides: {
    label: 'Yachachikuykuna, iskay simipi tikray hinaspa Yanapaq Kori',
    description:
      'Español + Quechua chanka – Ayacucho qillqakuna, glosario, simulador hinaspa Koripa yachachikuyninkuna IndexedDBpi.',
  },
  huamanga_sectors: {
    label: 'Huamanga sectorkuna hinaspa qillqakuna',
    description: 'Defensoría del Pueblo qillqasqan 8 sectorkuna hinaspa kamachikuq willakuykuna.',
  },
  map_tiles: {
    label: 'Huamanga mapa siqikuna (OpenStreetMap)',
    description: 'Huamanga mapa siqikuna (zoom 13–14) Cache Storagepi.',
  },
  official_stats: {
    label: 'Kamachikuq yupaykuna hinaspa qapariykuna',
    description: 'INDECI SINPAD 261193 yupaykuna hinaspa qapariykuna IndexedDBpi.',
  },
  help_directory: {
    label: 'Yanapay telefonokuna',
    description: 'Chiqapchasqa telefonokuna (116, 105, 115, 106) dispositivopi waqaychasqa.',
  },
};

function getResourceText(item: OfflineResourceItem, locale: LocaleCode) {
  if (locale === 'qu-chanka') {
    return RESOURCE_LABELS_QU[item.key] || { label: item.label, description: item.description };
  }
  return { label: item.label, description: item.description };
}

export function OfflineView({
  officialDocs,
  alerts,
  contacts,
  citizenReports,
  resources,
  offlineReady,
  lastSync,
  isOnline,
  onUpdateResources,
  onOfflineBundleSaved,
  onSyncPendingReports,
}: OfflineViewProps) {
  const { locale, t } = useLanguage();
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const runResourceDownload = async (
    key: OfflineResourceItem['key'],
    currentList: OfflineResourceItem[]
  ): Promise<OfflineResourceItem[]> => {
    const mark = (patch: Partial<OfflineResourceItem>) => {
      currentList = currentList.map((item) => (item.key === key ? { ...item, ...patch } : item));
      onUpdateResources(currentList);
    };

    mark({ status: 'downloading', errorMsg: undefined });
    const nowStr = new Date().toLocaleTimeString();

    try {
      if (key === 'app_shell') {
        if (!('caches' in window)) throw new Error('Cache Storage no disponible.');
        const cache = await caches.open('huamanga-app-shell-v1');
        const res = await fetch('/', { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = await res.clone().arrayBuffer();
        await cache.put('/', res);
        const swReady =
          'serviceWorker' in navigator &&
          Boolean(
            navigator.serviceWorker.controller ||
              (await navigator.serviceWorker.getRegistrations()).length > 0
          );
        mark({
          status: 'stored',
          bytes: buf.byteLength,
          updatedAt: nowStr,
          detail: swReady ? 'Service Worker + Cache Storage' : 'Cache Storage',
        });
      } else if (key === 'icons_assets') {
        if (!('caches' in window)) throw new Error('Cache Storage no disponible.');
        const cache = await caches.open('huamanga-assets-v1');
        const iconPaths = ['/icon.svg', '/pwa-192x192.png', '/pwa-512x512.png', '/apple-touch-icon.png'];
        let totalBytes = 0;
        for (const p of iconPaths) {
          const r = await fetch(p);
          if (!r.ok) throw new Error(`Error: ${p}`);
          const buf = await r.clone().arrayBuffer();
          totalBytes += buf.byteLength;
          await cache.put(p, r);
        }
        mark({
          status: 'stored',
          bytes: totalBytes,
          updatedAt: nowStr,
          detail: `${iconPaths.length} archivos`,
        });
      } else if (key === 'guides') {
        const bundleBytes = await saveBundleToIDB({
          key: 'emergency_pack_v2',
          downloadedAt: new Date().toISOString(),
          sectors: DEFENSORIA_SECTORS,
          officialDocs,
          alerts,
          contacts,
          guide: {
            antes: ['Mochila de emergencia', 'Proteger documentos', 'Identificar zonas seguras'],
            durante: ['No cruzar corrientes', 'Buscar zona elevada', 'Alejarse de cables eléctricos'],
            despues: ['No ingresar a estructuras dañadas', 'Evitar aguas contaminadas'],
          },
        });
        const bilingualPayload = {
          linguisticUpdatedAt: LINGUISTIC_UPDATED_AT,
          dictionaries: DICTIONARIES,
          glossary: RISK_GLOSSARY,
          faqs: SITUATION_MODES.map((m) => ({
            id: m.id,
            faqsEs: m.faqs,
            faqsQu: m.faqsQu,
          })),
        };
        const bilingualBytes = new TextEncoder().encode(JSON.stringify(bilingualPayload)).length;
        await saveAssistantToolState('bilingual_pack_v1', bilingualPayload);

        mark({
          status: 'stored',
          bytes: bundleBytes + bilingualBytes,
          updatedAt: nowStr,
          detail: `IndexedDB · ES + Quechua chanka (${LINGUISTIC_UPDATED_AT})`,
        });
      } else if (key === 'huamanga_sectors') {
        const data = { sectors: DEFENSORIA_SECTORS, officialDocs };
        const bytes = new TextEncoder().encode(JSON.stringify(data)).length;
        await saveBundleToIDB({
          key: 'huamanga_sectors_pack',
          downloadedAt: new Date().toISOString(),
          sectors: DEFENSORIA_SECTORS,
          officialDocs,
          alerts,
          contacts,
          guide: { antes: [], durante: [], despues: [] },
        });
        mark({
          status: 'stored',
          bytes,
          updatedAt: nowStr,
          detail: `${DEFENSORIA_SECTORS.length} sect. · ${officialDocs.length} docs`,
        });
      } else if (key === 'map_tiles') {
        const result = await downloadHuamangaMapTiles();
        mark({
          status: 'stored',
          bytes: result.bytes,
          updatedAt: nowStr,
          detail: `${result.storedCount}/${result.totalAttempted} tiles`,
        });
      } else if (key === 'official_stats') {
        const statsPayload = { damages: INDECI_DAMAGE_ROWS, alerts };
        const bytes = new TextEncoder().encode(JSON.stringify(statsPayload)).length;
        await saveBundleToIDB({
          key: 'official_stats_pack',
          downloadedAt: new Date().toISOString(),
          sectors: DEFENSORIA_SECTORS,
          officialDocs,
          alerts,
          contacts,
          guide: { antes: [], durante: [], despues: [] },
        });
        mark({
          status: 'stored',
          bytes,
          updatedAt: nowStr,
          detail: `${alerts.length} alertas · INDECI`,
        });
      } else if (key === 'help_directory') {
        const bytes = new TextEncoder().encode(JSON.stringify(contacts)).length;
        await saveBundleToIDB({
          key: 'help_directory_pack',
          downloadedAt: new Date().toISOString(),
          sectors: DEFENSORIA_SECTORS,
          officialDocs,
          alerts,
          contacts,
          guide: { antes: [], durante: [], despues: [] },
        });
        mark({
          status: 'stored',
          bytes,
          updatedAt: nowStr,
          detail: `${contacts.length} contactos`,
        });
      }
    } catch (err) {
      mark({
        status: 'error',
        errorMsg: err instanceof Error ? err.message : 'Error al descargar recurso.',
      });
    }

    return currentList;
  };

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    let list = [...resources];
    for (const item of resources) {
      list = await runResourceDownload(item.key, list);
    }
    const allStored = list.every((i) => i.status === 'stored');
    const totalBytes = list.reduce((sum, i) => sum + (i.status === 'stored' ? i.bytes : 0), 0);
    if (allStored) {
      onOfflineBundleSaved({
        ready: true,
        at: new Date().toLocaleString(),
        bytes: totalBytes,
      });
    }
    setDownloadingAll(false);
  };

  const handleRetryItem = async (key: OfflineResourceItem['key']) => {
    const list = await runResourceDownload(key, [...resources]);
    const allStored = list.every((i) => i.status === 'stored');
    const totalBytes = list.reduce((sum, i) => sum + (i.status === 'stored' ? i.bytes : 0), 0);
    if (allStored) {
      onOfflineBundleSaved({
        ready: true,
        at: new Date().toLocaleString(),
        bytes: totalBytes,
      });
    }
  };

  const handleSync = async () => {
    if (!isOnline) {
      setSyncMessage(
        locale === 'qu-chanka'
          ? 'Mana internetniyuqmi kachkanki. Willakuykunaqa IndexedDBpi waqaychasqam kachkan señal kutimunankama.'
          : 'Sin conexión a internet. Los reportes permanecen seguros en IndexedDB hasta recuperar conectividad.'
      );
      return;
    }
    setSyncing(true);
    setSyncMessage(null);
    try {
      await onSyncPendingReports();
      setSyncMessage(
        locale === 'qu-chanka'
          ? 'Tinkichiy tukurunñam, servidor chaskirunñam.'
          : 'Sincronización completada y confirmada por el servidor.'
      );
    } catch (err) {
      setSyncMessage(
        err instanceof Error
          ? `${err.message}`
          : locale === 'qu-chanka'
          ? 'Manam servidorwan tinkiyta atirqachu.'
          : 'Error al contactar al servidor.'
      );
    } finally {
      setSyncing(false);
    }
  };

  const storedCount = resources.filter((r) => r.status === 'stored').length;
  const pendingQueueCount = citizenReports.filter((r) => r.syncState !== 'Recibido por servidor').length;

  return (
    <section className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-primary">{t('offline.title')}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{t('offline.subtitle')}</p>
          <p className="font-mono text-mono-md text-light-secondary mt-1">
            {t('language.linguisticUpdateLabel')}: {LINGUISTIC_UPDATED_AT}
          </p>
        </div>
        <div className="font-mono text-mono-md text-light-secondary tabular-nums">
          {storedCount} / {resources.length} {t('offline.modulesReady')}
        </div>
      </div>

      {/* Paquete maestro */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-title text-title-lg text-light-primary">{t('offline.packTitle')}</h2>
            <p className={`font-body text-body-md mt-1 ${offlineReady?.ready ? 'text-success' : 'text-warning'}`}>
              {downloadingAll
                ? t('offline.statusDownloading')
                : offlineReady?.ready
                ? locale === 'qu-chanka'
                  ? 'Llapan chaniyuq datoskunaqa (iskay simipi) kaypi waqaychasqam kachkan.'
                  : 'Todos los recursos esenciales están verificados y guardados localmente.'
                : locale === 'qu-chanka'
                ? 'Manaraq llapan datoskuna uraykachisqachu. Uraykachiyta ñitiy.'
                : 'Descarga pendiente o incompleta. Pulsa el botón para almacenar los recursos esenciales.'}
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingAll}
            onClick={handleDownloadAll}
            className="inline-flex items-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download_for_offline
            </span>
            <span>{downloadingAll ? t('offline.btnDownloading') : t('offline.btnDownloadAll')}</span>
          </button>
        </div>

        {/* Estado real por cada recurso */}
        <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded-md overflow-hidden">
          {resources.map((item) => {
            const locText = getResourceText(item, locale);
            return (
              <div
                key={item.key}
                className="p-4 bg-light-surface-container-lowest flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`material-symbols-outlined text-title-md shrink-0 ${
                        item.status === 'stored'
                          ? 'text-success'
                          : item.status === 'error'
                          ? 'text-light-error'
                          : item.status === 'downloading'
                          ? 'text-light-secondary'
                          : 'text-light-outline'
                      }`}
                      aria-hidden="true"
                    >
                      {item.status === 'stored'
                        ? 'check_circle'
                        : item.status === 'error'
                        ? 'error'
                        : item.status === 'downloading'
                        ? 'downloading'
                        : 'radio_button_unchecked'}
                    </span>
                    <h3 className="font-title text-title-md text-light-primary">{locText.label}</h3>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">{locText.description}</p>
                  {item.detail && item.status === 'stored' && (
                    <p className="font-mono text-mono-md text-success mt-1 tabular-nums">
                      {item.detail} · {(item.bytes / 1024).toFixed(1)} KB · {item.updatedAt}
                    </p>
                  )}
                  {item.status === 'error' && item.errorMsg && (
                    <p className="font-body text-body-sm text-light-error mt-1">{item.errorMsg}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-label text-label-sm whitespace-nowrap ${
                      item.status === 'stored'
                        ? 'text-success'
                        : item.status === 'error'
                        ? 'text-light-error'
                        : item.status === 'downloading'
                        ? 'text-light-secondary'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {item.status === 'stored'
                      ? t('offline.statusStored')
                      : item.status === 'error'
                      ? t('offline.statusError')
                      : item.status === 'downloading'
                      ? t('offline.statusDownloading')
                      : t('offline.statusPending')}
                  </span>
                  {(item.status === 'error' || item.status === 'pending') && (
                    <button
                      type="button"
                      disabled={downloadingAll}
                      onClick={() => handleRetryItem(item.key)}
                      className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-light-secondary-container transition-colors whitespace-nowrap"
                    >
                      {item.status === 'error' ? t('common.retry') : t('common.download')}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {offlineReady?.ready && (
          <div className="p-3.5 rounded bg-success-container text-on-success-container font-mono text-mono-md tabular-nums">
            {(offlineReady.bytes / 1024).toFixed(2)} KB · {offlineReady.at}
          </div>
        )}
      </div>

      {/* Cola de sincronización local */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-title text-title-lg text-light-primary">
              {t('offline.queueTitle')} ({pendingQueueCount})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t('common.lastSync')}: {lastSync} · {isOnline ? t('common.online') : t('common.offline')}
            </p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={handleSync}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              sync
            </span>
            <span>{syncing ? t('offline.syncing') : t('offline.syncNow')}</span>
          </button>
        </div>

        {syncMessage && (
          <p className="p-3 rounded bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm">
            {syncMessage}
          </p>
        )}

        {citizenReports.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('reportar.emptyList')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            {citizenReports.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-mono-md text-light-primary">{r.id}</span>
                  <p className="font-body text-body-sm text-light-on-surface">
                    {getIncidentLabel(r.type, locale)} · {r.zone}
                  </p>
                </div>
                <div className="flex items-center gap-3 font-label text-label-sm">
                  <span className={r.syncState === 'Recibido por servidor' ? 'text-success' : 'text-accent'}>
                    {t(`syncState.${r.syncState}`)}
                  </span>
                  <span aria-hidden="true" className="text-light-outline">
                    ·
                  </span>
                  <span className="text-light-primary">{t(`reportStatus.${r.status}`)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
