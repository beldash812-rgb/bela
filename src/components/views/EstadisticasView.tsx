import { useMemo, useState } from 'react';
import {
  DEFENSORIA_SECTORS,
  getIncidentLabel,
  INDECI_DAMAGE_ROWS,
  MONTHLY_TIMELINE,
} from '../../data/initialData';
import { formatSectorName } from '../../i18n';
import { useLanguage } from '../../i18n/LanguageContext';
import { CitizenReport } from '../../types';

interface EstadisticasViewProps {
  citizenReports: CitizenReport[];
}

export function EstadisticasView({ citizenReports }: EstadisticasViewProps) {
  const { locale, t } = useLanguage();
  const [yearFilter, setYearFilter] = useState<string>('2026');
  const [monthFilter, setMonthFilter] = useState<string>('todos');
  const [sectorFilter, setSectorFilter] = useState<string>('todos');
  const [typeFilter, setTypeFilter] = useState<string>('todos');
  const [sourceFilter, setSourceFilter] = useState<'todas' | 'oficial' | 'ciudadano'>('todas');

  const filteredCitizen = useMemo(() => {
    return citizenReports.filter((r) => {
      const dateStr = r.datetime || '';
      if (yearFilter !== 'todos' && !dateStr.startsWith(yearFilter)) return false;
      if (monthFilter !== 'todos' && dateStr.slice(5, 7) !== monthFilter) return false;
      if (sectorFilter !== 'todos' && !r.zone.toLowerCase().includes(sectorFilter.toLowerCase())) return false;
      if (typeFilter !== 'todos' && r.type !== typeFilter) return false;
      return true;
    });
  }, [citizenReports, yearFilter, monthFilter, sectorFilter, typeFilter]);

  const showOfficial = sourceFilter === 'todas' || sourceFilter === 'oficial';
  const showCitizen = sourceFilter === 'todas' || sourceFilter === 'ciudadano';

  const officialCount = useMemo(() => {
    if (!showOfficial) return 0;
    if (yearFilter !== '2026' && yearFilter !== 'todos') return 0;
    if (typeFilter !== 'todos' && typeFilter !== 'lluvia') return 0;
    if (monthFilter === '03' || monthFilter === '04') return 1;
    if (monthFilter !== 'todos') return 0;
    return 2;
  }, [showOfficial, yearFilter, typeFilter, monthFilter]);

  const verifiedCount = filteredCitizen.filter(
    (r) => r.status === 'Verificado' || r.status === 'Atendido'
  ).length;
  const pendingCount = filteredCitizen.filter(
    (r) => r.status === 'Pendiente' || r.status === 'En revisión'
  ).length;

  const topSectors = useMemo(() => {
    if (!showCitizen || filteredCitizen.length === 0) return [];
    const counts = new Map<string, number>();
    filteredCitizen.forEach((r) => {
      const key = r.zone.trim() || t('common.notAvailable');
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [filteredCitizen, showCitizen, t]);

  const monthlyChartRows = useMemo(() => {
    return MONTHLY_TIMELINE.filter((m) => monthFilter === 'todos' || m.monthKey.endsWith(monthFilter)).map((m) => {
      const citizenForMonth = showCitizen
        ? filteredCitizen.filter((r) => (r.datetime || '').startsWith(m.monthKey)).length
        : 0;
      const officialForMonth = showOfficial && yearFilter === '2026' ? m.officialCount : 0;
      return {
        ...m,
        officialForMonth,
        citizenForMonth,
        total: officialForMonth + citizenForMonth,
      };
    });
  }, [filteredCitizen, monthFilter, showCitizen, showOfficial, yearFilter]);

  const maxMonthly = Math.max(1, ...monthlyChartRows.map((m) => m.total));

  const handleDownloadCSV = () => {
    const rows = [
      ['Fuente', 'ID/Codigo', 'Tipo', 'Sector/Ambito', 'Fecha', 'Estado', 'Idioma', 'Descripcion'],
      [
        'Oficial INDECI',
        'SINPAD-261193',
        'Lluvias intensas',
        'Distrito de Ayacucho',
        '2026-03-30',
        'Evaluacion al 11 may 2026',
        'es',
        '3 damnificados / 1 vivienda inhabitable / 10 m via vecinal / 1 templo / 2 locales patrimonio / 1% agua potable',
      ],
      [
        'Oficial INDECI',
        'EVENTO-ANDAMARCA',
        'Lluvias intensas',
        'Sector Andamarca Ayacucho',
        '2026-04-22',
        'Documentado',
        'es',
        'Afectaciones por precipitaciones en sector Andamarca',
      ],
    ];
    filteredCitizen.forEach((r) => {
      rows.push([
        'Ciudadano',
        r.id,
        getIncidentLabel(r.type, locale),
        r.zone.replace(/,/g, ' '),
        r.datetime,
        r.status,
        r.reportLanguage || 'es',
        r.desc.replace(/,/g, ' '),
      ]);
    });
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `huamanga-previene-estadisticas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPDF = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('HUAMANGA PREVIENE — Informe Estadístico', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleString()} · Provincia de Huamanga, Ayacucho`, 14, 25);

    doc.setFontSize(12);
    doc.text('1. Indicadores Oficiales (Fuente: INDECI / SINPAD 261193)', 14, 36);
    doc.setFontSize(10);
    doc.text(`Emergencias oficiales filtradas: ${officialCount}`, 14, 43);
    doc.text('Personas damnificadas: 3 · Viviendas inhabitables: 1 (Evaluación al 11 may 2026)', 14, 49);

    let y = 58;
    INDECI_DAMAGE_ROWS.forEach((row) => {
      doc.text(`- ${locale === 'qu-chanka' ? row.conceptQu : row.concept}: ${row.amount}`, 16, y);
      y += 6;
    });

    y += 6;
    doc.setFontSize(12);
    doc.text('2. Registros Ciudadanos Locales (No equivalen a cifras oficiales)', 14, y);
    y += 7;
    doc.setFontSize(10);
    doc.text(
      `Total filtrados: ${showCitizen ? filteredCitizen.length : 0} · Verificados/Atendidos: ${
        showCitizen ? verifiedCount : 0
      } · Pendientes: ${showCitizen ? pendingCount : 0}`,
      14,
      y
    );
    y += 8;

    if (showCitizen && filteredCitizen.length > 0) {
      filteredCitizen.slice(0, 15).forEach((r) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        doc.text(
          `${r.id} | ${getIncidentLabel(r.type, locale)} | ${r.zone.slice(0, 35)} | ${r.status}`,
          14,
          y
        );
        y += 6;
      });
    } else {
      doc.text(t('common.notAvailable'), 14, y);
    }

    doc.save(`huamanga-previene-informe-${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-primary">{t('estadisticas.title')}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{t('estadisticas.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              table_view
            </span>
            <span>{t('estadisticas.exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              picture_as_pdf
            </span>
            <span>{t('estadisticas.exportPdf')}</span>
          </button>
        </div>
      </div>

      {/* Filtros interactivos */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-primary">{t('estadisticas.year')}</span>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-body text-body-sm"
          >
            <option value="2026">2026</option>
            <option value="todos">{t('estadisticas.allYears')}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-primary">{t('estadisticas.month')}</span>
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-body text-body-sm"
          >
            <option value="todos">{t('estadisticas.allMonths')}</option>
            <option value="01">{locale === 'qu-chanka' ? 'Enero (01)' : 'Enero'}</option>
            <option value="02">{locale === 'qu-chanka' ? 'Febrero (02)' : 'Febrero'}</option>
            <option value="03">{locale === 'qu-chanka' ? 'Marzo (03)' : 'Marzo'}</option>
            <option value="04">{locale === 'qu-chanka' ? 'Abril (04)' : 'Abril'}</option>
            <option value="05">{locale === 'qu-chanka' ? 'Mayo (05)' : 'Mayo'}</option>
            <option value="12">{locale === 'qu-chanka' ? 'Diciembre (12)' : 'Diciembre'}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-primary">{t('estadisticas.sector')}</span>
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-body text-body-sm"
          >
            <option value="todos">{t('estadisticas.allSectors')}</option>
            {DEFENSORIA_SECTORS.map((s) => (
              <option key={s} value={s}>
                {formatSectorName(s, locale)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-primary">{t('estadisticas.incidentType')}</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-body text-body-sm"
          >
            <option value="todos">{t('estadisticas.all')}</option>
            <option value="aniego">{getIncidentLabel('aniego', locale)}</option>
            <option value="drenaje">{getIncidentLabel('drenaje', locale)}</option>
            <option value="desborde">{getIncidentLabel('desborde', locale)}</option>
            <option value="lluvia">{getIncidentLabel('lluvia', locale)}</option>
            <option value="lodo">{getIncidentLabel('lodo', locale)}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-primary">{t('estadisticas.source')}</span>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'todas' | 'oficial' | 'ciudadano')}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-2 font-body text-body-sm"
          >
            <option value="todas">{t('estadisticas.sourceAll')}</option>
            <option value="oficial">{t('estadisticas.sourceOfficial')}</option>
            <option value="ciudadano">{t('estadisticas.sourceCitizen')}</option>
          </select>
        </label>
      </div>

      {/* KPIs principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-label-sm font-label">
            <span className="text-light-secondary">{t('common.officialData')}</span>
            <span className="font-mono text-light-secondary">INDECI</span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-light-primary tabular-nums">{officialCount}</p>
            <h2 className="font-title text-title-md text-light-primary">{t('estadisticas.kpiOfficial')}</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            INDECI (30 mar · 22 abr 2026) · 17 may 2026
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-label-sm font-label">
            <span className="text-accent">{t('common.citizenRecord')}</span>
            <span className="font-mono text-accent">IndexedDB / API</span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-accent tabular-nums">
              {showCitizen ? filteredCitizen.length : t('common.notAvailable')}
            </p>
            <h2 className="font-title text-title-md text-light-primary">{t('estadisticas.kpiCitizen')}</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {t('reportStatus.Verificado')}: {showCitizen ? verifiedCount : 0} · {t('reportStatus.Pendiente')}:{' '}
            {showCitizen ? pendingCount : 0}
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-label-sm font-label">
            <span className="text-light-secondary">{t('common.officialData')}</span>
            <span className="font-mono text-light-secondary">SINPAD 261193</span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-light-primary tabular-nums">
              {showOfficial ? '3 / 1' : t('common.notAvailable')}
            </p>
            <h2 className="font-title text-title-md text-light-primary">{t('estadisticas.kpiAffected')}</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            INDECI (11 may 2026) · 30 mar 2026
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2 text-label-sm font-label">
            <span className="text-light-secondary">{t('common.officialData')}</span>
            <span className="font-mono text-light-secondary">INDECI</span>
          </div>
          <div>
            <p className="font-headline text-headline-md text-light-primary tabular-nums">
              {showOfficial ? '10 m · 3 locales' : t('common.notAvailable')}
            </p>
            <h2 className="font-title text-title-md text-light-primary">{t('estadisticas.kpiInfra')}</h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            1 templo · 2 patrimonio · 1% agua (INDECI 11 may 2026)
          </p>
        </article>
      </div>

      {/* Gráficos y Tabla */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-primary">{t('estadisticas.monthlyTitle')}</h2>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {t('estadisticas.noExtrapolation')}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {monthlyChartRows.map((m) => (
              <div key={m.monthKey} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-mono text-light-primary tabular-nums">
                    {locale === 'qu-chanka' ? m.monthQu : m.month}
                  </span>
                  <span className="font-mono text-light-on-surface-variant tabular-nums">
                    {m.total === 0
                      ? '0'
                      : `${m.officialForMonth} (${t('common.officialData')}) · ${m.citizenForMonth} (${t('common.citizenRecord')})`}
                  </span>
                </div>
                <div className="w-full h-5 rounded bg-light-surface-container-low overflow-hidden flex">
                  {m.officialForMonth > 0 && (
                    <div
                      className="bg-light-secondary h-full"
                      style={{ width: `${(m.officialForMonth / maxMonthly) * 100}%` }}
                      title={`${m.officialForMonth}`}
                    />
                  )}
                  {m.citizenForMonth > 0 && (
                    <div
                      className="bg-accent h-full"
                      style={{ width: `${(m.citizenForMonth / maxMonthly) * 100}%` }}
                      title={`${m.citizenForMonth}`}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Sectores con mayor número de reportes */}
          <div className="pt-4 border-t border-light-outline-variant">
            <h3 className="font-title text-title-md text-light-primary mb-2">
              {t('estadisticas.topSectorsTitle')}
            </h3>
            {topSectors.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant">{t('common.notAvailable')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {topSectors.map(([sector, count]) => (
                  <li key={sector} className="flex items-center justify-between text-body-sm">
                    <span className="text-light-on-surface">{formatSectorName(sector, locale)}</span>
                    <span className="font-mono text-accent tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-primary">{t('estadisticas.indeciTableTitle')}</h2>
            <span className="font-label text-label-sm text-warning whitespace-nowrap">
              {t('estadisticas.updating')}
            </span>
          </div>
          {!showOfficial ? (
            <p className="font-body text-body-md text-light-on-surface-variant">{t('common.notAvailable')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
                    <th className="py-2 pr-4">{t('estadisticas.conceptCol')}</th>
                    <th className="py-2 text-right">{t('estadisticas.amountCol')}</th>
                  </tr>
                </thead>
                <tbody className="font-body text-body-md divide-y divide-light-outline-variant tabular-nums">
                  {INDECI_DAMAGE_ROWS.map((row) => (
                    <tr key={row.concept}>
                      <td className="py-2.5 pr-4">{locale === 'qu-chanka' ? row.conceptQu : row.concept}</td>
                      <td className="py-2.5 text-right font-mono">{row.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="font-body text-body-sm text-light-on-surface-variant">
            INDECI Reporte Complementario N.° 7042 (17 may 2026) · SINPAD 261193.
          </p>
        </div>
      </div>
    </section>
  );
}
