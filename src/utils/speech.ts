import { LocaleCode } from '../types';

export interface VoiceCapabilityReport {
  speechSynthesisSupported: boolean;
  esSupported: boolean;
  quChankaSupported: boolean;
  esVoices: string[];
  quVoices: string[];
  recognitionSupported: boolean;
  mediaRecorderSupported: boolean;
}

const QUECHUA_VOICE_REGEX = /^(qu|quz|qul|quy|quh|qvi)/i;

export function detectVoiceSupport(): VoiceCapabilityReport {
  const hasSynth = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const voices = hasSynth ? window.speechSynthesis.getVoices() : [];

  const esVoices = voices
    .filter((v) => v.lang.toLowerCase().startsWith('es'))
    .map((v) => `${v.name} (${v.lang})`);

  const quVoices = voices
    .filter(
      (v) =>
        QUECHUA_VOICE_REGEX.test(v.lang) ||
        v.name.toLowerCase().includes('quechua') ||
        v.name.toLowerCase().includes('runasimi') ||
        v.name.toLowerCase().includes('chanka')
    )
    .map((v) => `${v.name} (${v.lang})`);

  const recognitionSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );

  const mediaRecorderSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  return {
    speechSynthesisSupported: hasSynth,
    esSupported: hasSynth && (voices.length === 0 || esVoices.length > 0),
    quChankaSupported: hasSynth && quVoices.length > 0,
    esVoices,
    quVoices,
    recognitionSupported,
    mediaRecorderSupported,
  };
}

export function subscribeVoiceSupportChanges(
  onChange: (report: VoiceCapabilityReport) => void
): () => void {
  onChange(detectVoiceSupport());
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }
  const synth = window.speechSynthesis;
  const handleVoicesChanged = () => {
    onChange(detectVoiceSupport());
  };
  synth.addEventListener?.('voiceschanged', handleVoicesChanged);
  return () => {
    synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
  };
}

let activeSpeechSession = 0;

export function stopSpeaking(): void {
  activeSpeechSession += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel failures on restricted browsers
    }
  }
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onUnsupportedLanguage?: (reason: string) => void;
  onError?: (reason: string) => void;
}

function splitSpeechChunks(text: string, maxLen = 185): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const sentences = normalized.match(/[^.!?]+[.!?]*/g) || [normalized];
  const chunks: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    if ((current ? `${current} ${sentence}` : sentence).length <= maxLen) {
      current = current ? `${current} ${sentence}` : sentence;
    } else {
      if (current) {
        chunks.push(current);
        current = '';
      }
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        const words = sentence.split(' ');
        for (const word of words) {
          if ((current ? `${current} ${word}` : word).length <= maxLen) {
            current = current ? `${current} ${word}` : word;
          } else {
            if (current) chunks.push(current);
            current = word;
          }
        }
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function mapSpeechErrorMessage(errorCode: string | undefined, locale: LocaleCode): string {
  const isQu = locale === 'qu-chanka';
  switch (errorCode) {
    case 'language-unavailable':
    case 'voice-unavailable':
      return isQu
        ? 'Dispositivoykipa kunka motorninqa manam Quechua chanka – Ayacucho simita riqsinchu nitaq ñawinchayta atinchu. Qillqasqata ñawinchay.'
        : 'El motor de voz del sistema no tiene disponible una voz compatible para este idioma.';
    case 'not-allowed':
      return isQu
        ? 'Navegadorqa manam kunka uyarichiyta saqinchu. Pantallapi ñitiy hinaspa yapamanta yanay.'
        : 'El navegador bloqueó la reproducción de audio automática. Toca el botón nuevamente para escuchar.';
    case 'audio-busy':
    case 'audio-hardware':
      return isQu
        ? 'Dispositivopa kunka lluqsinanqa ocupasqa utaq mana llamkachkaqmi kachkan.'
        : 'El dispositivo de audio está ocupado o no disponible en este momento.';
    case 'network':
      return isQu
        ? 'Kay kunka vozqa internetwan llamkan; kunanqa mana internetniyuqmi kachkan.'
        : 'La voz seleccionada requiere conexión a internet para sintetizar el audio.';
    default:
      return isQu
        ? `Manam kunkawan ñawinchayta atirqachu (${errorCode || 'pantay'}). Qillqasqata ñawinchay.`
        : `No se pudo leer la respuesta por voz (${errorCode || 'error del motor de voz'}).`;
  }
}

/**
 * Speaks text cleanly via Web Speech API (window.speechSynthesis).
 * CRITICAL AUTHENTICITY RULE:
 * Never pretends Spanish TTS is Quechua Chanka pronunciation.
 * If locale === 'qu-chanka' and no genuine Quechua voice exists, refuses TTS playback
 * and notifies caller via onUnsupportedLanguage (or onError fallback).
 */
export function speakText(
  text: string,
  locale: LocaleCode,
  rate: number,
  callbacks: SpeakCallbacks = {}
): boolean {
  const notifyUnsupported = (msg: string) => {
    if (callbacks.onUnsupportedLanguage) {
      callbacks.onUnsupportedLanguage(msg);
    } else {
      callbacks.onError?.(msg);
    }
  };

  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    notifyUnsupported(
      locale === 'qu-chanka'
        ? 'Navegadorniykiqa manam Web Speech API kunka leeqta hapinchu. Qillqasqata ñawinchay.'
        : 'Este navegador no es compatible con la Web Speech API para lectura por voz.'
    );
    return false;
  }

  const chunks = splitSpeechChunks(text);
  if (chunks.length === 0) {
    callbacks.onEnd?.();
    return false;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  let selectedVoice: SpeechSynthesisVoice | undefined;
  let targetLang = 'es-PE';

  if (locale === 'qu-chanka') {
    selectedVoice = voices.find(
      (v) =>
        QUECHUA_VOICE_REGEX.test(v.lang) ||
        v.name.toLowerCase().includes('quechua') ||
        v.name.toLowerCase().includes('runasimi') ||
        v.name.toLowerCase().includes('chanka')
    );

    if (!selectedVoice) {
      notifyUnsupported(
        'El motor de voz del sistema no reconoce Quechua chanka – Ayacucho (manam Quechua Chanka kunka leeq kanchu). No se usa voz española para no distorsionar la pronunciación; lee el texto validado.'
      );
      return false;
    }
    targetLang = selectedVoice.lang;
  } else {
    selectedVoice =
      voices.find((v) => v.lang.toLowerCase() === 'es-pe') ||
      voices.find((v) => v.lang.toLowerCase() === 'es-419') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    targetLang = selectedVoice?.lang || 'es-PE';
  }

  activeSpeechSession += 1;
  const sessionId = activeSpeechSession;
  let started = false;
  let failed = false;

  try {
    synth.cancel();
  } catch {
    // Ignore cancel errors
  }

  const clampedRate = Math.min(2, Math.max(0.5, Number.isFinite(rate) ? rate : 1));

  const speakChunkAt = (idx: number) => {
    if (sessionId !== activeSpeechSession || failed) return;
    if (idx >= chunks.length) {
      callbacks.onEnd?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    utterance.lang = targetLang;
    utterance.rate = clampedRate;

    utterance.onstart = () => {
      if (sessionId !== activeSpeechSession) return;
      if (!started) {
        started = true;
        callbacks.onStart?.();
      }
    };

    utterance.onend = () => {
      if (sessionId !== activeSpeechSession || failed) return;
      speakChunkAt(idx + 1);
    };

    utterance.onerror = (ev) => {
      if (sessionId !== activeSpeechSession || failed) return;
      const errCode = (ev as { error?: string }).error;
      if (errCode === 'canceled' || errCode === 'interrupted') {
        callbacks.onEnd?.();
        return;
      }
      failed = true;
      const friendly = mapSpeechErrorMessage(errCode, locale);
      if (errCode === 'language-unavailable' || errCode === 'voice-unavailable') {
        notifyUnsupported(friendly);
      } else {
        callbacks.onError?.(friendly);
      }
      callbacks.onEnd?.();
    };

    try {
      synth.speak(utterance);
    } catch {
      failed = true;
      callbacks.onError?.(mapSpeechErrorMessage('synthesis-failed', locale));
      callbacks.onEnd?.();
    }
  };

  window.setTimeout(() => {
    if (sessionId === activeSpeechSession) {
      speakChunkAt(0);
    }
  }, 20);

  return true;
}

export type VoiceInputEngine = 'browser_es_pe' | 'server_transcribe' | 'none';

export interface VoiceInputStrategy {
  supported: boolean;
  engine: VoiceInputEngine;
  reasonIfUnsupported?: string;
}

export function detectVoiceInputStrategy(
  speechLang: LocaleCode,
  isOnline: boolean,
  aiConfigured: boolean
): VoiceInputStrategy {
  const support = detectVoiceSupport();

  if (speechLang === 'es') {
    if (support.recognitionSupported) {
      return { supported: true, engine: 'browser_es_pe' };
    }
    if (support.mediaRecorderSupported && isOnline && aiConfigured) {
      return { supported: true, engine: 'server_transcribe' };
    }
    return {
      supported: false,
      engine: 'none',
      reasonIfUnsupported: !support.recognitionSupported && !isOnline
        ? 'Este navegador no incluye reconocimiento de voz nativo sin internet. Escribe tu consulta abajo.'
        : 'El navegador no soporta dictado por voz en Español. Puedes escribir tu pregunta o usar Chrome/Edge.',
    };
  }

  // speechLang === 'qu-chanka'
  // CRITICAL HONESTY RULE: Never silently fall back to Spanish ASR for Quechua chanka – Ayacucho.
  if (support.mediaRecorderSupported && isOnline && aiConfigured) {
    return { supported: true, engine: 'server_transcribe' };
  }

  return {
    supported: false,
    engine: 'none',
    reasonIfUnsupported: !isOnline
      ? 'Mana internetniyuqmi kachkanki: kay dispositivopiqa manam Quechua chanka – Ayacucho kunkata riqsiq motor kanchu. Ama pantanapaqqa manam español kunka riqsiqtaqa churanchikchu; makiwan qillqay utaq voz akllanata Españolman tikray.'
      : 'Este dispositivo/servidor no tiene motor compatible activo para transcribir Quechua chanka – Ayacucho por voz. No se usa reconocimiento en español para evitar errores; escribe tu pregunta en quechua chanka o cambia la captura de voz a Español.',
  };
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface DictationHandle {
  stop: () => void;
  cancel: () => void;
}

export function startVoiceQuestionDictation(
  locale: LocaleCode,
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void,
  onInterim?: (interimText: string) => void
): DictationHandle | null {
  if (typeof window === 'undefined') return null;

  if (locale === 'qu-chanka') {
    onError(
      'Manam kay navegadorpi Quechua chanka – Ayacucho kunkata riqsiq motor kanchu. Makiwan qillqay utaq internet kaptin transcripción nisqawan llamkachiy.'
    );
    onEnd();
    return null;
  }

  const SpeechRec =
    (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
      .webkitSpeechRecognition;

  if (!SpeechRec) {
    onError(
      'El dictado por voz no es compatible con este navegador. Puedes escribir tu pregunta o grabar audio.'
    );
    onEnd();
    return null;
  }

  let canceled = false;
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };

  try {
    const rec = new SpeechRec();
    rec.lang = 'es-PE';
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      if (canceled) return;
      let finalSegment = '';
      let interimSegment = '';
      for (let i = event.resultIndex || 0; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res?.[0]?.transcript || '';
        if (res.isFinal) {
          finalSegment += (finalSegment ? ' ' : '') + txt.trim();
        } else {
          interimSegment += (interimSegment ? ' ' : '') + txt.trim();
        }
      }
      if (onInterim) {
        onInterim(interimSegment.trim());
      }
      if (finalSegment.trim()) {
        onTranscript(finalSegment.trim());
      }
    };

    rec.onerror = (ev) => {
      if (canceled) {
        finish();
        return;
      }
      const code = ev.error;
      if (code === 'aborted') {
        finish();
        return;
      }
      const friendly =
        code === 'not-allowed' || code === 'service-not-allowed'
          ? 'Permiso de micrófono denegado. Habilita el micrófono en tu navegador para dictar.'
          : code === 'no-speech'
          ? 'No se detectó voz. Acércate al micrófono e intenta de nuevo.'
          : code === 'network'
          ? 'El dictado del navegador requiere conexión para procesar el audio en este dispositivo.'
          : `No se pudo reconocer el dictado (${code}).`;
      onError(friendly);
      finish();
    };

    rec.onend = () => finish();
    rec.start();

    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          finish();
        }
      },
      cancel: () => {
        canceled = true;
        try {
          rec.abort();
        } catch {
          // Ignore abort errors
        }
        finish();
      },
    };
  } catch {
    onError('No se pudo iniciar el reconocimiento de voz.');
    finish();
    return null;
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el audio grabado.'));
    reader.readAsDataURL(blob);
  });
}

export interface RecordedAudioResult {
  url: string;
  blob: Blob;
  mimeType: string;
  base64: string;
  durationNote: string;
}

export class AudioQuestionRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private canceled = false;

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('Grabación de audio no compatible en este navegador.');
    }
    this.canceled = false;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(this.stream);
    this.mediaRecorder.ondataavailable = (e) => {
      if (!this.canceled && e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.mediaRecorder.start(250);
  }

  private cleanupTracks(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.mediaRecorder = null;
  }

  cancel(): void {
    this.canceled = true;
    this.chunks = [];
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.onstop = () => {
        this.cleanupTracks();
      };
      try {
        this.mediaRecorder.stop();
      } catch {
        this.cleanupTracks();
      }
    } else {
      this.cleanupTracks();
    }
  }

  stop(): Promise<RecordedAudioResult> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('No hay grabación activa.'));
        return;
      }
      const recorder = this.mediaRecorder;
      recorder.onstop = async () => {
        if (this.canceled) {
          this.cleanupTracks();
          reject(new Error('Grabación cancelada.'));
          return;
        }
        try {
          const mime = recorder.mimeType || 'audio/webm';
          const blob = new Blob(this.chunks, { type: mime });
          const url = URL.createObjectURL(blob);
          const base64 = await blobToBase64(blob);
          this.cleanupTracks();
          resolve({
            url,
            blob,
            mimeType: mime,
            base64,
            durationNote: `${Math.max(1, Math.round(blob.size / 1024))} KB`,
          });
        } catch (err) {
          this.cleanupTracks();
          reject(err instanceof Error ? err : new Error('Error procesando el audio grabado.'));
        }
      };
      recorder.stop();
    });
  }
}

export async function transcribeRecordedAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: LocaleCode;
  signal?: AbortSignal;
}): Promise<{ transcript: string }> {
  const res = await fetch('/api/assistant/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64: params.audioBase64,
      mimeType: params.mimeType,
      language: params.language,
    }),
    signal: params.signal,
  });

  const data = (await res.json().catch(() => ({}))) as {
    transcript?: string;
    error?: string;
  };

  if (!res.ok || !data.transcript) {
    throw new Error(
      data.error ||
        (params.language === 'qu-chanka'
          ? 'Manam audiota qillqaman tikrayta atirqachu.'
          : 'No se pudo transcribir el audio.')
    );
  }

  return { transcript: data.transcript };
}
