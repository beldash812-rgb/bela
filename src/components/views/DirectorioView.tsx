import { useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { HelpContact } from '../../types';

interface DirectorioViewProps {
  contacts: HelpContact[];
}

export function DirectorioView({ contacts }: DirectorioViewProps) {
  const { locale, t } = useLanguage();
  const [smsStatus, setSmsStatus] = useState<string | null>(null);

  const handlePrepareSMS = (phone: string, institution: string) => {
    const body = encodeURIComponent(
      `EMERGENCIA HUAMANGA PREVIENE (${institution}): Solicito orientación/apoyo ante lluvias o inundación.`
    );
    window.location.href = `sms:${phone}?body=${body}`;
    setSmsStatus(
      locale === 'qu-chanka'
        ? `${institution} (${phone})paq SMS wakichisqa. Celular señalwan apachiyta chiqapchay.`
        : `Mensaje preparado para ${institution} (${phone}). Confirma el envío en tu aplicación de mensajería; requiere cobertura celular.`
    );
  };

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-headline-lg text-light-primary">{t('directorio.title')}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{t('directorio.subtitle')}</p>
      </div>

      {smsStatus && (
        <div
          role="status"
          className="p-3.5 rounded bg-light-secondary-container text-light-on-secondary-container font-body text-body-sm"
        >
          {smsStatus}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {contacts.map((contact) => (
          <article
            key={contact.id}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-title text-title-lg text-light-primary">{contact.institution}</h2>
                <span className="font-mono text-headline-sm text-accent tabular-nums shrink-0">{contact.phone}</span>
              </div>
              <p className="font-body text-body-md text-light-on-surface">{contact.role}</p>
              <div className="font-body text-body-sm text-light-on-surface-variant flex flex-col gap-0.5 pt-1">
                <span>
                  {t('directorio.schedule')}: {contact.schedule}
                </span>
                <span>
                  {t('directorio.source')}: {contact.source}
                </span>
                <span className="font-mono tabular-nums">
                  {t('directorio.lastVerified')}: {contact.lastVerified}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-light-outline-variant">
              <a
                href={`tel:${contact.phone}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  call
                </span>
                <span>
                  {t('directorio.callBtn')} ({contact.phone})
                </span>
              </a>
              <button
                type="button"
                onClick={() => handlePrepareSMS(contact.phone, contact.institution)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  sms
                </span>
                <span>{t('directorio.smsBtn')}</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
