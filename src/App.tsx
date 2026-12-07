import { useCallback, useEffect, useState } from 'react';
import { AssistantDrawer } from './components/AssistantDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { AdminView } from './components/views/AdminView';
import { AlertasView } from './components/views/AlertasView';
import { AsistenteView } from './components/views/AsistenteView';
import { DiagnosticoView } from './components/views/DiagnosticoView';
import { DirectorioView } from './components/views/DirectorioView';
import { EmergenciaView } from './components/views/EmergenciaView';
import { EstadisticasView } from './components/views/EstadisticasView';
import { GuiaView } from './components/views/GuiaView';
import { InicioView } from './components/views/InicioView';
import { MapaView } from './components/views/MapaView';
import { OficialView } from './components/views/OficialView';
import { INITIAL_OFFLINE_RESOURCES, OfflineView } from './components/views/OfflineView';
import { ReportarView } from './components/views/ReportarView';
import { LanguageConfigModal } from './components/LanguageConfigModal';
import { useLanguage } from './i18n/LanguageContext';
import { ASSISTANT_KB_UPDATED_AT, getMandatoryDisclaimer } from './data/assistantKnowledge';
import {
  INITIAL_ALERTS,
  INITIAL_HELP_CONTACTS,
  INITIAL_OFFICIAL_DOCS,
} from './data/initialData';
import {
  AlertItem,
  AppNotification,
  AssistantMessage,
  AssistantSituationMode,
  CitizenReport,
  HelpContact,
  LocaleCode,
  OfflineReadyState,
  OfflineResourceItem,
  OfficialDoc,
  TabId,
} from './types';
import { buildLocalAssistantReply, detectActiveEmergency, normalizeQuery } from './utils/assistantEngine';
import {
  clearAssistantHistoryInIDB,
  deleteReportFromIDB,
  getAllReportsFromIDB,
  getAssistantHistoryFromIDB,
  getNotificationsFromIDB,
  getResourceStatusFromIDB,
  putReportToIDB,
  safeRead,
  safeWrite,
  saveAssistantHistoryToIDB,
  saveNotificationsToIDB,
  saveResourceStatusToIDB,
} from './utils/storage';

function getInitialAssistantMessage(locale: LocaleCode): AssistantMessage {
  const isQu = locale === 'qu-chanka';
  return {
    id: 'init-1',
    isUser: false,
    language: locale,
    mode: 'offline',
    situationMode: 'prevencion',
    urgency: 'preventivo',
    validationStatus: 'validada_base',
    title: isQu
      ? 'Rimaykullayki, Kori kani — Huamanga Harkakuy Yanapaq'
      : 'Hola, soy Kori, tu orientador preventivo de Huamanga',
    text: isQu
      ? 'Sinchi paramanta, aniegomanta hinaspa wichqasqa drenajekunamanta ñawpaqta, chawpinpi hinaspa qipanpi yanapasqayki. Mana internetniyuqpas yachachikuykunata qawanki, ayllu planniykita waqaychanki hinaspa iskay simipi tapuwanki.'
      : 'Puedo guiarte paso a paso antes, durante y después de lluvias intensas, aniegos y drenajes obstruidos. Incluso sin internet puedes revisar guías, escuchar mis respuestas en voz alta, evaluar tu vivienda y guardar tu plan familiar.',
    steps: isQu
      ? [
          'Kunan imayna kasqaykiman hina akllay (Ñawpaqta, Emergencia Chawpinpi, Qipanpi utaq Yachay).',
          'Quechua chankapi utaq españolpi tapukuy.',
          'Utqaylla peligro kaptinqa hatun allpaman lluqsiy hinaspa 116 utaq 115 qayay.',
        ]
      : [
          'Elige un modo según tu situación (Prevención, Durante emergencia, Después o Aprendizaje).',
          'Escribe tu consulta o toca una pregunta frecuente.',
          'Si estás en una emergencia activa, prioriza ponerte en zona alta y llama al 116 o 115.',
        ],
    importantNote: getMandatoryDisclaimer(locale),
    simpleText: isQu
      ? 'Akllay imayna kasqaykita, tapuway quechua chankapi utaq españolpi. Mana internetniyuqpas llamkanmi.'
      : 'Elige tu situación, pregunta tus dudas o revisa el evaluador y plan familiar. Funciono también sin internet con información guardada.',
    sourceLabel: isQu ? 'Huamanga Previene yachay' : 'Biblioteca preventiva Huamanga Previene',
    updatedAt: ASSISTANT_KB_UPDATED_AT,
  };
}

export default function App() {
  const { locale } = useLanguage();
  const [activeTab, setActiveTab] = useState<TabId>('inicio');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [citizenReports, setCitizenReports] = useState<CitizenReport[]>(() =>
    safeRead<CitizenReport[]>('hp_reports', [])
  );
  const [alerts, setAlerts] = useState<AlertItem[]>(() =>
    safeRead<AlertItem[]>('hp_alerts', INITIAL_ALERTS)
  );
  const [officialDocs, setOfficialDocs] = useState<OfficialDoc[]>(() =>
    safeRead<OfficialDoc[]>('hp_official_docs', INITIAL_OFFICIAL_DOCS)
  );
  const [contacts, setContacts] = useState<HelpContact[]>(() =>
    safeRead<HelpContact[]>('hp_contacts', INITIAL_HELP_CONTACTS)
  );
  const [backpackState, setBackpackState] = useState<Record<number, boolean>>(() =>
    safeRead<Record<number, boolean>>('hp_backpack', {})
  );
  const [offlineReady, setOfflineReady] = useState<OfflineReadyState | null>(() =>
    safeRead<OfflineReadyState | null>('hp_offline_ready', null)
  );
  const [resources, setResources] = useState<OfflineResourceItem[]>(INITIAL_OFFLINE_RESOURCES);
  const [lastSync, setLastSync] = useState<string>(() =>
    safeRead<string>('hp_last_sync', 'Pendiente de sincronización')
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    safeRead<AppNotification[]>('hp_notifications', [])
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>(() => {
    const saved = safeRead<AssistantMessage[]>('hp_assistant_history', []);
    return saved.length > 0 ? saved : [getInitialAssistantMessage(locale)];
  });
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantMode, setAssistantMode] = useState<AssistantSituationMode>('prevencion');
  const [aiConfigured, setAiConfigured] = useState(false);

  // Keep greeting banner synced if user has only default initial message and switches language
  useEffect(() => {
    setAssistantMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'init-1') {
        return [getInitialAssistantMessage(locale)];
      }
      return prev;
    });
  }, [locale]);

  const pushNotification = useCallback(
    (title: string, body: string, category: AppNotification['category']) => {
      const item: AppNotification = {
        id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title,
        body,
        category,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => {
        const next = [item, ...prev].slice(0, 40);
        void saveNotificationsToIDB(next);
        safeWrite('hp_notifications', next);
        return next;
      });
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(title, { body, icon: '/pwa-192x192.png' });
        } catch {
          // Ignore notification constructor issues on restricted mobile browsers
        }
      }
    },
    []
  );

  // Hydrate persisted IndexedDB stores on mount
  useEffect(() => {
    void (async () => {
      const idbReports = await getAllReportsFromIDB();
      if (idbReports.length > 0) {
        setCitizenReports(idbReports);
      }
      const idbRes = await getResourceStatusFromIDB();
      if (idbRes && idbRes.length > 0) {
        setResources(idbRes);
      }
      const idbNotifs = await getNotificationsFromIDB();
      if (idbNotifs.length > 0) {
        setNotifications(idbNotifs);
      }
      const idbAssistant = await getAssistantHistoryFromIDB();
      if (idbAssistant.length > 0) {
        setAssistantMessages(idbAssistant);
      }
    })();
  }, []);

  const mergeServerAndLocalReports = (serverReports: CitizenReport[], localReports: CitizenReport[]) => {
    const map = new Map<string, CitizenReport>();
    localReports.forEach((r) => map.set(r.id, r));
    serverReports.forEach((sr) => {
      const existing = map.get(sr.id);
      map.set(sr.id, {
        ...sr,
        photoData: sr.photoData || existing?.photoData || null,
        syncState: 'Recibido por servidor',
      });
    });
    return Array.from(map.values()).sort((a, b) => (a.datetime < b.datetime ? 1 : -1));
  };

  const refreshBootstrap = useCallback(async () => {
    if (!navigator.onLine) return;
    try {
      const [healthRes, res] = await Promise.all([
        fetch('/api/health').catch(() => null),
        fetch('/api/bootstrap'),
      ]);
      if (healthRes && healthRes.ok) {
        const healthData = (await healthRes.json().catch(() => ({}))) as { aiConfigured?: boolean };
        setAiConfigured(Boolean(healthData.aiConfigured));
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        reports: CitizenReport[];
        alerts: AlertItem[];
        officialDocs: OfficialDoc[];
        contacts: HelpContact[];
      };

      if (Array.isArray(data.alerts)) {
        setAlerts(data.alerts);
        safeWrite('hp_alerts', data.alerts);
      }
      if (Array.isArray(data.officialDocs)) {
        setOfficialDocs(data.officialDocs);
        safeWrite('hp_official_docs', data.officialDocs);
      }
      if (Array.isArray(data.contacts)) {
        setContacts(data.contacts);
        safeWrite('hp_contacts', data.contacts);
      }
      if (Array.isArray(data.reports)) {
        const currentLocal = await getAllReportsFromIDB();
        const merged = mergeServerAndLocalReports(data.reports, currentLocal);
        setCitizenReports(merged);
        for (const r of merged) {
          await putReportToIDB(r);
        }
        safeWrite(
          'hp_reports',
          merged.map((r) => ({ ...r, photoData: null }))
        );
      }
    } catch {
      // Server unreachable; keep local cached data
    }
  }, []);

  const syncPendingReports = useCallback(
    async (explicitReports?: CitizenReport[]) => {
      if (!navigator.onLine) {
        throw new Error('Sin conexión a internet');
      }
      // 1. Check server health
      const healthRes = await fetch('/api/health');
      if (!healthRes.ok) {
        throw new Error('Servidor no disponible');
      }

      const currentReports = explicitReports || (await getAllReportsFromIDB());
      const pending = currentReports.filter((r) => r.syncState !== 'Recibido por servidor');

      if (pending.length === 0) {
        await refreshBootstrap();
        const nowStr = new Date().toLocaleString();
        setLastSync(nowStr);
        safeWrite('hp_last_sync', nowStr);
        return;
      }

      // 2. Mark as 'Enviando'
      setCitizenReports((prev) =>
        prev.map((r) =>
          pending.some((p) => p.id === r.id) ? { ...r, syncState: 'Enviando' } : r
        )
      );

      // 3. Send to server with idempotent ID deduplication
      const syncRes = await fetch('/api/reports/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reports: pending }),
      });

      if (!syncRes.ok) {
        // Restore pending state on failure
        setCitizenReports((prev) =>
          prev.map((r) =>
            pending.some((p) => p.id === r.id) ? { ...r, syncState: 'Pendiente de envío' } : r
          )
        );
        throw new Error(`Error del servidor (${syncRes.status})`);
      }

      const data = (await syncRes.json()) as { syncedIds: string[]; reports: CitizenReport[] };
      const merged = mergeServerAndLocalReports(data.reports, currentReports);
      setCitizenReports(merged);
      for (const r of merged) {
        await putReportToIDB(r);
      }
      safeWrite(
        'hp_reports',
        merged.map((r) => ({ ...r, photoData: null }))
      );

      const nowStr = new Date().toLocaleString();
      setLastSync(nowStr);
      safeWrite('hp_last_sync', nowStr);

      if (data.syncedIds.length > 0) {
        pushNotification(
          'Reportes sincronizados',
          `${data.syncedIds.length} reporte(s) recibido(s) por el servidor sin duplicados.`,
          'sincronizacion'
        );
      }
    },
    [pushNotification, refreshBootstrap]
  );

  // Online/offline listeners + auto-sync on reconnect
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncPendingReports().catch(() => {});
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
      void refreshBootstrap();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshBootstrap, syncPendingReports]);

  const handleAddReport = async (report: CitizenReport) => {
    await putReportToIDB(report);
    const updated = [report, ...citizenReports];
    setCitizenReports(updated);
    safeWrite(
      'hp_reports',
      updated.map((r) => ({ ...r, photoData: null }))
    );
    pushNotification(
      'Reporte guardado localmente',
      `${report.id} (${report.zone}) almacenado en IndexedDB.`,
      'reporte'
    );

    if (navigator.onLine) {
      try {
        await syncPendingReports(updated);
      } catch {
        pushNotification(
          'Pendiente de envío',
          `No se pudo contactar al servidor; ${report.id} permanece en cola local.`,
          'sincronizacion'
        );
      }
    }
  };

  const handleUpdateLocalReport = async (report: CitizenReport) => {
    await putReportToIDB(report);
    setCitizenReports((prev) => {
      const next = prev.map((r) => (r.id === report.id ? report : r));
      safeWrite(
        'hp_reports',
        next.map((r) => ({ ...r, photoData: null }))
      );
      return next;
    });
  };

  const handleDeleteLocalReport = async (id: string) => {
    await deleteReportFromIDB(id);
    setCitizenReports((prev) => {
      const next = prev.filter((r) => r.id !== id);
      safeWrite(
        'hp_reports',
        next.map((r) => ({ ...r, photoData: null }))
      );
      return next;
    });
  };

  const handleUpdateResources = (items: OfflineResourceItem[]) => {
    setResources(items);
    void saveResourceStatusToIDB(items);
  };

  const handleOfflineBundleSaved = (state: OfflineReadyState) => {
    setOfflineReady(state);
    safeWrite('hp_offline_ready', state);
    pushNotification(
      'Paquete offline listo',
      `Recursos esenciales verificados (${(state.bytes / 1024).toFixed(1)} KB).`,
      'sistema'
    );
  };

  const handleToggleBackpackItem = (idx: number) => {
    setBackpackState((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      safeWrite('hp_backpack', next);
      return next;
    });
  };

  const handleRequestNotifPermission = async () => {
    if (!('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      pushNotification(
        'Notificaciones activadas',
        'Recibirás avisos locales de sincronización y alertas en este navegador.',
        'sistema'
      );
    }
  };

  const handleMarkAllNotifsRead = () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      void saveNotificationsToIDB(next);
      safeWrite('hp_notifications', next);
      return next;
    });
  };

  const handleSwitchTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAskAssistant = useCallback(
    async (rawQuestion: string, overrideMode?: AssistantSituationMode) => {
      const trimmed = rawQuestion.trim();
      if (!trimmed || assistantLoading) return;

      const activeMode = overrideMode || assistantMode;
      const normalized = normalizeQuery(trimmed);
      if (detectActiveEmergency(normalized) && activeMode !== 'durante') {
        setAssistantMode('durante');
      }

      const userMsg: AssistantMessage = {
        id: `user-${Date.now()}`,
        text: trimmed,
        isUser: true,
        language: locale,
        situationMode: activeMode,
        timestamp: new Date().toISOString(),
      };

      const appendMessage = (msg: AssistantMessage) => {
        setAssistantMessages((prev) => {
          const next = [...prev, msg];
          void saveAssistantHistoryToIDB(next);
          return next;
        });
      };

      appendMessage(userMsg);

      // Build honest local verified reply first; if online and Gemini API is configured on server, enrich cleanly
      const localReply = buildLocalAssistantReply(trimmed, {
        situationMode: detectActiveEmergency(normalized) ? 'durante' : activeMode,
        isOnline,
        alerts,
        citizenReports,
        locale,
      });

      if (!isOnline) {
        appendMessage(localReply);
        return;
      }

      setAssistantLoading(true);
      try {
        const activeAlertsCount = alerts.filter((a) => new Date(a.expiresAt).getTime() >= Date.now()).length;
        const confirmedReports = citizenReports.filter((r) => r.syncState === 'Recibido por servidor').length;
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: trimmed,
            situationMode: activeMode,
            language: locale,
            contextSummary: `Alertas guardadas vigentes: ${activeAlertsCount}. Reportes ciudadanos locales: ${citizenReports.length} (${confirmedReports} confirmados por servidor).`,
          }),
        });
        const data = (await res.json()) as {
          aiAvailable?: boolean;
          answer?: string;
          structured?: {
            title: string;
            urgency: 'urgente' | 'preventivo' | 'educativo';
            summary: string;
            steps: string[];
            importantNote: string;
            simpleText: string;
            clarifyingQuestion?: string;
            clarifyingOptions?: string[];
            actionTab?: TabId;
            actionLabel?: string;
          };
        };

        if (res.ok && data.aiAvailable && data.structured) {
          appendMessage({
            id: `ai-${Date.now()}`,
            isUser: false,
            language: locale,
            mode: 'ai',
            situationMode: activeMode,
            validationStatus: locale === 'qu-chanka' ? 'pendiente_revision_hablante' : 'validada_base',
            title: data.structured.title,
            urgency: data.structured.urgency,
            text: data.structured.summary || data.answer || '',
            steps: data.structured.steps,
            importantNote: data.structured.importantNote,
            simpleText: data.structured.simpleText,
            clarifyingQuestion: data.structured.clarifyingQuestion,
            clarifyingOptions: data.structured.clarifyingOptions,
            actionTab: data.structured.actionTab,
            actionLabel: data.structured.actionLabel,
            sourceLabel:
              locale === 'qu-chanka'
                ? 'Internetpi IA (Gemini) + Huamanga yachay'
                : 'Asistente IA en línea (Gemini) + base Huamanga',
            updatedAt: new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
            timestamp: new Date().toISOString(),
          });
        } else {
          appendMessage(localReply);
        }
      } catch {
        appendMessage(localReply);
      } finally {
        setAssistantLoading(false);
      }
    },
    [alerts, assistantLoading, assistantMode, citizenReports, isOnline, locale]
  );

  const handleClearAssistantHistory = useCallback(async () => {
    await clearAssistantHistoryInIDB();
    setAssistantMessages([getInitialAssistantMessage(locale)]);
  }, [locale]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <Header
        activeTab={activeTab}
        isOnline={isOnline}
        unreadNotifications={unreadCount}
        onSwitchTab={handleSwitchTab}
        onOpenNotifications={() => setNotificationsOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'inicio' && (
          <InicioView
            citizenReportsCount={citizenReports.length}
            onSwitchTab={handleSwitchTab}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        )}
        {activeTab === 'mapa' && (
          <MapaView citizenReports={citizenReports} isOnline={isOnline} onSwitchTab={handleSwitchTab} />
        )}
        {activeTab === 'reportar' && (
          <ReportarView
            citizenReports={citizenReports}
            isOnline={isOnline}
            onAddReport={handleAddReport}
            onUpdateLocalReport={handleUpdateLocalReport}
            onDeleteLocalReport={handleDeleteLocalReport}
            onSyncNow={() => syncPendingReports()}
          />
        )}
        {activeTab === 'estadisticas' && <EstadisticasView citizenReports={citizenReports} />}
        {activeTab === 'oficial' && <OficialView officialDocs={officialDocs} />}
        {activeTab === 'alertas' && (
          <AlertasView
            alerts={alerts}
            isOnline={isOnline}
            lastSync={lastSync}
            citizenReportsCount={citizenReports.length}
            onSwitchTab={handleSwitchTab}
          />
        )}
        {activeTab === 'directorio' && <DirectorioView contacts={contacts} />}
        {activeTab === 'admin' && (
          <AdminView
            isOnline={isOnline}
            citizenReports={citizenReports}
            alerts={alerts}
            contacts={contacts}
            onRefreshBootstrap={refreshBootstrap}
          />
        )}
        {activeTab === 'offline' && (
          <OfflineView
            officialDocs={officialDocs}
            alerts={alerts}
            contacts={contacts}
            citizenReports={citizenReports}
            resources={resources}
            offlineReady={offlineReady}
            lastSync={lastSync}
            isOnline={isOnline}
            onUpdateResources={handleUpdateResources}
            onOfflineBundleSaved={handleOfflineBundleSaved}
            onSyncPendingReports={() => syncPendingReports()}
          />
        )}
        {activeTab === 'emergencia' && (
          <EmergenciaView
            contacts={contacts}
            isOnline={isOnline}
            lastSync={lastSync}
            onSwitchTab={handleSwitchTab}
          />
        )}
        {activeTab === 'guia' && (
          <GuiaView backpackState={backpackState} onToggleBackpackItem={handleToggleBackpackItem} />
        )}
        {activeTab === 'asistente' && (
          <AsistenteView
            isOnline={isOnline}
            aiConfigured={aiConfigured}
            lastSync={lastSync}
            messages={assistantMessages}
            loading={assistantLoading}
            situationMode={assistantMode}
            alerts={alerts}
            citizenReports={citizenReports}
            backpackState={backpackState}
            onChangeSituationMode={setAssistantMode}
            onAskQuestion={handleAskAssistant}
            onClearHistory={handleClearAssistantHistory}
            onToggleBackpackItem={handleToggleBackpackItem}
            onSwitchTab={handleSwitchTab}
          />
        )}
        {activeTab === 'diagnostico' && (
          <DiagnosticoView
            isOnline={isOnline}
            citizenReports={citizenReports}
            resources={resources}
          />
        )}
      </main>

      <Footer onSwitchTab={handleSwitchTab} />

      {activeTab !== 'asistente' && (
        <AssistantDrawer
          open={assistantOpen}
          isOnline={isOnline}
          aiConfigured={aiConfigured}
          messages={assistantMessages}
          loading={assistantLoading}
          situationMode={assistantMode}
          onToggle={setAssistantOpen}
          onAskQuestion={handleAskAssistant}
          onChangeSituationMode={setAssistantMode}
          onClearHistory={handleClearAssistantHistory}
          onOpenFullAssistant={() => handleSwitchTab('asistente')}
          onSwitchTab={handleSwitchTab}
        />
      )}

      <NotificationsDrawer
        open={notificationsOpen}
        isOnline={isOnline}
        notifications={notifications}
        permissionState={notifPermission}
        onClose={() => setNotificationsOpen(false)}
        onRequestPermission={handleRequestNotifPermission}
        onMarkAllRead={handleMarkAllNotifsRead}
      />

      <LanguageConfigModal />
    </div>
  );
}
