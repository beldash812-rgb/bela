import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { LocaleCode } from '../types';
import {
  AudioQuestionRecorder,
  detectVoiceInputStrategy,
  DictationHandle,
  startVoiceQuestionDictation,
  transcribeRecordedAudio,
} from '../utils/speech';

type VoiceCaptureState = 'idle' | 'listening_es' | 'recording_audio' | 'transcribing';

interface VoiceInputControlProps {
  isOnline: boolean;
  aiConfigured: boolean;
  draftValue: string;
  onChangeDraft: (nextValue: string) => void;
  onFocusDraft?: () => void;
  disabled?: boolean;
  compact?: boolean;
}

function formatTimer(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VoiceInputControl({
  isOnline,
  aiConfigured,
  draftValue,
  onChangeDraft,
  onFocusDraft,
  disabled = false,
  compact = false,
}: VoiceInputControlProps) {
  const { locale, t } = useLanguage();
  const [voiceLang, setVoiceLang] = useState<LocaleCode>(locale);
  const [captureState, setCaptureState] = useState<VoiceCaptureState>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [transcriptReady, setTranscriptReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<{ url: string; size: string } | null>(null);

  const dictationRef = useRef<DictationHandle | null>(null);
  const recorderRef = useRef<AudioQuestionRecorder | null>(null);
  const transcribeAbortRef = useRef<AbortController | null>(null);
  const draftRef = useRef(draftValue);
  draftRef.current = draftValue;
  const recordedUrlRef = useRef<string | null>(null);
  recordedUrlRef.current = recordedAudioUrl?.url || null;

  // Keep voice language synchronized with app language when idle
  useEffect(() => {
    if (captureState === 'idle') {
      setVoiceLang(locale);
    }
  }, [locale, captureState]);

  // Clear review banner automatically if user clears or sends draft
  useEffect(() => {
    if (!draftValue.trim()) {
      setTranscriptReady(false);
    }
  }, [draftValue]);

  // Live elapsed timer during active recording/listening
  useEffect(() => {
    if (captureState !== 'listening_es' && captureState !== 'recording_audio') {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [captureState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      dictationRef.current?.cancel();
      recorderRef.current?.cancel();
      transcribeAbortRef.current?.abort();
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
    };
  }, []);

  const strategy = useMemo(
    () => detectVoiceInputStrategy(voiceLang, isOnline, aiConfigured),
    [voiceLang, isOnline, aiConfigured]
  );

  const appendTranscriptToDraft = (segment: string) => {
    const clean = segment.trim();
    if (!clean) return;
    const current = draftRef.current.trim();
    const updated = current ? `${current} ${clean}` : clean;
    onChangeDraft(updated);
    setTranscriptReady(true);
    window.setTimeout(() => onFocusDraft?.(), 50);
  };

  const handleStartCapture = async () => {
    if (disabled || captureState !== 'idle') return;
    setErrorMsg(null);
    setInterimText('');
    setElapsedSeconds(0);

    if (!strategy.supported) {
      setErrorMsg(strategy.reasonIfUnsupported || t('asistente.voiceEngineUnavailableQu'));
      return;
    }

    if (strategy.engine === 'browser_es_pe') {
      setCaptureState('listening_es');
      dictationRef.current = startVoiceQuestionDictation(
        'es',
        (finalChunk) => {
          appendTranscriptToDraft(finalChunk);
        },
        (err) => {
          setErrorMsg(err);
        },
        () => {
          setCaptureState((prev) => (prev === 'listening_es' ? 'idle' : prev));
          setInterimText('');
          dictationRef.current = null;
        },
        (liveInterim) => {
          setInterimText(liveInterim);
        }
      );
      return;
    }

    // Server transcription path via MediaRecorder (supports both Español and Quechua chanka – Ayacucho)
    try {
      const rec = new AudioQuestionRecorder();
      recorderRef.current = rec;
      await rec.start();
      setCaptureState('recording_audio');
    } catch (err) {
      recorderRef.current = null;
      setCaptureState('idle');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === 'qu-chanka'
          ? 'Manam micrófonota kichariyta atinchu.'
          : 'No se pudo acceder al micrófono.'
      );
    }
  };

  const handleStopAndTranscribe = async () => {
    if (captureState === 'listening_es') {
      dictationRef.current?.stop();
      dictationRef.current = null;
      setInterimText('');
      setCaptureState('idle');
      if (draftRef.current.trim()) {
        setTranscriptReady(true);
        onFocusDraft?.();
      }
      return;
    }

    if (captureState === 'recording_audio' && recorderRef.current) {
      const rec = recorderRef.current;
      recorderRef.current = null;
      try {
        const audio = await rec.stop();
        if (recordedAudioUrl) {
          URL.revokeObjectURL(recordedAudioUrl.url);
        }
        setRecordedAudioUrl({ url: audio.url, size: audio.durationNote });
        setCaptureState('transcribing');

        const controller = new AbortController();
        transcribeAbortRef.current = controller;

        const { transcript } = await transcribeRecordedAudio({
          audioBase64: audio.base64,
          mimeType: audio.mimeType,
          language: voiceLang,
          signal: controller.signal,
        });

        transcribeAbortRef.current = null;
        appendTranscriptToDraft(transcript);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : locale === 'qu-chanka'
            ? 'Manam audiota qillqaman tikrayta atirqachu.'
            : 'No se pudo transcribir la grabación.'
        );
      } finally {
        transcribeAbortRef.current = null;
        setCaptureState('idle');
      }
    }
  };

  const handleCancelCapture = () => {
    if (captureState === 'listening_es') {
      dictationRef.current?.cancel();
      dictationRef.current = null;
    } else if (captureState === 'recording_audio') {
      recorderRef.current?.cancel();
      recorderRef.current = null;
    } else if (captureState === 'transcribing') {
      transcribeAbortRef.current?.abort();
      transcribeAbortRef.current = null;
    }
    setInterimText('');
    setElapsedSeconds(0);
    setCaptureState('idle');
  };

  const isActive = captureState !== 'idle';

  return (
    <div className="flex flex-col gap-2">
      {/* Selector de idioma de captura + Botón de micrófono */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!isActive && (
            <button
              type="button"
              disabled={disabled || !strategy.supported}
              onClick={() => void handleStartCapture()}
              aria-label={`${t('asistente.micSpeakBtn')} (${
                voiceLang === 'qu-chanka' ? 'Quechua chanka – Ayacucho' : 'Español'
              })`}
              className={`inline-flex items-center gap-1.5 rounded border font-label transition-colors whitespace-nowrap ${
                compact ? 'px-2.5 py-1.5 text-label-sm' : 'px-3.5 py-2 text-label-sm'
              } ${
                strategy.supported
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary/40 hover:bg-light-secondary hover:text-light-on-secondary'
                  : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant opacity-60 cursor-not-allowed'
              }`}
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                mic
              </span>
              <span>{t('asistente.micSpeakBtn')}</span>
            </button>
          )}

          {/* Selector de idioma para entrada de voz */}
          <div
            role="group"
            aria-label={t('asistente.voiceLangLabel')}
            className="inline-flex items-center rounded border border-light-outline-variant overflow-hidden bg-light-surface-container-low"
          >
            <button
              type="button"
              disabled={isActive}
              onClick={() => {
                setVoiceLang('es');
                setErrorMsg(null);
              }}
              className={`px-2.5 py-1 font-label text-label-sm transition-colors disabled:opacity-60 ${
                voiceLang === 'es'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-sky-soft'
              }`}
            >
              Español
            </button>
            <button
              type="button"
              disabled={isActive}
              onClick={() => {
                setVoiceLang('qu-chanka');
                setErrorMsg(null);
              }}
              className={`px-2.5 py-1 font-label text-label-sm transition-colors disabled:opacity-60 ${
                voiceLang === 'qu-chanka'
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface-variant hover:bg-sky-soft'
              }`}
            >
              {compact ? 'Quechua chanka' : 'Quechua chanka – Ayacucho'}
            </button>
          </div>
        </div>

        {!compact && strategy.supported && !isActive && (
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {strategy.engine === 'browser_es_pe'
              ? t('asistente.voiceEngineBrowserEs')
              : t('asistente.voiceEngineServer')}
          </span>
        )}
      </div>

      {/* Indicador de grabación / escucha / transcripción + Botón para cancelar */}
      {isActive && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-md border border-light-error/50 bg-light-error-container text-light-on-error-container flex flex-col gap-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full bg-light-error animate-pulse shrink-0"
                aria-hidden="true"
              />
              <span className="material-symbols-outlined text-title-md text-light-error shrink-0" aria-hidden="true">
                {captureState === 'transcribing' ? 'hourglass_top' : 'graphic_eq'}
              </span>
              <span className="font-label text-label-sm font-semibold truncate">
                {captureState === 'transcribing'
                  ? t('asistente.transcribingLabel')
                  : captureState === 'listening_es'
                  ? t('asistente.recordingLiveEs')
                  : t('asistente.recordingAudioLabel')}
              </span>
              {captureState !== 'transcribing' && (
                <span className="font-mono text-mono-md px-1.5 py-0.5 rounded bg-light-surface-container-lowest text-light-error border border-light-error/30 shrink-0">
                  {formatTimer(elapsedSeconds)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {captureState !== 'transcribing' && (
                <button
                  type="button"
                  onClick={() => void handleStopAndTranscribe()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container transition-colors"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    stop_circle
                  </span>
                  <span>{t('asistente.micStopFinishBtn')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCancelCapture}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-error/50 bg-light-surface-container-lowest text-light-error font-label text-label-sm hover:bg-light-error hover:text-light-on-error transition-colors"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  close
                </span>
                <span>{t('asistente.micCancelBtn')}</span>
              </button>
            </div>
          </div>

          {interimText && (
            <p className="font-body text-body-sm italic bg-light-surface-container-lowest/80 px-2.5 py-1.5 rounded text-light-on-surface">
              {interimText}
            </p>
          )}
        </div>
      )}

      {/* Aviso honesto cuando no existe motor compatible en Quechua chanka – Ayacucho o navegador */}
      {!strategy.supported && !isActive && (
        <div className="p-2.5 rounded bg-sky-soft border border-light-outline-variant text-light-on-secondary-container font-body text-body-sm flex flex-wrap items-center justify-between gap-2">
          <span>{strategy.reasonIfUnsupported || t('asistente.voiceEngineUnavailableQu')}</span>
          {voiceLang === 'qu-chanka' && detectVoiceInputStrategy('es', isOnline, aiConfigured).supported && (
            <button
              type="button"
              onClick={() => {
                setVoiceLang('es');
                setErrorMsg(null);
              }}
              className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap hover:bg-light-primary-container"
            >
              {locale === 'qu-chanka' ? 'Español kunkaman tikray' : 'Usar voz en Español'}
            </button>
          )}
        </div>
      )}

      {/* Error específico de captura/transcripción */}
      {errorMsg && (
        <div className="p-2.5 rounded bg-accent-container text-on-accent-container border border-accent/30 font-body text-body-sm flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label={t('common.close')}
            className="font-label text-label-sm underline shrink-0"
          >
            {t('common.close')}
          </button>
        </div>
      )}

      {/* Banner de revisión y corrección de transcripción ANTES de enviar */}
      {transcriptReady && draftValue.trim().length > 0 && !isActive && (
        <div className="p-2.5 rounded bg-warning-container/60 border border-warning/40 text-on-warning-container flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-warning shrink-0 text-title-md" aria-hidden="true">
              edit_note
            </span>
            <span className="font-label text-label-sm">{t('asistente.transcriptReviewTitle')}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {strategy.supported && (
              <button
                type="button"
                onClick={() => void handleStartCapture()}
                className="px-2.5 py-1 rounded border border-warning/40 bg-light-surface-container-lowest text-light-primary font-label text-label-sm hover:bg-sky-soft"
              >
                {t('asistente.transcriptReRecordBtn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onChangeDraft('');
                setTranscriptReady(false);
                onFocusDraft?.();
              }}
              className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-error font-label text-label-sm hover:bg-light-error-container"
            >
              {t('asistente.transcriptDiscardBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Reproducción del último audio grabado localmente cuando aplique */}
      {recordedAudioUrl && !isActive && !compact && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <audio controls src={recordedAudioUrl.url} className="h-8 max-w-full" />
          <span className="font-mono text-mono-md text-light-on-surface-variant">
            {recordedAudioUrl.size}
          </span>
        </div>
      )}
    </div>
  );
}
