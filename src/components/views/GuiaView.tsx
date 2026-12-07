import { useEffect, useMemo, useState } from 'react';
import { BACKPACK_ITEMS, BACKPACK_ITEMS_QU, DEFENSORIA_SECTORS } from '../../data/initialData';
import { formatSectorName } from '../../i18n';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  detectVoiceSupport,
  speakText,
  stopSpeaking,
  subscribeVoiceSupportChanges,
  VoiceCapabilityReport,
} from '../../utils/speech';

interface GuiaViewProps {
  backpackState: Record<number, boolean>;
  onToggleBackpackItem: (idx: number) => void;
}

export function GuiaView({ backpackState, onToggleBackpackItem }: GuiaViewProps) {
  const { locale, speechRate, t } = useLanguage();
  const [accessibleMode, setAccessibleMode] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const [voiceSupport, setVoiceSupport] = useState<VoiceCapabilityReport>(() => detectVoiceSupport());

  useEffect(() => {
    const unsubscribe = subscribeVoiceSupportChanges(setVoiceSupport);
    return () => {
      unsubscribe();
      stopSpeaking();
    };
  }, []);

  const backpackList = locale === 'qu-chanka' ? BACKPACK_ITEMS_QU : BACKPACK_ITEMS;
  const completedCount = backpackList.filter((_, idx) => Boolean(backpackState[idx])).length;

  const handleToggleSpeech = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setVoiceNotice(null);
    const summaryText =
      locale === 'qu-chanka'
        ? 'Huamanga Previene harkakuy yachachikuy. Para ñawpaqninpi: mochilaykita wakichiy, documentokunata mana yakuyuq bolsapi waqaychay, drenajekunata pichay. Para chawpinpi: ama yakuyuq callekunata chimpankichu, cablekunamanta karunchakuy hinaspa 116 utaq 115 qayay.'
        : 'Guía preventiva de Huamanga Previene. Antes de una inundación: prepara tu mochila de emergencia, protege documentos en bolsa impermeable, limpia drenajes y ubica zonas seguras en altura. Durante una inundación: no cruces calles inundadas ni corrientes de agua, aléjate de ríos y cables eléctricos caídos, y llama al 116 o 115. Después del evento: no ingreses a viviendas dañadas ni toques aguas estancadas.';

    speakText(summaryText, locale, accessibleMode ? Math.min(0.9, speechRate) : speechRate, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onUnsupportedLanguage: (reason) => {
        setSpeaking(false);
        setVoiceNotice(reason);
      },
      onError: (reason) => {
        setSpeaking(false);
        setVoiceNotice(reason);
      },
    });
  };

  const proseSize = accessibleMode ? 'text-body-lg leading-relaxed' : 'text-body-md';
  const quVoiceMissing = locale === 'qu-chanka' && !voiceSupport.quChankaSupported;

  return (
    <section className={`flex flex-col gap-8 ${accessibleMode ? 'max-w-4xl mx-auto' : ''}`}>
      {/* Encabezado y Modo Lectura Accesible */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-success font-label text-label-sm mb-2">
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              offline_pin
            </span>
            <span>{t('guia.offlineBadge')}</span>
          </div>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-light-primary">
            {t('guia.title')}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose mt-1">
            {t('guia.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAccessibleMode((prev) => !prev)}
            aria-pressed={accessibleMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded border font-label text-label-md transition-colors whitespace-nowrap ${
              accessibleMode
                ? 'bg-light-primary text-light-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant hover:bg-light-secondary-container'
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              accessibility_new
            </span>
            <span>{accessibleMode ? t('guia.accessibleOn') : t('guia.accessibleOff')}</span>
          </button>

          {voiceSupport.speechSynthesisSupported && !quVoiceMissing && (
            <button
              type="button"
              onClick={handleToggleSpeech}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {speaking ? 'stop_circle' : 'volume_up'}
              </span>
              <span>{speaking ? t('guia.stopVoice') : t('guia.listenGuide')}</span>
            </button>
          )}
        </div>
      </div>

      {quVoiceMissing && (
        <div className="p-3.5 rounded bg-sky-soft border border-light-outline-variant text-light-on-secondary-container font-body text-body-sm">
          {t('asistente.noQuVoiceWarning')}
        </div>
      )}

      {voiceNotice && (
        <div className="p-3.5 rounded bg-accent-container text-on-accent-container font-body text-body-sm">
          {voiceNotice}
        </div>
      )}

      {/* Tres Etapas: Antes, Durante, Después */}
      <div className={`grid grid-cols-1 ${accessibleMode ? 'gap-6' : 'lg:grid-cols-3 gap-6'} items-stretch`}>
        {/* ANTES */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
          <div className="bg-sky-soft rounded p-4 flex items-center justify-center">
            <svg viewBox="0 0 120 72" className="w-28 h-16" role="img" aria-label={t('guia.beforeTitle')}>
              <rect x="34" y="14" width="52" height="48" rx="10" fill="#006398" />
              <path d="M 46 14 C 46 4, 74 4, 74 14" fill="none" stroke="#00182C" strokeWidth="4" />
              <rect x="44" y="34" width="32" height="18" rx="4" fill="#E7F2FF" />
              <path d="M 60 38 V 48 M 55 43 H 65" stroke="#C2410C" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-label text-label-sm text-light-secondary">1 ·</span>
            <h2 className="font-headline text-title-lg text-light-primary">{t('guia.beforeTitle')}</h2>
          </div>
          {locale === 'qu-chanka' ? (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Utqaylla lluqsinapaq mochilaykita wakichiy: yaku, linterna, botiquín hinaspa radio.</li>
              <li>Chaniyuq documentokunata (DNI, papilkuna) mana yakuyuq iskay bolsapi waqaychay.</li>
              <li>Hatun waqaychasqa allpakunata hinaspa lluqsinapaq ñankunata riqsipay.</li>
              <li>Qatata, canaletakunata hinaspa cunetakunata pichay; ama qopata wischuychu.</li>
              <li>INDECI hinaspa SENAMHI kamachikuq willakuykunallata qaway.</li>
            </ul>
          ) : (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Prepara una mochila de emergencia con agua, linterna, botiquín y radio portátil.</li>
              <li>Protege documentos importantes (DNI, escrituras, carnés) en bolsa impermeable sellada.</li>
              <li>Identifica zonas seguras en altura y rutas de evacuación oficiales.</li>
              <li>Mantén limpios techos, canaletas, cunetas y sumideros sin arrojar basura ni desmonte.</li>
              <li>Consulta solo comunicados oficiales de INDECI y SENAMHI.</li>
            </ul>
          )}
        </article>

        {/* DURANTE */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
          <div className="bg-accent-container rounded p-4 flex items-center justify-center">
            <svg viewBox="0 0 120 72" className="w-28 h-16" role="img" aria-label={t('guia.duringTitle')}>
              <path
                d="M 10 54 Q 30 44 50 54 T 90 54 T 115 54"
                fill="none"
                stroke="#006398"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <polygon points="60,12 86,44 34,44" fill="#C2410C" />
              <path d="M 60 22 V 33" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
              <circle cx="60" cy="39" r="2" fill="#FFFFFF" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-label text-label-sm text-accent">2 ·</span>
            <h2 className="font-headline text-title-lg text-light-primary">{t('guia.duringTitle')}</h2>
          </div>
          {locale === 'qu-chanka' ? (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Utqaylla hatun waqaychasqa sitioman lluqsiy wayqukunamanta karupi.</li>
              <li>Wasiman yaku yaykumuptinqa llave térmicata chaki makiwan uraykachiy.</li>
              <li>Postekunamanta hinaspa wichisqa electricidad cablekunamanta karunchakuy.</li>
              <li>Defensa Civilpa kamachikuyninta kasukuy hinaspa 116 (Bomberos) utaq 115 (INDECI) qayay.</li>
            </ul>
          ) : (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Busca de inmediato una zona segura en altura lejos de quebradas y cauces.</li>
              <li>Baja la llave térmica general de electricidad si el agua ingresa a la vivienda.</li>
              <li>Aléjate de postes, cables caídos y transformadores eléctricos.</li>
              <li>Sigue las indicaciones de Defensa Civil y llama al 116 (Bomberos) o 115 (INDECI).</li>
            </ul>
          )}
        </article>

        {/* DESPUÉS */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
          <div className="bg-success-container rounded p-4 flex items-center justify-center">
            <svg viewBox="0 0 120 72" className="w-28 h-16" role="img" aria-label={t('guia.afterTitle')}>
              <path d="M 28 38 L 60 14 L 92 38 V 60 H 28 Z" fill="#0C2D48" />
              <circle cx="60" cy="40" r="11" fill="#15803D" />
              <path d="M 55 40 L 59 44 L 66 36" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-label text-label-sm text-success">3 ·</span>
            <h2 className="font-headline text-title-lg text-light-primary">{t('guia.afterTitle')}</h2>
          </div>
          {locale === 'qu-chanka' ? (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Ama raqrasqa utaq nuyusqa adobe pirqayuq wasiman yaykuychu.</li>
              <li>Sayasqa qanra yakuta ama tupaychu unquykuna harkakunapaq.</li>
              <li>Defensa Civil allinña niptinraq wasiykiman kutiy.</li>
              <li>Allin sitiopi kaspaykiña kay apppi dañokunata utaq wichqasqa drenajekunata willakuy.</li>
            </ul>
          ) : (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>No ingreses a viviendas o locales con grietas, humedad estructural o daños visibles.</li>
              <li>Evita el contacto con aguas estancadas posiblemente contaminadas.</li>
              <li>Espera autorización oficial de Defensa Civil antes de retornar a zonas evacuadas.</li>
              <li>Registra daños o drenajes obstruidos en la app cuando estés en un lugar seguro.</li>
            </ul>
          )}
        </article>
      </div>

      {/* Qué evitar, Protección de documentos y Zonas seguras */}
      <div className={`grid grid-cols-1 ${accessibleMode ? 'gap-6' : 'lg:grid-cols-3 gap-6'}`}>
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-error">{t('guia.avoidTitle')}</h2>
          {locale === 'qu-chanka' ? (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>AMAPUNI yakuwan huntasqa callekunata nitaq kallpa yakuta chakiwanpas carrowanpas chimpankichu.</li>
              <li>AMA mayu patanman nitaq wayquman sinchi parapi asuykuychu.</li>
              <li>AMA nuyusqa electricidadta tupaychu nitaq peligro sitiopi fotota hurquychu.</li>
              <li>AMA parachkaptin cunetaman qopata wischuychu.</li>
            </ul>
          ) : (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>NO cruces calles inundadas, aniegos profundos ni corrientes de agua a pie ni en vehículo.</li>
              <li>NO te acerques a riberas, quebradas ni bocatomas durante lluvias fuertes.</li>
              <li>NO manipules artefactos eléctricos ni tomes fotografías en zonas con riesgo activo.</li>
              <li>NO arrojes basura o escombros a cunetas mientras llueve.</li>
            </ul>
          )}
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-primary">{t('guia.docsTitle')}</h2>
          {locale === 'qu-chanka' ? (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>DNI, partidas hinaspa salud tarjetakunata mana yakuyuq iskay bolsapi waqaychay.</li>
              <li>Celularnikipipas fotota waqaychay mochilapi apanaykipaq.</li>
              <li>Ayllupa telefononkunata hinaspa 116, 105, 115, 106 yupaykunata papelpi qillqay.</li>
            </ul>
          ) : (
            <ul className={`flex flex-col gap-2 font-body ${proseSize} text-light-on-surface-variant list-disc pl-5`}>
              <li>Guarda DNI, partidas, tarjetas de salud y títulos en bolsas herméticas dobles.</li>
              <li>Conserva copias digitales cifradas o respaldadas en tu teléfono dentro de la mochila.</li>
              <li>Anota en papel plastificado los teléfonos de familiares y emergencias (116, 105, 115, 106).</li>
            </ul>
          )}
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-primary">{t('guia.zonesTitle')}</h2>
          <p className={`font-body ${proseSize} text-light-on-surface-variant`}>
            {locale === 'qu-chanka'
              ? 'Drenajekunamanta hinaspa wayqukunamanta karupi hatun allpakunata maskay, Defensa Civil (Municipalidad de Huamanga) hinaspa CENEPRED SIGRID kamachisqanman hina.'
              : 'Ubica zonas altas alejadas de drenajes y quebradas conforme a los mapas oficiales de Defensa Civil (Municipalidad Provincial de Huamanga) y CENEPRED SIGRID.'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Defensoría del Pueblo (20 ene 2026):{' '}
            {DEFENSORIA_SECTORS.map((s) => formatSectorName(s, locale)).join(', ')}.
          </p>
        </article>
      </div>

      {/* Checklist Interactivo de Mochila de Emergencia */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-title text-title-lg text-light-primary">{t('guia.backpackTitle')}</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">{t('guia.backpackSub')}</p>
          </div>
          <span className="font-mono text-mono-md text-light-secondary tabular-nums">
            {completedCount} / {backpackList.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {backpackList.map((item, idx) => {
            const checked = Boolean(backpackState[idx]);
            return (
              <label
                key={idx}
                className="p-3 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center gap-3 cursor-pointer hover:border-light-secondary transition-colors"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleBackpackItem(idx)}
                  className="rounded border-light-outline text-light-primary focus-visible:ring-2 focus-visible:ring-light-secondary"
                />
                <span className={`font-body ${accessibleMode ? 'text-body-lg' : 'text-body-md'} text-light-on-surface`}>
                  {item}
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </section>
  );
}
