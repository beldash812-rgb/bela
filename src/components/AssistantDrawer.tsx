import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  getMandatoryDisclaimer,
  getOfflineModeNotice,
  SITUATION_MODES,
} from '../data/assistantKnowledge';
import { useLanguage } from '../i18n/LanguageContext';
import { AssistantMessage, AssistantSituationMode, TabId } from '../types';
import {
  detectVoiceSupport,
  speakText,
  stopSpeaking,
  subscribeVoiceSupportChanges,
  VoiceCapabilityReport,
} from '../utils/speech';
import { AssistantAvatar } from './AssistantAvatar';
import { VoiceInputControl } from './VoiceInputControl';

interface AssistantDrawerProps {
  open: boolean;
  isOnline: boolean;
  aiConfigured: boolean;
  messages: AssistantMessage[];
  loading: boolean;
  situationMode: AssistantSituationMode;
  onToggle: (open: boolean) => void;
  onAskQuestion: (question: string) => Promise<void>;
  onChangeSituationMode: (mode: AssistantSituationMode) => void;
  onClearHistory: () => Promise<void>;
  onOpenFullAssistant: () => void;
  onSwitchTab: (tab: TabId) => void;
}

export function AssistantDrawer({
  open,
  isOnline,
  aiConfigured,
  messages,
  loading,
  situationMode,
  onToggle,
  onAskQuestion,
  onChangeSituationMode,
  onClearHistory,
  onOpenFullAssistant,
  onSwitchTab,
}: AssistantDrawerProps) {
  const { locale, speechRate, t } = useLanguage();
  const [inputValue, setInputValue] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [simplifiedIds, setSimplifiedIds] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const [voiceSupport, setVoiceSupport] = useState<VoiceCapabilityReport>(() => detectVoiceSupport());

  useEffect(() => {
    const unsubscribe = subscribeVoiceSupportChanges(setVoiceSupport);
    return () => {
      unsubscribe();
    };
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = inputValue.trim();
    if (!q || loading) return;
    setInputValue('');
    void onAskQuestion(q);
  };

  const speakMessage = (msg: AssistantMessage) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setVoiceNotice(null);
    const isSimple = Boolean(simplifiedIds[msg.id]);
    const text = [
      msg.title || '',
      isSimple && msg.simpleText ? msg.simpleText : msg.text,
      !isSimple && msg.steps ? msg.steps.join('. ') : '',
    ]
      .filter(Boolean)
      .join('. ');

    const targetLocale = msg.language || locale;
    speakText(text, targetLocale, speechRate, {
      onStart: () => setSpeakingId(msg.id),
      onEnd: () => setSpeakingId((curr) => (curr === msg.id ? null : curr)),
      onUnsupportedLanguage: (reason) => {
        setSpeakingId(null);
        setVoiceNotice(reason);
      },
      onError: (reason) => {
        setSpeakingId(null);
        setVoiceNotice(reason);
      },
    });
  };

  const activeMeta = SITUATION_MODES.find((m) => m.id === situationMode) || SITUATION_MODES[0];
  const faqs = locale === 'qu-chanka' ? activeMeta.faqsQu : activeMeta.faqs;
  const quVoiceMissing = locale === 'qu-chanka' && !voiceSupport.quChankaSupported;

  return (
    <>
      <button
        type="button"
        onClick={() => onToggle(!open)}
        aria-label={t('nav.asistente')}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-light-primary text-light-on-primary shadow-lg hover:bg-light-secondary transition-colors whitespace-nowrap"
      >
        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
          support_agent
        </span>
        <span className="font-label text-label-md hidden sm:inline">{t('nav.asistente')}</span>
      </button>

      {open && (
        <aside
          aria-label={t('asistente.title')}
          className="fixed bottom-20 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[82vh] bg-light-surface-container-lowest border border-light-outline-variant rounded-lg shadow-xl flex flex-col overflow-hidden"
        >
          <header className="bg-light-primary text-light-on-primary px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <AssistantAvatar mode={situationMode} size="sm" />
              <div className="min-w-0">
                <span className="font-title text-title-md block leading-tight truncate">
                  {t('nav.asistente')}
                </span>
                <span className="font-body text-body-sm text-light-on-primary-container block truncate">
                  {isOnline ? t('common.online') : t('common.offline')} ·{' '}
                  {locale === 'qu-chanka' ? 'Quechua chanka – Ayacucho' : 'Español'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onToggle(false);
                  onOpenFullAssistant();
                }}
                className="px-2.5 py-1 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-sky-highlight whitespace-nowrap"
              >
                {locale === 'qu-chanka' ? 'Llapanta kichay' : 'Abrir completo'}
              </button>
              <button
                type="button"
                onClick={() => onToggle(false)}
                aria-label={t('common.close')}
                className="p-1 text-light-on-primary-container hover:text-light-on-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </header>

          {!isOnline && (
            <div className="px-3 py-2 bg-warning-container text-on-warning-container font-body text-body-sm border-b border-warning/20">
              {getOfflineModeNotice(locale)}
            </div>
          )}

          {quVoiceMissing && (
            <div className="px-3 py-2 bg-sky-soft text-light-on-secondary-container font-body text-body-sm border-b border-light-outline-variant">
              {t('asistente.noQuVoiceWarning')}
            </div>
          )}

          {voiceNotice && (
            <div
              role="alert"
              className="px-3 py-2 bg-accent-container text-on-accent-container font-body text-body-sm border-b border-accent/20 flex items-center justify-between gap-2"
            >
              <span>{voiceNotice}</span>
              <button
                type="button"
                onClick={() => setVoiceNotice(null)}
                className="font-label text-label-sm underline shrink-0"
              >
                {t('common.close')}
              </button>
            </div>
          )}

          {/* Modos rápidos */}
          <div className="px-3 py-2 bg-light-surface-container-lowest border-b border-light-outline-variant flex items-center gap-1.5 overflow-x-auto">
            {SITUATION_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeSituationMode(m.id)}
                className={`px-2.5 py-1 rounded font-label text-label-sm whitespace-nowrap shrink-0 ${
                  situationMode === m.id
                    ? m.id === 'durante'
                      ? 'bg-accent text-on-accent'
                      : 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-low text-light-primary hover:bg-sky-soft'
                }`}
              >
                {locale === 'qu-chanka' ? m.shortTitleQu : m.shortTitle}
              </button>
            ))}
          </div>

          <div
            ref={scrollRef}
            className="p-3.5 h-72 overflow-y-auto flex flex-col gap-3 bg-light-surface-container-low font-body text-body-sm"
          >
            {messages.map((msg) => {
              const simple = Boolean(simplifiedIds[msg.id]);
              return (
                <div
                  key={msg.id}
                  className={
                    msg.isUser
                      ? 'self-end bg-light-primary text-light-on-primary rounded p-2.5 max-w-[85%]'
                      : 'self-start bg-light-surface-container-lowest border border-light-outline-variant rounded p-3 text-light-on-surface max-w-[95%] flex flex-col gap-1.5'
                  }
                >
                  {!msg.isUser && (
                    <div className="flex flex-wrap items-center justify-between gap-2 font-label text-label-sm">
                      <span className={msg.urgency === 'urgente' ? 'text-accent' : 'text-light-secondary'}>
                        {msg.urgency === 'urgente'
                          ? locale === 'qu-chanka'
                            ? 'Kunanpacha'
                            : 'Urgente'
                          : msg.mode === 'ai'
                          ? locale === 'qu-chanka'
                            ? 'IA internetwan'
                            : 'IA en línea'
                          : locale === 'qu-chanka'
                          ? 'Waqaychasqa'
                          : 'Información guardada'}
                      </span>
                      {msg.validationStatus && msg.language === 'qu-chanka' && (
                        <span className="text-light-on-surface-variant">
                          {msg.validationStatus === 'validada_base'
                            ? t('asistente.validationTagBase')
                            : t('asistente.validationTagPending')}
                        </span>
                      )}
                    </div>
                  )}

                  {msg.title && <p className="font-title text-title-md text-light-primary">{msg.title}</p>}

                  {simple && msg.simpleText ? (
                    <p className="p-2 rounded bg-sky-soft text-light-on-secondary-container">{msg.simpleText}</p>
                  ) : (
                    <>
                      <p>{msg.text}</p>
                      {msg.steps && msg.steps.length > 0 && (
                        <ol className="list-decimal pl-4 flex flex-col gap-1 text-light-on-surface-variant">
                          {msg.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                      )}
                    </>
                  )}

                  {!msg.isUser && msg.importantNote && (
                    <p className="p-2 rounded bg-accent-container text-on-accent-container font-medium">
                      {msg.importantNote}
                    </p>
                  )}

                  {!msg.isUser && msg.clarifyingOptions && msg.clarifyingOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {msg.clarifyingOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => void onAskQuestion(opt)}
                          className="px-2 py-1 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-primary hover:bg-sky-soft"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  {!msg.isUser && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {voiceSupport.speechSynthesisSupported && (
                          <button
                            type="button"
                            onClick={() => speakMessage(msg)}
                            className="inline-flex items-center gap-1 text-light-secondary font-label text-label-sm hover:underline"
                          >
                            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                              {speakingId === msg.id
                                ? 'stop_circle'
                                : (msg.language || locale) === 'qu-chanka' && !voiceSupport.quChankaSupported
                                ? 'voice_over_off'
                                : 'volume_up'}
                            </span>
                            <span>
                              {speakingId === msg.id ? t('asistente.stopListenBtn') : t('asistente.listenBtn')}
                            </span>
                          </button>
                        )}
                      {msg.simpleText && (
                        <button
                          type="button"
                          onClick={() =>
                            setSimplifiedIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                          }
                          className="text-light-primary font-label text-label-sm hover:underline"
                        >
                          {simple ? t('asistente.fullStepsBtn') : t('asistente.simplifyBtn')}
                        </button>
                      )}
                      {msg.actionTab && (
                        <button
                          type="button"
                          onClick={() => {
                            onToggle(false);
                            onSwitchTab(msg.actionTab!);
                          }}
                          className="text-accent font-label text-label-sm hover:underline ml-auto"
                        >
                          {msg.actionLabel || t('nav.mapa')}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="self-start bg-light-surface-container-lowest border border-light-outline-variant rounded p-2.5 text-light-on-surface-variant">
                {locale === 'qu-chanka' ? 'Maskachkan...' : 'Consultando orientación verificada...'}
              </div>
            )}
          </div>

          <div className="p-3 border-t border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-body-sm">
              <span className="text-light-on-surface-variant truncate">{getMandatoryDisclaimer(locale)}</span>
              <button
                type="button"
                onClick={() => void onClearHistory()}
                className="font-label text-label-sm text-light-error hover:underline whitespace-nowrap shrink-0"
              >
                {t('asistente.clearHistory')}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {faqs.slice(0, 2).map((faq) => (
                <button
                  key={faq}
                  type="button"
                  onClick={() => void onAskQuestion(faq)}
                  className="px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-secondary hover:text-light-on-secondary transition-colors truncate max-w-full"
                >
                  {faq}
                </button>
              ))}
            </div>

            <VoiceInputControl
              compact
              isOnline={isOnline}
              aiConfigured={aiConfigured}
              draftValue={inputValue}
              onChangeDraft={setInputValue}
              onFocusDraft={() => inputRef.current?.focus()}
              disabled={loading}
            />

            <form onSubmit={handleSubmit} className="flex gap-2 items-stretch">
              <label htmlFor="assistant-drawer-input" className="sr-only">
                {t('asistente.inputPlaceholder')}
              </label>
              <textarea
                ref={inputRef}
                id="assistant-drawer-input"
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
                className="flex-1 rounded border border-light-outline-variant px-3 py-1.5 font-body text-body-sm resize-none focus:border-light-secondary focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !inputValue.trim()}
                className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {t('asistente.sendBtn')}
              </button>
            </form>
          </div>
        </aside>
      )}
    </>
  );
}
