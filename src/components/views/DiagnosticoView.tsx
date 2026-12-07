import { useEffect, useState } from 'react';
import { DICTIONARIES, LINGUISTIC_UPDATED_AT } from '../../i18n';
import { useLanguage } from '../../i18n/LanguageContext';
import { CitizenReport, OfflineResourceItem } from '../../types';
import { detectVoiceSupport } from '../../utils/speech';
import {
  getAssistantToolState,
  getCachedMapTilesCount,
  openHPDatabase,
} from '../../utils/storage';

interface DiagnosticoViewProps {
  isOnline: boolean;
  citizenReports: CitizenReport[];
  resources: OfflineResourceItem[];
}

interface CheckResult {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export function DiagnosticoView({ isOnline, citizenReports, resources }: DiagnosticoViewProps) {
  const { locale, t } = useLanguage();
  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [running, setRunning] = useState(false);

  const runDiagnostics = async () => {
    setRunning(true);
    const results: CheckResult[] = [];
    const qu = locale === 'qu-chanka';

    // 1. Service Worker & PWA
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        results.push({
          id: 'sw',
          label: 'Service Worker / PWA',
          status: regs.length > 0 ? 'pass' : 'warn',
          detail:
            regs.length > 0
              ? `${regs.length} Service Worker(s)`
              : qu
              ? 'Manaraq SW kay sesionpi qillqasqachu.'
              : 'Service Worker aún no registrado en esta sesión.',
        });
      } catch {
        results.push({ id: 'sw', label: 'Service Worker / PWA', status: 'fail', detail: 'Error SW' });
      }
    } else {
      results.push({
        id: 'sw',
        label: 'Service Worker / PWA',
        status: 'fail',
        detail: t('notifications.permUnsupported'),
      });
    }

    // 2. IndexedDB persistence
    try {
      const db = await openHPDatabase();
      const stores = Array.from(db.objectStoreNames).join(', ');
      results.push({
        id: 'idb',
        label: 'IndexedDB',
        status: 'pass',
        detail: `${stores} (${citizenReports.length} reportes)`,
      });
    } catch {
      results.push({ id: 'idb', label: 'IndexedDB', status: 'fail', detail: 'IndexedDB bloqueado' });
    }

    // 3. Cache Storage & Map tiles
    const tilesCount = await getCachedMapTilesCount();
    const storedRes = resources.filter((r) => r.status === 'stored').length;
    results.push({
      id: 'cache',
      label: qu ? 'Offline waqaychasqa hinaspa Huamanga mapa' : 'Caché offline y mapas de Huamanga',
      status: tilesCount > 0 && storedRes >= 5 ? 'pass' : 'warn',
      detail: `${storedRes}/${resources.length} · ${tilesCount} tiles`,
    });

    // 4. Multilingual & Speech Honesty Check
    const esSections = Object.keys(DICTIONARIES.es).length;
    const quSections = Object.keys(DICTIONARIES['qu-chanka']).length;
    const savedBilingualPack = await getAssistantToolState<{ linguisticUpdatedAt?: string } | null>(
      'bilingual_pack_v1',
      null
    );
    const voiceSupport = detectVoiceSupport();
    results.push({
      id: 'i18n',
      label: qu
        ? 'Iskay simi (Español + Quechua chanka – Ayacucho)'
        : 'Sistema bilingüe (Español + Quechua chanka – Ayacucho)',
      status: esSections === quSections ? 'pass' : 'warn',
      detail: `ES/QU secciones: ${esSections}/${quSections} · ${LINGUISTIC_UPDATED_AT} · Offline IDB: ${
        savedBilingualPack ? 'OK' : 'Pendiente descarga en Offline'
      } · TTS Quechua Chanka: ${
        voiceSupport.quChankaSupported
          ? voiceSupport.quVoices.join(', ')
          : qu
          ? 'Mana kunka sintético kanchu (manam español kunkawan pantachinchu)'
          : 'No disponible en este navegador (nunca se simula con voz española)'
      }`,
    });

    // 5. Backend health & AI
    if (isOnline) {
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          const data = (await res.json()) as { aiConfigured?: boolean };
          results.push({
            id: 'api',
            label: 'Express Backend / Sync',
            status: 'pass',
            detail: `OK · Gemini AI: ${data.aiConfigured ? 'ON' : 'OFF (local KB)'}`,
          });
        } else {
          results.push({ id: 'api', label: 'Express Backend / Sync', status: 'fail', detail: `HTTP ${res.status}` });
        }
      } catch {
        results.push({ id: 'api', label: 'Express Backend / Sync', status: 'fail', detail: 'No /api/health' });
      }
    } else {
      results.push({
        id: 'api',
        label: 'Express Backend / Sync',
        status: 'warn',
        detail: t('common.offline'),
      });
    }

    // 6. Security & Auth
    if (isOnline) {
      try {
        const res = await fetch('/api/auth/status');
        const auth = (await res.json()) as { adminConfigured: boolean; envManaged: boolean };
        results.push({
          id: 'sec',
          label: qu ? 'Kamachiq waqaychasqa yaykuy' : 'Seguridad y Autenticación Administrativa',
          status: auth.adminConfigured ? 'pass' : 'warn',
          detail: auth.adminConfigured
            ? `OK (${auth.envManaged ? 'env' : 'scrypt'})`
            : qu
            ? 'Manaraq kamachiq clave churasqachu.'
            : 'Pendiente configuración inicial en Panel Administrativo.',
        });
      } catch {
        results.push({ id: 'sec', label: 'Auth', status: 'warn', detail: t('common.offline') });
      }
    }

    // 7. Device APIs (Geolocation, Notifications, Audio Recording)
    const geoOk = 'geolocation' in navigator;
    const notifPerm = 'Notification' in window ? Notification.permission : 'unsupported';
    results.push({
      id: 'apis',
      label: qu ? 'Dispositivopa llamkayninkuna' : 'Capacidades del dispositivo',
      status: geoOk ? 'pass' : 'warn',
      detail: `GPS: ${geoOk ? 'OK' : 'NO'} · Notifications: ${notifPerm} · Dictado: ${
        voiceSupport.recognitionSupported ? 'OK' : 'NO'
      } · Audio Recorder: ${voiceSupport.mediaRecorderSupported ? 'OK' : 'NO'}`,
    });

    setChecks(results);
    setRunning(false);
  };

  useEffect(() => {
    void runDiagnostics();
  }, [isOnline, locale]);

  return (
    <section className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-primary">{t('diagnostico.title')}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{t('diagnostico.subtitle')}</p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void runDiagnostics()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            fact_check
          </span>
          <span>{running ? t('diagnostico.runningBtn') : t('diagnostico.runBtn')}</span>
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {checks.map((c) => (
          <div
            key={c.id}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex items-start justify-between gap-4"
          >
            <div>
              <h2 className="font-title text-title-md text-light-primary">{c.label}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">{c.detail}</p>
            </div>
            <span
              className={`font-label text-label-sm whitespace-nowrap ${
                c.status === 'pass' ? 'text-success' : c.status === 'warn' ? 'text-warning' : 'text-light-error'
              }`}
            >
              {c.status === 'pass'
                ? 'OK'
                : c.status === 'warn'
                ? locale === 'qu-chanka'
                  ? 'Qaway'
                  : 'Atención'
                : 'Error'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
