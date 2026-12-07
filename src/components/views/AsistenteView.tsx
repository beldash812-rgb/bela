import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ASSISTANT_KB_UPDATED_AT,
  DOCUMENTED_HUAMANGA_SECTORS,
  EVALUATOR_QUESTIONS,
  getMandatoryDisclaimer,
  getOfflineModeNotice,
  OFFICIAL_SOURCE_FEEDS,
  QUICK_EMERGENCY_GUIDES,
  RISK_GLOSSARY,
  SIMULATOR_SCENARIOS,
  SITUATION_MODES,
} from '../../data/assistantKnowledge';
import { BACKPACK_ITEMS, BACKPACK_ITEMS_QU } from '../../data/initialData';
import { formatSectorName } from '../../i18n';
import { SpeechRateOption, useLanguage } from '../../i18n/LanguageContext';
import {
  AlertItem,
  AssistantMessage,
  AssistantSituationMode,
  CitizenReport,
  FamilyContactPerson,
  FamilyPlan,
  TabId,
} from '../../types';
import {
  detectVoiceSupport,
  speakText,
  stopSpeaking,
  subscribeVoiceSupportChanges,
  VoiceCapabilityReport,
} from '../../utils/speech';
import {
  DEFAULT_FAMILY_PLAN,
  getAssistantToolState,
  saveAssistantToolState,
} from '../../utils/storage';
import { AssistantAvatar } from '../AssistantAvatar';
import { VoiceInputControl } from '../VoiceInputControl';

type AssistantSectionTab =
  | 'chat'
  | 'huamanga'
  | 'evaluador'
  | 'plan_familiar'
  | 'lista_prep'
  | 'simulador'
  | 'glosario'
  | 'registro';

interface AsistenteViewProps {
  isOnline: boolean;
  aiConfigured: boolean;
  lastSync: string;
  messages: AssistantMessage[];
  loading: boolean;
  situationMode: AssistantSituationMode;
  alerts: AlertItem[];
  citizenReports: CitizenReport[];
  backpackState: Record<number, boolean>;
  onChangeSituationMode: (mode: AssistantSituationMode) => void;
  onAskQuestion: (question: string, overrideMode?: AssistantSituationMode) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onToggleBackpackItem: (idx: number) => void;
  onSwitchTab: (tab: TabId) => void;
}

const HOUSEHOLD_PREP_ITEMS = [
  'Limpiar techos, canaletas y bajantes antes de lluvias',
  'Revisar cunetas y sumideros del frontis sin basura ni desmonte',
  'Ubicar y etiquetar la llave térmica general de electricidad',
  'Guardar copia digital y física del DNI y pólizas en bolsa sellada',
  'Definir punto de encuentro en zona alta con toda la familia',
  'Tener cargador portátil (power bank) cargado y radio con pilas',
];

const HOUSEHOLD_PREP_ITEMS_QU = [
  'Para ñawpaqta qatata, canaletakunata hinaspa bajantekunata pichay',
  'Punku ñawpaqninpi cunetata hinaspa sumiderota qopamanta chuyata waqaychay',
  'Electricidad llave térmicata maypi kasqanta riqsichiy',
  'DNI hinaspa chaniyuq papilkunata mana yakuyuq bolsapi waqaychay',
  'Aylluwan hatun allpapi tupana sitiota rimanakuy',
  'Cargadorta (power bank) hinaspa pilayuq radiota listota waqaychay',
];

export function AsistenteView({
  isOnline,
  aiConfigured,
  lastSync,
  messages,
  loading,
  situationMode,
  alerts,
  citizenReports,
  backpackState,
  onChangeSituationMode,
  onAskQuestion,
  onClearHistory,
  onToggleBackpackItem,
  onSwitchTab,
}: AsistenteViewProps) {
  const { locale, speechRate, setSpeechRate, t } = useLanguage();
  const [sectionTab, setSectionTab] = useState<AssistantSectionTab>('chat');
  const [inputValue, setInputValue] = useState('');
  const [accessibleMode, setAccessibleMode] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [lastSpokenMsg, setLastSpokenMsg] = useState<AssistantMessage | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [voiceErrorMsgId, setVoiceErrorMsgId] = useState<string | null>(null);
  const [simplifiedIds, setSimplifiedIds] = useState<Record<string, boolean>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  // History offline search
  const [historySearch, setHistorySearch] = useState('');
  const [kbSearch, setKbSearch] = useState('');

  // Evaluador preventivo state
  const [evalAnswers, setEvalAnswers] = useState<Record<string, boolean | null>>({});

  // Plan familiar state
  const [familyPlan, setFamilyPlan] = useState<FamilyPlan>(DEFAULT_FAMILY_PLAN);
  const [contactName, setContactName] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [planSavedMsg, setPlanSavedMsg] = useState<string | null>(null);

  // Extended preparation checklist
  const [householdPrep, setHouseholdPrep] = useState<Record<number, boolean>>({});

  // Educational simulator state
  const [simChoices, setSimChoices] = useState<Record<string, string>>({});

  // Glossary filter
  const [glossaryFilter, setGlossaryFilter] = useState<'todos' | 'fenomeno' | 'gestion' | 'infraestructura'>('todos');

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const [voiceSupport, setVoiceSupport] = useState<VoiceCapabilityReport>(() => detectVoiceSupport());

  useEffect(() => {
    const unsubscribe = subscribeVoiceSupportChanges(setVoiceSupport);
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    void (async () => {
      const savedEval = await getAssistantToolState<Record<string, boolean | null>>('evaluator', {});
      setEvalAnswers(savedEval);
      const savedPlan = await getAssistantToolState<FamilyPlan>('family_plan', DEFAULT_FAMILY_PLAN);
      setFamilyPlan(savedPlan);
      const savedPrep = await getAssistantToolState<Record<number, boolean>>('household_prep', {});
      setHouseholdPrep(savedPrep);
    })();
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (sectionTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, loading, sectionTab]);

  const activeModeMeta = useMemo(
    () => SITUATION_MODES.find((m) => m.id === situationMode) || SITUATION_MODES[0],
    [situationMode]
  );

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => new Date(a.expiresAt).getTime() >= Date.now()).length,
    [alerts]
  );

  const speakMessage = (msg: AssistantMessage, useSimple: boolean, forceRestart = false) => {
    if (speakingId === msg.id && !forceRestart) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setVoiceNotice(null);
    setVoiceErrorMsgId(null);
    const bodyParts = [
      msg.title || '',
      useSimple && msg.simpleText ? msg.simpleText : msg.text,
      !useSimple && msg.steps && msg.steps.length > 0 ? msg.steps.join('. ') : '',
      msg.importantNote ? msg.importantNote : '',
    ].filter(Boolean);

    const targetLocale = msg.language || locale;
    const rateToUse = accessibleMode ? Math.min(speechRate, 0.9) : speechRate;
    setLastSpokenMsg(msg);
    const ok = speakText(bodyParts.join('. '), targetLocale, rateToUse, {
      onStart: () => setSpeakingId(msg.id),
      onEnd: () => setSpeakingId((curr) => (curr === msg.id ? null : curr)),
      onUnsupportedLanguage: (reason) => {
        setSpeakingId(null);
        setVoiceErrorMsgId(msg.id);
        setVoiceNotice(reason);
      },
      onError: (reason) => {
        setSpeakingId(null);
        setVoiceErrorMsgId(msg.id);
        setVoiceNotice(reason);
      },
    });
    if (!ok) {
      setSpeakingId(null);
    }
  };

  const handleSubmitChat = (e: FormEvent) => {
    e.preventDefault();
    const q = inputValue.trim();
    if (!q || loading) return;
    setInputValue('');
    void onAskQuestion(q);
  };

  const handleToggleEval = (id: string, val: boolean) => {
    setEvalAnswers((prev) => {
      const next = { ...prev, [id]: val };
      void saveAssistantToolState('evaluator', next);
      return next;
    });
  };

  const handleAddFamilyContact = () => {
    if (!contactName.trim() || !contactPhone.trim()) return;
    const person: FamilyContactPerson = {
      id: `fc-${Date.now()}`,
      name: contactName.trim(),
      relation: contactRelation.trim() || (locale === 'qu-chanka' ? 'Ayllu' : 'Familiar / Confianza'),
      phone: contactPhone.trim(),
    };
    const next: FamilyPlan = {
      ...familyPlan,
      trustedContacts: [...familyPlan.trustedContacts, person],
      updatedAt: new Date().toLocaleString('es-PE'),
    };
    setFamilyPlan(next);
    void saveAssistantToolState('family_plan', next);
    setContactName('');
    setContactRelation('');
    setContactPhone('');
    setPlanSavedMsg(
      locale === 'qu-chanka'
        ? 'Teléfono kay dispositivopi waqaychasqa.'
        : 'Contacto guardado localmente en este dispositivo.'
    );
  };

  const handleRemoveFamilyContact = (id: string) => {
    const next: FamilyPlan = {
      ...familyPlan,
      trustedContacts: familyPlan.trustedContacts.filter((c) => c.id !== id),
      updatedAt: new Date().toLocaleString('es-PE'),
    };
    setFamilyPlan(next);
    void saveAssistantToolState('family_plan', next);
  };

  const handleSaveFamilyPlanDetails = (e: FormEvent) => {
    e.preventDefault();
    const next: FamilyPlan = {
      ...familyPlan,
      updatedAt: new Date().toLocaleString('es-PE'),
    };
    setFamilyPlan(next);
    void saveAssistantToolState('family_plan', next);
    setPlanSavedMsg(
      locale === 'qu-chanka'
        ? `Ayllu plan waqaychasqa (${next.updatedAt}).`
        : `Plan familiar guardado sin conexión (${next.updatedAt}).`
    );
  };

  const handleToggleHouseholdPrep = (idx: number) => {
    setHouseholdPrep((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      void saveAssistantToolState('household_prep', next);
      return next;
    });
  };

  const evalYesCount = EVALUATOR_QUESTIONS.filter((q) => evalAnswers[q.id] === true).length;
  const evalAnsweredCount = EVALUATOR_QUESTIONS.filter(
    (q) => evalAnswers[q.id] !== undefined && evalAnswers[q.id] !== null
  ).length;

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    const list = messages.filter((m) => m.id !== 'init-1');
    if (!q) return list;
    return list.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        (m.title && m.title.toLowerCase().includes(q)) ||
        (m.steps && m.steps.some((s) => s.toLowerCase().includes(q)))
    );
  }, [messages, historySearch]);

  const filteredGlossary = useMemo(() => {
    const q = kbSearch.trim().toLowerCase();
    return RISK_GLOSSARY.filter((entry) => {
      if (glossaryFilter !== 'todos' && entry.category !== glossaryFilter) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.termQu.toLowerCase().includes(q) ||
        entry.definition.toLowerCase().includes(q) ||
        entry.definitionQu.toLowerCase().includes(q) ||
        entry.exampleHuamanga.toLowerCase().includes(q) ||
        entry.exampleHuamangaQu.toLowerCase().includes(q)
      );
    });
  }, [glossaryFilter, kbSearch]);

  const textBodySize = accessibleMode ? 'text-body-lg leading-relaxed' : 'text-body-md';
  const quVoiceMissing = locale === 'qu-chanka' && !voiceSupport.quChankaSupported;
  const backpackList = locale === 'qu-chanka' ? BACKPACK_ITEMS_QU : BACKPACK_ITEMS;
  const householdList = locale === 'qu-chanka' ? HOUSEHOLD_PREP_ITEMS_QU : HOUSEHOLD_PREP_ITEMS;
  const faqsList = locale === 'qu-chanka' ? activeModeMeta.faqsQu : activeModeMeta.faqs;

  const sectionTabs: Array<{ id: AssistantSectionTab; label: string; icon: string }> =
    locale === 'qu-chanka'
      ? [
          { id: 'chat', label: 'Rimay hinaspa yanapay', icon: 'forum' },
          { id: 'huamanga', label: 'Huamanga sectorkuna', icon: 'location_city' },
          { id: 'evaluador', label: 'Wasi qaway', icon: 'fact_check' },
          { id: 'plan_familiar', label: 'Ayllu plan', icon: 'family_restroom' },
          { id: 'lista_prep', label: 'Mochila lista', icon: 'checklist' },
          { id: 'simulador', label: 'Yachay pukllay', icon: 'quiz' },
          { id: 'glosario', label: 'Glosario / simikuna', icon: 'menu_book' },
          { id: 'registro', label: `Qillqasqakuna (${Math.max(0, messages.length - 1)})`, icon: 'history' },
        ]
      : [
          { id: 'chat', label: 'Chat y orientación', icon: 'forum' },
          { id: 'huamanga', label: 'Huamanga y fuentes', icon: 'location_city' },
          { id: 'evaluador', label: 'Evaluador preventivo', icon: 'fact_check' },
          { id: 'plan_familiar', label: 'Plan familiar', icon: 'family_restroom' },
          { id: 'lista_prep', label: 'Lista de preparación', icon: 'checklist' },
          { id: 'simulador', label: 'Simulador educativo', icon: 'quiz' },
          { id: 'glosario', label: 'Glosario y guía rápida', icon: 'menu_book' },
          { id: 'registro', label: `Registro (${Math.max(0, messages.length - 1)})`, icon: 'history' },
        ];

  return (
    <section className={`flex flex-col gap-6 ${accessibleMode ? 'max-w-4xl mx-auto w-full' : 'w-full'}`}>
      {/* Presentación del Asistente + Personaje Visual + Accesibilidad */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <AssistantAvatar mode={situationMode} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-label text-label-sm">
                <span className={isOnline ? 'text-light-secondary' : 'text-accent'}>
                  {isOnline ? t('common.online') : t('common.offline')}
                </span>
                <span aria-hidden="true" className="text-light-outline">
                  ·
                </span>
                <span className="text-light-on-surface-variant">
                  {t('asistente.kbUpdated')} {ASSISTANT_KB_UPDATED_AT}
                </span>
              </div>
              <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-light-primary mt-1">
                {t('asistente.title')}
              </h1>
              <p className={`font-body ${textBodySize} text-light-on-surface-variant max-w-3xl mt-1`}>
                {t('asistente.intro')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAccessibleMode((prev) => !prev)}
              aria-pressed={accessibleMode}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded border font-label text-label-md transition-colors whitespace-nowrap ${
                accessibleMode
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-low text-light-primary border-light-outline-variant hover:bg-light-secondary-container'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                accessibility_new
              </span>
              <span>{accessibleMode ? t('asistente.accessibleOn') : t('asistente.accessibleOff')}</span>
            </button>

            <button
              type="button"
              onClick={() => onSwitchTab('emergencia')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-accent text-on-accent font-label text-label-md hover:bg-light-tertiary transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                emergency
              </span>
              <span>{t('asistente.emergencyBtn')}</span>
            </button>
          </div>
        </div>

        {/* Aviso obligatorio de confiabilidad y banner offline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="p-3.5 rounded bg-accent-container border border-accent/30 text-on-accent-container flex items-start gap-2.5">
            <span className="material-symbols-outlined text-accent shrink-0 mt-0.5" aria-hidden="true">
              verified_user
            </span>
            <p className="font-body text-body-sm font-medium">{getMandatoryDisclaimer(locale)}</p>
          </div>

          {!isOnline ? (
            <div className="p-3.5 rounded bg-warning-container border border-warning/30 text-on-warning-container flex items-start gap-2.5">
              <span className="material-symbols-outlined text-warning shrink-0 mt-0.5" aria-hidden="true">
                wifi_off
              </span>
              <p className="font-body text-body-sm font-medium">{getOfflineModeNotice(locale)}</p>
            </div>
          ) : (
            <div className="p-3.5 rounded bg-sky-soft border border-light-secondary/30 text-light-on-secondary-container flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="material-symbols-outlined text-light-secondary shrink-0 mt-0.5" aria-hidden="true">
                  sync
                </span>
                <p className="font-body text-body-sm">
                  {t('nav.alertas')}: <strong>{activeAlertsCount}</strong> · {t('nav.reportar')}:{' '}
                  <strong>{citizenReports.length}</strong> · {t('common.lastSync')}: {lastSync}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('offline')}
                className="font-label text-label-sm text-light-secondary hover:underline whitespace-nowrap shrink-0"
              >
                {t('nav.offline')}
              </button>
            </div>
          )}
        </div>

        {!voiceSupport.speechSynthesisSupported && (
          <div className="p-3.5 rounded bg-sky-soft border border-light-outline-variant text-light-on-secondary-container font-body text-body-sm">
            {t('asistente.noSpeechApiWarning')}
          </div>
        )}

        {/* Honesto aviso de voz si estamos en Quechua chanka – Ayacucho sin motor TTS nativo */}
        {voiceSupport.speechSynthesisSupported && quVoiceMissing && (
          <div className="p-3.5 rounded bg-sky-soft border border-light-outline-variant text-light-on-secondary-container font-body text-body-sm">
            {t('asistente.noQuVoiceWarning')}
          </div>
        )}
      </div>

      {/* Navegación por herramientas del Asistente */}
      <nav aria-label={t('asistente.title')} className="flex flex-wrap gap-2">
        {sectionTabs.map((tab) => {
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSectionTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded border font-label text-label-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant hover:bg-light-secondary-container'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {tab.icon}
              </span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* SECCIÓN 1: CHAT INTERACTIVO Y 4 MODOS SITUACIONALES */}
      {sectionTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Columna izquierda: Selector de 4 modos + Preguntas frecuentes + Accesos integrados */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-3">
              <h2 className="font-title text-title-md text-light-primary">
                {locale === 'qu-chanka' ? '1. Imayna kachkasqaykita akllay' : '1. Elige tu situación actual'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {SITUATION_MODES.map((m) => {
                  const selected = situationMode === m.id;
                  const urgentStyle = m.id === 'durante';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeSituationMode(m.id)}
                      className={`p-3 rounded border text-left transition-colors flex items-start gap-3 ${
                        selected
                          ? urgentStyle
                            ? 'bg-accent text-on-accent border-accent'
                            : 'bg-light-secondary text-light-on-secondary border-light-secondary'
                          : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-sky-soft'
                      }`}
                    >
                      <span className="material-symbols-outlined text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                        {m.icon}
                      </span>
                      <div className="min-w-0">
                        <span className="font-title text-title-md block leading-tight">
                          {locale === 'qu-chanka' ? m.shortTitleQu : m.shortTitle}
                        </span>
                        <span
                          className={`font-body text-body-sm block mt-0.5 ${
                            selected ? 'opacity-95' : 'text-light-on-surface-variant'
                          }`}
                        >
                          {locale === 'qu-chanka' ? m.subtitleQu : m.subtitle}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-2.5">
              <h2 className="font-title text-title-md text-light-primary">
                {locale === 'qu-chanka' ? 'Sapa kuti tapukuykuna' : 'Preguntas frecuentes'} ·{' '}
                {locale === 'qu-chanka' ? activeModeMeta.shortTitleQu : activeModeMeta.shortTitle}
              </h2>
              <div className="flex flex-col gap-2">
                {faqsList.map((faq) => (
                  <button
                    key={faq}
                    type="button"
                    disabled={loading}
                    onClick={() => void onAskQuestion(faq)}
                    className="p-3 rounded border border-light-outline-variant bg-sky-soft text-light-on-secondary-container text-left font-body text-body-sm hover:bg-light-secondary hover:text-light-on-secondary transition-colors disabled:opacity-60"
                  >
                    {faq}
                  </button>
                ))}
              </div>
            </div>

            {/* Integración directa con el resto de HUAMANGA PREVIENE */}
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 flex flex-col gap-2.5">
              <h2 className="font-title text-title-md text-light-primary">
                {locale === 'qu-chanka' ? 'Utqaylla yaykuykuna' : 'Accesos rápidos de la plataforma'}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchTab('mapa')}
                  className="p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft text-left"
                >
                  {t('nav.mapa')}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab('reportar')}
                  className="p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft text-left"
                >
                  {t('nav.reportar')} ({citizenReports.length})
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab('alertas')}
                  className="p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft text-left"
                >
                  {t('nav.alertas')} ({activeAlertsCount})
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab('estadisticas')}
                  className="p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft text-left"
                >
                  {t('nav.estadisticas')}
                </button>
              </div>
            </div>
          </aside>

          {/* Columna derecha: Conversación estructurada */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-light-primary text-light-on-primary flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-sky-highlight" aria-hidden="true">
                  {activeModeMeta.icon}
                </span>
                <div>
                  <span className="font-title text-title-md block leading-tight">
                    {locale === 'qu-chanka' ? activeModeMeta.labelQu : activeModeMeta.label}
                  </span>
                  <span className="font-body text-body-sm text-light-on-primary-container">
                    {isOnline ? t('common.online') : t('common.offline')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Control de velocidad de lectura */}
                <label className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-primary-container">
                  <span>{t('asistente.speedLabel')}</span>
                  <select
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value) as SpeechRateOption)}
                    className="rounded bg-light-primary-container text-light-on-primary px-2 py-1 border border-light-outline text-label-sm"
                  >
                    <option value={0.75}>0.75x</option>
                    <option value={1}>1x</option>
                    <option value={1.25}>1.25x</option>
                  </select>
                </label>

                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-sm hover:bg-light-secondary transition-colors"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      delete_sweep
                    </span>
                    <span>{t('asistente.clearHistory')}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClear(false);
                        void onClearHistory();
                      }}
                      className="px-3 py-1.5 rounded bg-accent text-on-accent font-label text-label-sm"
                    >
                      {t('asistente.confirmClear')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-3 py-1.5 rounded bg-light-primary-container text-light-on-primary-container font-label text-label-sm"
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {voiceNotice && (
              <div
                role="alert"
                className="px-4 py-2.5 bg-accent-container text-on-accent-container font-body text-body-sm border-b border-accent/20 flex items-center justify-between gap-2"
              >
                <span>{voiceNotice}</span>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceNotice(null);
                    setVoiceErrorMsgId(null);
                  }}
                  className="font-label text-label-sm underline shrink-0"
                >
                  {t('common.close')}
                </button>
              </div>
            )}

            <div className="p-4 sm:p-5 h-[480px] overflow-y-auto flex flex-col gap-4 bg-light-surface-container-low">
              {messages.map((msg) => {
                const isSimplified = Boolean(simplifiedIds[msg.id]);
                const isSpeaking = speakingId === msg.id;
                const msgLoc = msg.language || locale;
                const canSpeakMsg = voiceSupport.speechSynthesisSupported;
                const isQuWithoutVoice = msgLoc === 'qu-chanka' && !voiceSupport.quChankaSupported;

                if (msg.isUser) {
                  return (
                    <div
                      key={msg.id}
                      className={`self-end bg-light-primary text-light-on-primary rounded-md px-4 py-3 max-w-[85%] font-body ${textBodySize}`}
                    >
                      <p>{msg.text}</p>
                    </div>
                  );
                }

                return (
                  <article
                    key={msg.id}
                    className="self-start w-full max-w-[95%] bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 sm:p-5 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 font-label text-label-sm">
                        <span
                          className={
                            msg.urgency === 'urgente'
                              ? 'text-accent'
                              : msg.mode === 'ai'
                              ? 'text-light-secondary'
                              : 'text-success'
                          }
                        >
                          {msg.urgency === 'urgente'
                            ? locale === 'qu-chanka'
                              ? 'KUNANPACHA (URGENTE)'
                              : 'PRIORIDAD URGENTE'
                            : msg.mode === 'ai'
                            ? 'IA'
                            : locale === 'qu-chanka'
                            ? 'Waqaychasqa yachachikuy'
                            : 'Información guardada'}
                        </span>
                        {msg.sourceLabel && (
                          <>
                            <span aria-hidden="true" className="text-light-outline">
                              ·
                            </span>
                            <span className="text-light-on-surface-variant">{msg.sourceLabel}</span>
                          </>
                        )}
                        {msg.validationStatus && msgLoc === 'qu-chanka' && (
                          <>
                            <span aria-hidden="true" className="text-light-outline">
                              ·
                            </span>
                            <span
                              className={
                                msg.validationStatus === 'validada_base'
                                  ? 'text-success'
                                  : 'text-warning'
                              }
                            >
                              {msg.validationStatus === 'validada_base'
                                ? t('asistente.validationTagBase')
                                : t('asistente.validationTagPending')}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {msg.title && <h3 className="font-title text-title-lg text-light-primary">{msg.title}</h3>}

                    {isSimplified && msg.simpleText ? (
                      <div className="p-3.5 rounded bg-sky-soft text-light-on-secondary-container">
                        <p className={`font-body ${accessibleMode ? 'text-body-lg' : 'text-body-md'}`}>
                          {msg.simpleText}
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className={`font-body ${textBodySize} text-light-on-surface`}>{msg.text}</p>

                        {msg.steps && msg.steps.length > 0 && (
                          <ol
                            className={`list-decimal pl-5 flex flex-col gap-1.5 font-body ${textBodySize} text-light-on-surface`}
                          >
                            {msg.steps.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        )}
                      </>
                    )}

                    {msg.importantNote && (
                      <div className="p-3 rounded bg-accent-container text-on-accent-container flex items-start gap-2">
                        <span className="material-symbols-outlined text-accent shrink-0 mt-0.5" aria-hidden="true">
                          priority_high
                        </span>
                        <p className="font-body text-body-sm font-medium">{msg.importantNote}</p>
                      </div>
                    )}

                    {msg.clarifyingQuestion && (
                      <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-2">
                        <p className="font-label text-label-md text-light-primary">{msg.clarifyingQuestion}</p>
                        {msg.clarifyingOptions && (
                          <div className="flex flex-wrap gap-2">
                            {msg.clarifyingOptions.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => void onAskQuestion(opt)}
                                className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft transition-colors"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-light-outline-variant flex flex-wrap items-center gap-2">
                      {canSpeakMsg && (
                        <>
                          <button
                            type="button"
                            onClick={() => speakMessage(msg, isSimplified)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-label text-label-sm transition-colors ${
                              isSpeaking
                                ? 'bg-light-primary text-light-on-primary border-light-primary'
                                : isQuWithoutVoice
                                ? 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:bg-sky-soft'
                                : 'bg-light-surface-container-low text-light-primary border-light-outline-variant hover:bg-sky-soft'
                            }`}
                          >
                            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                              {isSpeaking ? 'stop_circle' : isQuWithoutVoice ? 'voice_over_off' : 'volume_up'}
                            </span>
                            <span>
                              {isSpeaking
                                ? t('asistente.stopListenBtn')
                                : isQuWithoutVoice
                                ? `${t('asistente.listenBtn')} (${t('asistente.voiceUnavailableTag')})`
                                : t('asistente.listenBtn')}
                            </span>
                          </button>

                          {lastSpokenMsg?.id === msg.id && !isQuWithoutVoice && (
                            <button
                              type="button"
                              onClick={() => speakMessage(msg, isSimplified, true)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-sky-soft"
                            >
                              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                                replay
                              </span>
                              <span>{t('asistente.repeatBtn')}</span>
                            </button>
                          )}
                        </>
                      )}

                      {msg.simpleText && (
                        <button
                          type="button"
                          onClick={() =>
                            setSimplifiedIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-sm hover:bg-sky-soft transition-colors"
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            {isSimplified ? 'unfold_more' : 'short_text'}
                          </span>
                          <span>{isSimplified ? t('asistente.fullStepsBtn') : t('asistente.simplifyBtn')}</span>
                        </button>
                      )}

                      {msg.actionTab && (
                        <button
                          type="button"
                          onClick={() => onSwitchTab(msg.actionTab!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-sky-highlight transition-colors ml-auto"
                        >
                          <span>{msg.actionLabel || t('nav.mapa')}</span>
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            arrow_forward
                          </span>
                        </button>
                      )}
                    </div>

                    {voiceErrorMsgId === msg.id && voiceNotice && (
                      <p role="alert" className="p-2.5 rounded bg-accent-container text-on-accent-container font-body text-body-sm">
                        {voiceNotice}
                      </p>
                    )}
                  </article>
                );
              })}

              {loading && (
                <div className="self-start bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-4 py-3 font-body text-body-md text-light-on-surface-variant">
                  {locale === 'qu-chanka' ? 'Maskachkan...' : 'Consultando orientación preventiva verificada...'}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="p-4 border-t border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-3">
              {/* Entrada de voz en Español y Quechua chanka – Ayacucho con indicador, cancelación y revisión antes de enviar */}
              <VoiceInputControl
                isOnline={isOnline}
                aiConfigured={aiConfigured}
                draftValue={inputValue}
                onChangeDraft={setInputValue}
                onFocusDraft={() => inputRef.current?.focus()}
                disabled={loading}
              />

              <form onSubmit={handleSubmitChat} className="flex flex-col sm:flex-row gap-2.5 items-stretch">
                <label htmlFor="assistant-main-input" className="sr-only">
                  {t('asistente.inputPlaceholder')}
                </label>
                <textarea
                  ref={inputRef}
                  id="assistant-main-input"
                  rows={2}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      const q = inputValue.trim();
                      if (q && !loading) {
                        setInputValue('');
                        void onAskQuestion(q);
                      }
                    }
                  }}
                  placeholder={t('asistente.inputPlaceholder')}
                  className="flex-1 rounded border border-light-outline-variant px-4 py-2.5 font-body text-body-md resize-y min-h-[52px] focus:border-light-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
                />
                <button
                  type="submit"
                  disabled={loading || !inputValue.trim()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    send
                  </span>
                  <span>{t('asistente.sendBtn')}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 2: CONOCIMIENTO ESPECÍFICO DE HUAMANGA Y FUENTES OFICIALES */}
      {sectionTab === 'huamanga' && (
        <div className="flex flex-col gap-6">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div>
              <h2 className="font-headline text-headline-md text-light-primary">
                {locale === 'qu-chanka'
                  ? 'Huamangapi qillqasqa sectorkuna'
                  : 'Sectores y antecedentes documentados en Huamanga'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                {t('mapa.legendZoneNote')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DOCUMENTED_HUAMANGA_SECTORS.map((sec) => (
                <article
                  key={sec.name}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-primary">
                      {formatSectorName(sec.name, locale)}
                    </h3>
                    <span className="font-mono text-mono-md text-light-secondary whitespace-nowrap">{sec.date}</span>
                  </div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">{sec.source}</p>
                  <p className="font-body text-body-sm text-light-on-surface">{sec.detail}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md text-light-primary">{t('nav.oficial')}</h2>
              <button
                type="button"
                onClick={() => onSwitchTab('oficial')}
                className="px-4 py-2 rounded border border-light-outline-variant font-label text-label-md text-light-secondary hover:bg-sky-soft"
              >
                {t('inicio.seeOfficial')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {OFFICIAL_SOURCE_FEEDS.map((feed) => (
                <article
                  key={feed.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-primary">{feed.institution}</h3>
                    <span className="font-label text-label-sm text-warning">{feed.apiStatus}</span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface">{feed.scope}</p>
                  <p className="font-mono text-mono-md text-light-on-surface-variant">{feed.lastLocalUpdate}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{feed.note}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 3: EVALUADOR PREVENTIVO DEL HOGAR */}
      {sectionTab === 'evaluador' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-primary">
                {locale === 'qu-chanka' ? 'Wasiykipa harkakuyninta qaway' : 'Evaluador preventivo del hogar'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {locale === 'qu-chanka'
                  ? 'Kay 7 tapukuykunata kutichiy wasiyki paraman wakichisqachu icha manachu yachanapaq.'
                  : 'Responde estas 7 preguntas sencillas para detectar qué medidas te faltan reforzar antes de lluvias.'}
              </p>
            </div>
            <span className="font-mono text-mono-md text-light-secondary tabular-nums">
              {evalYesCount} / {EVALUATOR_QUESTIONS.length}
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {EVALUATOR_QUESTIONS.map((item, idx) => {
              const ans = evalAnswers[item.id];
              return (
                <div
                  key={item.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className={`font-body ${textBodySize} text-light-primary font-medium`}>
                      {idx + 1}. {locale === 'qu-chanka' ? item.questionQu : item.question}
                    </p>
                    {ans === false && (
                      <p className="font-body text-body-sm text-accent mt-1">
                        {locale === 'qu-chanka' ? item.tipQu : item.tip}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleEval(item.id, true)}
                      className={`px-4 py-2 rounded border font-label text-label-md transition-colors ${
                        ans === true
                          ? 'bg-success text-on-success border-success'
                          : 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant hover:bg-sky-soft'
                      }`}
                    >
                      {locale === 'qu-chanka' ? 'Arí, listo' : 'Sí, listo'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleEval(item.id, false)}
                      className={`px-4 py-2 rounded border font-label text-label-md transition-colors ${
                        ans === false
                          ? 'bg-accent text-on-accent border-accent'
                          : 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant hover:bg-accent-container'
                      }`}
                    >
                      {locale === 'qu-chanka' ? 'Manaraq' : 'Aún falta'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded bg-sky-soft border border-light-secondary/30 flex flex-col gap-1">
            <h3 className="font-title text-title-md text-light-primary">
              {evalAnsweredCount} / {EVALUATOR_QUESTIONS.length}
            </h3>
            <p className="font-body text-body-md text-light-on-secondary-container">
              {locale === 'qu-chanka'
                ? evalYesCount >= 6
                  ? 'Wasiykiqa allin wakichisqam kachkan. Cunetakunata chuyata waqaychay.'
                  : evalYesCount >= 3
                  ? 'Allinta rurachkanki, ichaqa kanraqmi wakichinayki aylluyki waqaychanapaq.'
                  : 'Kunanpacha qallariy mochilayki wakichiywan, documentokuna waqaychaywan hinaspa drenaje pichaywan.'
                : evalYesCount >= 6
                ? 'Tu hogar cuenta con una preparación preventiva sólida. Mantén limpios los drenajes y revisa alertas.'
                : evalYesCount >= 3
                ? 'Tienes avances importantes, pero aún hay medidas clave pendientes para proteger a tu familia.'
                : 'Se recomienda iniciar hoy por preparar la mochila de emergencia, proteger documentos y revisar drenajes.'}
            </p>
          </div>
        </div>
      )}

      {/* SECCIÓN 4: PLAN FAMILIAR OFFLINE */}
      {sectionTab === 'plan_familiar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveFamilyPlanDetails}
            className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div>
              <h2 className="font-headline text-headline-md text-light-primary">
                {locale === 'qu-chanka' ? 'Ayllupa harkakuy plannin' : 'Plan familiar de prevención'}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {locale === 'qu-chanka'
                  ? 'Kay dispositivopi (IndexedDB) waqaychakun mana internetniyuqpas qawanapaq.'
                  : 'Se guarda en este dispositivo (IndexedDB) para consultarlo incluso cuando no haya internet.'}
              </p>
            </div>

            <div>
              <label htmlFor="fp-primary" className="block font-label text-label-md text-light-primary mb-1">
                {locale === 'qu-chanka'
                  ? 'Ñawpaq tupana sitio (hatun allin allpa)'
                  : 'Punto de encuentro principal (lugar alto y seguro)'}
              </label>
              <input
                id="fp-primary"
                type="text"
                value={familyPlan.meetingPointPrimary}
                onChange={(e) => setFamilyPlan({ ...familyPlan, meetingPointPrimary: e.target.value })}
                className="w-full rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md"
              />
            </div>

            <div>
              <label htmlFor="fp-backup" className="block font-label text-label-md text-light-primary mb-1">
                {locale === 'qu-chanka' ? 'Iskay kaq tupana sitio' : 'Punto alterno fuera del sector'}
              </label>
              <input
                id="fp-backup"
                type="text"
                value={familyPlan.meetingPointBackup}
                onChange={(e) => setFamilyPlan({ ...familyPlan, meetingPointBackup: e.target.value })}
                className="w-full rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md"
              />
            </div>

            <div>
              <label htmlFor="fp-route" className="block font-label text-label-md text-light-primary mb-1">
                {locale === 'qu-chanka'
                  ? 'Allin lluqsina ñan hinaspa maypi llave térmica kasqan'
                  : 'Ruta segura de evacuación y ubicación de llave térmica'}
              </label>
              <textarea
                id="fp-route"
                rows={2}
                value={familyPlan.safeZoneNote}
                onChange={(e) => setFamilyPlan({ ...familyPlan, safeZoneNote: e.target.value })}
                className="w-full rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md"
              />
            </div>

            <div>
              <label htmlFor="fp-care" className="block font-label text-label-md text-light-primary mb-1">
                {locale === 'qu-chanka'
                  ? 'Wawakunapaq, kuraqkunapaq hinaspa uywakunapaq qaway'
                  : 'Cuidados para niños, adultos mayores o mascotas'}
              </label>
              <textarea
                id="fp-care"
                rows={2}
                value={familyPlan.vulnerableCareNote}
                onChange={(e) => setFamilyPlan({ ...familyPlan, vulnerableCareNote: e.target.value })}
                className="w-full rounded border border-light-outline-variant px-3 py-2.5 font-body text-body-md"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
              >
                {t('common.save')}
              </button>
              {planSavedMsg && <span className="font-body text-body-sm text-success">{planSavedMsg}</span>}
            </div>
          </form>

          <div className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <h3 className="font-title text-title-lg text-light-primary">
              {locale === 'qu-chanka' ? 'Ayllu telefonokuna' : 'Contactos de confianza'}
            </h3>
            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder={locale === 'qu-chanka' ? 'Sutin' : 'Nombre completo'}
                className="w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={contactRelation}
                  onChange={(e) => setContactRelation(e.target.value)}
                  placeholder={locale === 'qu-chanka' ? 'Ayllu / Vecino' : 'Parentesco / Vecino'}
                  className="w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                />
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder={locale === 'qu-chanka' ? 'Teléfono' : 'Teléfono'}
                  className="w-full rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleAddFamilyContact}
                className="px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors"
              >
                {t('common.save')}
              </button>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
              {familyPlan.trustedContacts.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">{t('common.notAvailable')}</p>
              ) : (
                familyPlan.trustedContacts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-title text-title-md text-light-primary">{c.name}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {c.relation} · <span className="font-mono">{c.phone}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`tel:${c.phone.replace(/\s+/g, '')}`}
                        className="px-2.5 py-1 rounded bg-sky-soft text-light-secondary font-label text-label-sm"
                      >
                        {t('directorio.callBtn')}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveFamilyContact(c.id)}
                        className="text-light-error hover:underline font-label text-label-sm"
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 5: LISTA DE PREPARACIÓN INTERACTIVA */}
      {sectionTab === 'lista_prep' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-lg text-light-primary">{t('guia.backpackTitle')}</h2>
              <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                {backpackList.filter((_, i) => Boolean(backpackState[i])).length} / {backpackList.length}
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {backpackList.map((item, idx) => (
                <label
                  key={idx}
                  className="p-3 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center gap-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(backpackState[idx])}
                    onChange={() => onToggleBackpackItem(idx)}
                    className="w-5 h-5 rounded border-light-outline text-light-primary"
                  />
                  <span className={`font-body ${textBodySize} text-light-on-surface`}>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-lg text-light-primary">
                {locale === 'qu-chanka' ? 'Wasi wakichiy' : 'Preparación de la vivienda'}
              </h2>
              <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                {householdList.filter((_, i) => Boolean(householdPrep[i])).length} / {householdList.length}
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {householdList.map((item, idx) => (
                <label
                  key={idx}
                  className="p-3 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center gap-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(householdPrep[idx])}
                    onChange={() => handleToggleHouseholdPrep(idx)}
                    className="w-5 h-5 rounded border-light-outline text-light-primary"
                  />
                  <span className={`font-body ${textBodySize} text-light-on-surface`}>{item}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 6: SIMULADOR EDUCATIVO DE DECISIONES SEGURAS */}
      {sectionTab === 'simulador' && (
        <div className="flex flex-col gap-5">
          <div className="bg-sky-soft border border-light-secondary/30 rounded-md p-4">
            <h2 className="font-title text-title-lg text-light-primary">
              {locale === 'qu-chanka'
                ? 'Allin akllayta yachachikuq simulador'
                : 'Simulador educativo de decisiones seguras'}
            </h2>
            <p className="font-body text-body-md text-light-on-secondary-container mt-1">
              {locale === 'qu-chanka'
                ? 'Yachay imaynam aylluykita waqaychanki paramanta hinaspa yaku huntaymanta.'
                : 'Practica qué decisión protege mejor a tu familia en situaciones hipotéticas de lluvias e inundaciones.'}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {SIMULATOR_SCENARIOS.map((sc) => {
              const chosenId = simChoices[sc.id];
              const chosenOption = sc.options.find((o) => o.id === chosenId);
              return (
                <article
                  key={sc.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3"
                >
                  <h3 className="font-title text-title-lg text-light-primary">
                    {locale === 'qu-chanka' ? sc.titleQu : sc.title}
                  </h3>
                  <p className={`font-body ${textBodySize} text-light-on-surface-variant`}>
                    {locale === 'qu-chanka' ? sc.contextQu : sc.context}
                  </p>
                  <div className="flex flex-col gap-2">
                    {sc.options.map((opt) => {
                      const active = chosenId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSimChoices((prev) => ({ ...prev, [sc.id]: opt.id }))}
                          className={`p-3 rounded border text-left font-body text-body-sm transition-colors ${
                            active
                              ? opt.isSafe
                                ? 'bg-success-container border-success text-on-success-container font-medium'
                                : 'bg-light-error-container border-light-error text-light-on-error-container font-medium'
                              : 'bg-light-surface-container-low border-light-outline-variant text-light-on-surface hover:bg-sky-soft'
                          }`}
                        >
                          {locale === 'qu-chanka' ? opt.labelQu : opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {chosenOption && (
                    <div
                      className={`p-3.5 rounded ${
                        chosenOption.isSafe
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-accent-container text-on-accent-container'
                      }`}
                    >
                      <p className="font-body text-body-sm">
                        {locale === 'qu-chanka' ? chosenOption.feedbackQu : chosenOption.feedback}
                      </p>
                      <p className="font-body text-body-sm font-semibold mt-1.5">
                        {locale === 'qu-chanka' ? sc.takeawayQu : sc.takeaway}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SECCIÓN 7: GLOSARIO DE RIESGOS Y GUÍA RÁPIDA */}
      {sectionTab === 'glosario' && (
        <div className="flex flex-col gap-6">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-light-primary">
              {locale === 'qu-chanka' ? 'Utqaylla yanapay yachachikuykuna' : 'Guía rápida por tipo de emergencia'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {QUICK_EMERGENCY_GUIDES.map((qg) => (
                <article
                  key={qg.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2"
                >
                  <span className="font-label text-label-sm text-accent">
                    {locale === 'qu-chanka' ? qg.urgencyQu : qg.urgency}
                  </span>
                  <h3 className="font-title text-title-md text-light-primary">
                    {locale === 'qu-chanka' ? qg.titleQu : qg.title}
                  </h3>
                  <ul className="list-disc pl-4 flex flex-col gap-1 font-body text-body-sm text-light-on-surface-variant">
                    {(locale === 'qu-chanka' ? qg.actionsQu : qg.actions).map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>

          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-headline text-headline-md text-light-primary">
                {locale === 'qu-chanka'
                  ? 'Glosario: Español hinaspa Quechua chanka – Ayacucho'
                  : 'Glosario bilingüe de riesgos y términos técnicos'}
              </h2>
              <input
                type="search"
                value={kbSearch}
                onChange={(e) => setKbSearch(e.target.value)}
                placeholder={t('common.searchPlaceholder')}
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm w-full sm:w-64"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'todos', label: t('estadisticas.all') },
                  { id: 'fenomeno', label: locale === 'qu-chanka' ? 'Para / Yaku' : 'Fenómenos' },
                  { id: 'infraestructura', label: locale === 'qu-chanka' ? 'Drenajekuna' : 'Drenajes' },
                  { id: 'gestion', label: locale === 'qu-chanka' ? 'Riesgo qaway' : 'Gestión del riesgo' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setGlossaryFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded border font-label text-label-sm ${
                    glossaryFilter === cat.id
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-primary border-light-outline-variant'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGlossary.map((g) => (
                <article
                  key={g.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-title text-title-md text-light-primary">
                      {locale === 'qu-chanka' ? g.termQu : g.term}
                    </h3>
                    {locale === 'qu-chanka' && (
                      <span
                        className={`font-label text-label-sm shrink-0 ${
                          g.validationStatus === 'validada_base' ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {g.validationStatus === 'validada_base'
                          ? 'Base chanka'
                          : 'Pendiente revisión'}
                      </span>
                    )}
                  </div>
                  <p className={`font-body ${textBodySize} text-light-on-surface`}>
                    {locale === 'qu-chanka' ? g.definitionQu : g.definition}
                  </p>
                  <p className="font-body text-body-sm text-light-secondary">
                    Huamanga: {locale === 'qu-chanka' ? g.exampleHuamangaQu : g.exampleHuamanga}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECCIÓN 8: REGISTRO DE CONSULTAS OFFLINE */}
      {sectionTab === 'registro' && (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-primary">
                {locale === 'qu-chanka'
                  ? 'Kay dispositivopi waqaychasqa tapukuykuna'
                  : 'Registro de consultas guardado sin conexión'}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {locale === 'qu-chanka'
                  ? 'IndexedDBpi waqaychasqa kutichiykunata maskay mana internetniyuqpas.'
                  : 'Busca respuestas anteriores guardadas localmente en IndexedDB para consultarlas aunque no tengas datos.'}
              </p>
            </div>
            <input
              type="search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder={t('common.searchPlaceholder')}
              className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm w-full sm:w-64"
            />
          </div>

          {filteredHistory.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant">{t('common.notAvailable')}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredHistory.map((m) => (
                <div
                  key={m.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-label text-label-sm">
                    <span className={m.isUser ? 'text-light-primary' : 'text-light-secondary'}>
                      {m.isUser ? 'Usuario' : m.title || 'Kori'}
                    </span>
                    <span className="text-light-on-surface-variant">
                      {m.timestamp ? new Date(m.timestamp).toLocaleString('es-PE') : 'Local'}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface">{m.text}</p>
                  {!m.isUser && voiceSupport.speechSynthesisSupported && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => speakMessage(m, false)}
                          className="inline-flex items-center gap-1 text-light-secondary font-label text-label-sm hover:underline"
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            {speakingId === m.id ? 'stop_circle' : 'volume_up'}
                          </span>
                          <span>
                            {speakingId === m.id ? t('asistente.stopListenBtn') : t('asistente.listenBtn')}
                          </span>
                        </button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
