import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { HelpContact, TabId } from '../../types';

interface EmergenciaViewProps {
  contacts: HelpContact[];
  isOnline: boolean;
  lastSync: string;
  onSwitchTab: (tab: TabId) => void;
}

export function EmergenciaView({ contacts, isOnline, lastSync, onSwitchTab }: EmergenciaViewProps) {
  const { locale, t } = useLanguage();
  const [deviceFeedback, setDeviceFeedback] = useState<string>('');
  const [soundActive, setSoundActive] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  useEffect(() => {
    return () => {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
        oscRef.current = null;
      }
    };
  }, []);

  const handleVibrate = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([300, 150, 300]);
      setDeviceFeedback(
        locale === 'qu-chanka'
          ? 'Dispositivopi kuyuchiy (vibración) qallarisqa.'
          : 'Vibración activada en el dispositivo.'
      );
    } else {
      setDeviceFeedback(
        locale === 'qu-chanka'
          ? 'Kay navegadorpiqa vibración manam llamkanchu.'
          : 'Vibración no compatible en este navegador o dispositivo.'
      );
    }
  };

  const handleToggleSound = () => {
    if (oscRef.current) {
      try {
        oscRef.current.stop();
      } catch {
        // Ignore
      }
      oscRef.current = null;
      setSoundActive(false);
      setDeviceFeedback(
        locale === 'qu-chanka' ? 'Qapariy uyarichiy sayachisqa.' : 'Señal sonora local detenida.'
      );
      return;
    }

    try {
      const AudioContextCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = audioCtxRef.current || new AudioContextCtor();
      audioCtxRef.current = ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      setSoundActive(true);
      setDeviceFeedback(
        locale === 'qu-chanka'
          ? 'App kichasqa kaptinqa qapariy uyarikuchkanmi.'
          : 'Señal sonora local activa mientras la app permanezca abierta.'
      );
    } catch {
      setDeviceFeedback(
        locale === 'qu-chanka'
          ? 'Navegadormi uyarichiyta harkarusqa.'
          : 'El navegador bloqueó el audio o no es compatible.'
      );
    }
  };

  const handlePrepareSMS = () => {
    const body = encodeURIComponent(
      'EMERGENCIA HUAMANGA PREVIENE: Solicito apoyo ante lluvias/inundación.'
    );
    window.location.href = `sms:?body=${body}`;
    setDeviceFeedback(
      locale === 'qu-chanka'
        ? 'SMS wakichisqa. Celular mensajería ukhupi apachiyta chiqapchay.'
        : 'Abriendo aplicación de mensajería con texto de emergencia prellenado.'
    );
  };

  const defaultFeedback =
    locale === 'qu-chanka'
      ? 'App kichasqa kaptinlla hinaspa qam saqiptikilla llamkan.'
      : 'Solo funciona con la app abierta y autorización del usuario.';

  return (
    <section className="flex flex-col gap-6">
      <div className="bg-light-primary text-light-on-primary rounded-lg p-6 sm:p-8 border-2 border-light-error flex flex-col gap-6">
        {/* Barra superior de emergencia */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-light-primary-container pb-4">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-light-error-container text-headline-lg" aria-hidden="true">
              emergency
            </span>
            <div>
              <h1 className="font-headline text-headline-lg text-light-on-primary">{t('emergencia.title')}</h1>
              <p className="font-body text-body-md text-light-on-primary-container">{t('emergencia.subtitle')}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span
              className={`px-3 py-1 rounded font-label text-label-md whitespace-nowrap ${
                isOnline ? 'bg-success text-on-success' : 'bg-light-error text-light-on-error'
              }`}
            >
              {isOnline ? t('emergencia.onlineTag') : t('emergencia.offlineTag')}
            </span>
            <span className="font-mono text-mono-md text-light-on-primary-container tabular-nums">
              {t('common.lastSync')}: {lastSync}
            </span>
          </div>
        </div>

        {/* Estado de última sincronización local */}
        <div className="rounded-md bg-light-primary-container border border-light-outline p-3.5 flex items-center justify-between gap-2">
          <div>
            <span className="font-label text-label-sm text-light-on-primary-container">
              {t('common.lastSync')}
            </span>
            <p className="font-mono text-mono-md text-light-on-primary mt-0.5 tabular-nums">{lastSync}</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSwitchTab('inicio')}
              className="px-3 py-1.5 rounded border border-light-outline text-light-on-primary-container font-label text-label-md hover:bg-light-primary transition-colors whitespace-nowrap"
            >
              {t('emergencia.backNormal')}
            </button>
            <span className="material-symbols-outlined text-sky-highlight text-headline-sm" aria-hidden="true">
              offline_pin
            </span>
          </div>
        </div>

        {/* Botones Grandes de Acción Rápida */}
        <div aria-label={t('emergencia.title')} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onSwitchTab('reportar')}
            className="p-5 rounded-md bg-accent text-on-accent font-headline text-title-lg flex items-center justify-between gap-3 hover:bg-light-tertiary transition-colors"
          >
            <span className="flex items-center gap-3">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                add_alert
              </span>
              <span className="text-left">{t('emergencia.btnReport')}</span>
            </span>
            <span className="material-symbols-outlined" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('mapa')}
            className="p-5 rounded-md bg-light-secondary text-light-on-secondary font-headline text-title-lg flex items-center justify-between gap-3 hover:bg-sky-highlight transition-colors"
          >
            <span className="flex items-center gap-3">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                map
              </span>
              <span className="text-left">{t('emergencia.btnMap')}</span>
            </span>
            <span className="material-symbols-outlined" aria-hidden="true">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('guia')}
            className="p-5 rounded-md bg-light-surface-container-lowest text-light-primary font-headline text-title-lg flex items-center justify-between gap-3 hover:bg-light-secondary-container transition-colors"
          >
            <span className="flex items-center gap-3">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                health_and_safety
              </span>
              <span className="text-left">{t('emergencia.btnGuide')}</span>
            </span>
            <span className="material-symbols-outlined" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>

        {/* Reglas Clave Inmediatas */}
        <div className="rounded-md bg-light-primary-container border border-light-outline p-4 flex flex-col gap-2">
          <h2 className="font-title text-title-md text-light-on-primary">{t('emergencia.priorityTitle')}</h2>
          {locale === 'qu-chanka' ? (
            <ul className="flex flex-col gap-1.5 font-body text-body-md text-light-on-primary-container list-disc pl-5">
              <li>Hatun allin allpata maskay wayqukunamanta karupi.</li>
              <li>Amapuni yakuwan huntasqa callekunata nitaq kallpa yakuta chimpankichu.</li>
              <li>Postekunamanta hinaspa wichisqa electricidad cablekunamanta karunchakuy.</li>
            </ul>
          ) : (
            <ul className="flex flex-col gap-1.5 font-body text-body-md text-light-on-primary-container list-disc pl-5">
              <li>Busca una zona alta y segura lejos de cauces.</li>
              <li>No cruces calles inundadas ni corrientes de agua.</li>
              <li>Aléjate de postes y cables eléctricos caídos.</li>
            </ul>
          )}
        </div>

        {/* Contactos de Emergencia + Señales Locales */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-light-primary-container border border-light-outline rounded-md p-5 flex flex-col gap-3">
            <h2 className="font-title text-title-lg text-light-on-primary">{t('emergencia.contactsTitle')}</h2>
            <div className="flex flex-col gap-2">
              {contacts.map((c) => (
                <a
                  key={c.id}
                  href={`tel:${c.phone}`}
                  className="px-4 py-3 rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg flex items-center justify-between hover:bg-light-secondary-container transition-colors"
                >
                  <span>
                    {c.institution} · {c.phone}
                  </span>
                  <span className="material-symbols-outlined" aria-hidden="true">
                    call
                  </span>
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={handlePrepareSMS}
              className="mt-1 px-4 py-2.5 rounded border border-light-outline-variant bg-light-primary text-light-on-primary font-label text-label-md flex items-center justify-center gap-2 hover:bg-light-secondary transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                sms
              </span>
              <span>{t('emergencia.prepareSms')}</span>
            </button>
            <p className="font-body text-body-sm text-light-on-primary-container">
              {locale === 'qu-chanka'
                ? 'Qayay hinaspa SMS apachiyqa celular señalta munanmi. SMSqa qam chiqapchaptikilla apachikun.'
                : 'Llamadas y SMS requieren cobertura celular y pueden tener costo. El SMS se prepara en tu app y no se envía sin tu confirmación.'}
            </p>
          </div>

          <div className="bg-light-primary-container border border-light-outline rounded-md p-5 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-on-primary">{t('emergencia.signalsTitle')}</h2>
            <p className="font-body text-body-sm text-light-on-primary-container">
              {locale === 'qu-chanka'
                ? 'App kichasqa kaptinlla hinaspa qam kichaptikilla vibración hinaspa qapariy llamkan.'
                : 'La vibración y señal sonora funcionan únicamente mientras la aplicación esté abierta, el navegador lo permita y tú las actives.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleVibrate}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-primary font-label text-label-md flex items-center justify-center gap-2 hover:bg-light-secondary-container transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  vibration
                </span>
                <span>{t('emergencia.vibrate')}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleSound}
                className="px-4 py-2.5 rounded bg-light-error text-light-on-error font-label text-label-md flex items-center justify-center gap-2 hover:opacity-90 transition-colors"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {soundActive ? 'volume_off' : 'volume_up'}
                </span>
                <span>{soundActive ? t('emergencia.stopSound') : t('emergencia.sound')}</span>
              </button>
            </div>
            <p className="font-mono text-mono-md text-light-on-primary-container">
              {deviceFeedback || defaultFeedback}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
