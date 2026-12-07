import { useLanguage } from '../../i18n/LanguageContext';
import { OfficialDoc } from '../../types';

interface OficialViewProps {
  officialDocs: OfficialDoc[];
}

export function OficialView({ officialDocs }: OficialViewProps) {
  const { t } = useLanguage();

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-headline-lg text-light-primary">{t('oficial.title')}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{t('oficial.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {officialDocs.map((doc) => (
          <article
            key={doc.id}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-light-secondary">{doc.institution}</span>
                <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">{doc.date}</span>
              </div>
              <h2 className="font-title text-title-lg text-light-primary">{doc.title}</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">{doc.description}</p>
            </div>
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="self-start inline-flex items-center gap-1.5 font-label text-label-md text-light-secondary hover:underline"
            >
              <span>{t('oficial.consultLink')}</span>
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                open_in_new
              </span>
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
