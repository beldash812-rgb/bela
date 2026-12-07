import { useLanguage } from '../../i18n/LanguageContext';
import { formatSectorName } from '../../i18n';
import { TabId } from '../../types';

interface InicioViewProps {
  citizenReportsCount: number;
  onSwitchTab: (tab: TabId) => void;
  onOpenAssistant: () => void;
}

export function InicioView({ citizenReportsCount, onSwitchTab, onOpenAssistant }: InicioViewProps) {
  const { locale, setLocale, setIsLanguageModalOpen, t } = useLanguage();
  const isQu = locale === 'qu-chanka';

  const sectorsSummary = [
    'ENACE',
    'Avenida Javier Pérez de Cuéllar',
    'Wari–Accopampa',
    'Pisco Tambo',
    'Huáscaura',
    'Vía Libertadores',
    'Chaquihuaycco',
    'Isla de Huáscaura',
  ]
    .map((s) => formatSectorName(s, locale))
    .join(', ');

  return (
    <section className="flex flex-col gap-8">
      {/* Hero Situacional */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Quick Language Switch on Home Hero */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-label-md font-label text-light-secondary">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                verified
              </span>
              <span>{t('inicio.kicker')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLocale('es')}
                className={`px-2.5 py-1 rounded text-label-sm font-label border ${
                  locale === 'es'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-primary border-light-outline-variant'
                }`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => setLocale('qu-chanka')}
                className={`px-2.5 py-1 rounded text-label-sm font-label border ${
                  locale === 'qu-chanka'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-primary border-light-outline-variant'
                }`}
              >
                Quechua chanka – Ayacucho
              </button>
              <button
                type="button"
                onClick={() => setIsLanguageModalOpen(true)}
                aria-label={t('language.title')}
                className="p-1 rounded border border-light-outline-variant text-light-secondary hover:bg-sky-soft"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  settings_voice
                </span>
              </button>
            </div>
          </div>

          <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-light-primary text-balance">
            {t('inicio.heroTitle')}
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
            {t('inicio.heroBody')}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSwitchTab('emergencia')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-light-error text-light-on-error font-label text-label-lg hover:opacity-90 transition-colors whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                emergency
              </span>
              <span>{t('inicio.btnEmergency')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('reportar')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-accent text-on-accent font-label text-label-lg hover:bg-light-tertiary transition-colors whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add_a_photo
              </span>
              <span>{t('inicio.btnReport')}</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('offline')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-lg hover:bg-light-secondary-container hover:text-light-on-secondary-container transition-colors whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                cloud_download
              </span>
              <span>{t('inicio.btnOffline')}</span>
            </button>
          </div>
        </div>

        {/* Resumen de situación verificada */}
        <div className="lg:col-span-5 bg-light-surface-container-low border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-lg text-light-primary">{t('inicio.summaryTitle')}</h2>
            <span className="font-mono text-mono-md text-light-secondary whitespace-nowrap">SINPAD 261193</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 bg-light-surface-container-lowest border border-light-outline-variant rounded p-3">
              <span className="font-label text-label-sm text-light-on-surface-variant">{t('inicio.sectorsLabel')}</span>
              <p className="font-headline text-headline-md text-light-primary tabular-nums mt-0.5">8</p>
              <span className="font-body text-body-sm text-light-secondary">{t('inicio.sectorsSub')}</span>
            </div>
            <div className="min-w-0 bg-light-surface-container-lowest border border-light-outline-variant rounded p-3">
              <span className="font-label text-label-sm text-light-on-surface-variant">{t('inicio.indeciLabel')}</span>
              <p className="font-headline text-headline-md text-light-primary tabular-nums mt-0.5">2</p>
              <span className="font-body text-body-sm text-light-secondary">{t('inicio.indeciSub')}</span>
            </div>
            <div className="min-w-0 bg-light-surface-container-lowest border border-light-outline-variant rounded p-3">
              <span className="font-label text-label-sm text-light-on-surface-variant">{t('inicio.citizenLabel')}</span>
              <p className="font-headline text-headline-md text-accent tabular-nums mt-0.5">{citizenReportsCount}</p>
              <span className="font-body text-body-sm text-light-on-surface-variant">{t('inicio.citizenSub')}</span>
            </div>
            <div className="min-w-0 bg-light-surface-container-lowest border border-light-outline-variant rounded p-3">
              <span className="font-label text-label-sm text-light-on-surface-variant">{t('inicio.evalLabel')}</span>
              <p className="font-headline text-headline-md text-light-primary tabular-nums mt-0.5">11 may</p>
              <span className="font-body text-body-sm text-warning">{t('inicio.evalSub')}</span>
            </div>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('inicio.summaryNote')}</p>
        </div>
      </div>

      {/* Últimos Comunicados Oficiales + Vista Rápida de Mapa */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-light-primary">{t('inicio.latestTitle')}</h2>
            <button
              type="button"
              onClick={() => onSwitchTab('oficial')}
              className="font-label text-label-md text-light-secondary hover:underline whitespace-nowrap"
            >
              {t('inicio.seeOfficial')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2.5">
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-lg text-light-primary">
                    {isQu
                      ? 'Wichqasqa drenajekunarayku yaku huntay peligromanta willakuy'
                      : 'Alerta por riesgo de inundaciones por drenajes obstruidos'}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Defensoría del Pueblo · 20 ene 2026 · Huamanga · {t('common.officialData')}
                  </p>
                </div>
              </header>
              <p className="font-body text-body-md text-light-on-surface">
                {isQu ? 'Qillqasqa sectorkuna:' : 'Sectores señalados:'} {sectorsSummary}.
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2.5">
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-lg text-light-primary">
                    {isQu
                      ? 'Reporte Complementario N.° 7042 — Sinchi para (30 mar 2026)'
                      : 'Reporte Complementario N.° 7042 — Lluvias intensas (30 mar 2026)'}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    INDECI · 17 may 2026 · SINPAD 261193 · INDECI / SINPAD
                  </p>
                </div>
              </header>
              <p className="font-body text-body-md text-light-on-surface">
                {isQu
                  ? 'Ayacucho distrito, Huamanga provincia. 11 may 2026 qawaypi (allichachkanraq): 3 dañasqa runakuna, 1 mana tiyanapaq wasi, 10 m llaqta ñan, 1 iglesia wasi, 2 ñawpa patrimonio wasi hinaspa 1 % yaku tubo mana llamkaq.'
                  : 'Distrito de Ayacucho, provincia de Huamanga. Evaluación al 11 de mayo de 2026 (en proceso de actualización): 3 personas damnificadas, 1 vivienda inhabitable, 10 m de vía vecinal afectada, 1 templo religioso inhabitable, 2 locales de patrimonio histórico inhabitables y 1 % de red de agua potable sin servicio.'}
              </p>
            </article>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-2.5">
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-lg text-light-primary">
                    {isQu
                      ? 'Andamarca sectorpi sinchi para hinaspa dañokuna'
                      : 'Lluvias intensas y afectaciones en el sector Andamarca'}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    INDECI · 22 abr 2026 · Distrito de Ayacucho
                  </p>
                </div>
              </header>
              <p className="font-body text-body-md text-light-on-surface">
                {isQu
                  ? 'Ayacucho distritopi Andamarca sectorpi sinchi paramanta kamachikuqpa qillqasqan.'
                  : 'Registro puntual de afectaciones por precipitaciones en el sector Andamarca, distrito de Ayacucho, provincia de Huamanga.'}
              </p>
            </article>
          </div>
        </div>

        {/* Recomendaciones Preventivas y Acceso al Mapa */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-light-primary">{t('inicio.recommendationsTitle')}</h2>
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-light-secondary text-headline-sm shrink-0" aria-hidden="true">
                cleaning_services
              </span>
              <div>
                <h3 className="font-title text-title-md text-light-primary">{t('inicio.rec1Title')}</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">{t('inicio.rec1Body')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-accent text-headline-sm shrink-0" aria-hidden="true">
                backpack
              </span>
              <div>
                <h3 className="font-title text-title-md text-light-primary">{t('inicio.rec2Title')}</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">{t('inicio.rec2Body')}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-light-secondary text-headline-sm shrink-0" aria-hidden="true">
                electric_bolt
              </span>
              <div>
                <h3 className="font-title text-title-md text-light-primary">{t('inicio.rec3Title')}</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">{t('inicio.rec3Body')}</p>
              </div>
            </div>
            <div className="pt-3 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
              <span className="font-body text-body-sm text-light-on-surface-variant">{t('inicio.assistantPrompt')}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchTab('asistente')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    support_agent
                  </span>
                  <span>{t('inicio.assistantFullBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-secondary hover:text-light-on-secondary transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t('inicio.assistantQuickBtn')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Tarjeta puente al Mapa */}
          <div className="bg-light-primary text-light-on-primary rounded-md p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-primary-container">
                {t('inicio.mapBridgeTitle')}
              </span>
              <span className="material-symbols-outlined text-sky-highlight" aria-hidden="true">
                layers
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-primary-container">
              {t('inicio.mapBridgeBody')}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSwitchTab('mapa')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors whitespace-nowrap"
              >
                <span>{t('inicio.openMapBtn')}</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchTab('guia')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap"
              >
                <span>{t('inicio.safetyGuideBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
