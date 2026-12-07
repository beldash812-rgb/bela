import L from 'leaflet';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFENSORIA_SECTORS,
  getIncidentLabel,
  HUAMANGA_CENTER,
  OFFICIAL_MAP_POINTS,
} from '../../data/initialData';
import { formatSectorName } from '../../i18n';
import { useLanguage } from '../../i18n/LanguageContext';
import { CitizenReport, TabId } from '../../types';
import { getCachedMapTilesCount } from '../../utils/storage';

interface MapaViewProps {
  citizenReports: CitizenReport[];
  isOnline: boolean;
  onSwitchTab: (tab: TabId) => void;
}

type SelectedDetail =
  | {
      kind: 'oficial';
      title: string;
      zone: string;
      date: string;
      desc: string;
      coords: string;
    }
  | {
      kind: 'ciudadano';
      id: string;
      title: string;
      zone: string;
      date: string;
      desc: string;
      reviewerTranslation?: string;
      status: string;
      syncState: string;
      coords: string | null;
      photoData: string | null;
    }
  | {
      kind: 'sector';
      name: string;
    };

function makePinIcon(color: string, label: string) {
  return L.divIcon({
    className: 'hp-map-pin',
    html: `<div style="display:flex;align-items:center;gap:4px;">
      <span style="width:16px;height:16px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);display:inline-block;flex-shrink:0;"></span>
      <span style="background:#ffffff;color:#00182C;padding:1px 6px;border-radius:4px;border:1px solid #C3C7CE;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,0.12);">${label}</span>
    </div>`,
    iconSize: [140, 24],
    iconAnchor: [8, 12],
  });
}

export function MapaView({ citizenReports, isOnline, onSwitchTab }: MapaViewProps) {
  const { locale, t } = useLanguage();
  const [typeFilter, setTypeFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail | null>(null);
  const [cachedTilesCount, setCachedTilesCount] = useState<number>(0);
  const [userGpsMsg, setUserGpsMsg] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    void getCachedMapTilesCount().then(setCachedTilesCount);
  }, [isOnline]);

  const filteredCitizenWithCoords = useMemo(() => {
    return citizenReports.filter((r) => {
      if (!r.coords) return false;
      const lat = Number(r.coords.lat);
      const lng = Number(r.coords.lng);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return false;
      if (typeFilter !== 'todos' && r.type !== typeFilter) return false;
      if (statusFilter === 'verificado' && r.status !== 'Verificado' && r.status !== 'Atendido') return false;
      if (statusFilter === 'reportado' && (r.status === 'Verificado' || r.status === 'Atendido')) return false;
      if (dateFilter && r.datetime.slice(0, 10) < dateFilter) return false;
      return true;
    });
  }, [citizenReports, typeFilter, statusFilter, dateFilter]);

  const citizenWithoutCoords = useMemo(() => {
    return citizenReports.filter((r) => {
      if (r.coords) return false;
      if (typeFilter !== 'todos' && typeFilter !== 'oficial' && r.type !== typeFilter) return false;
      if (statusFilter === 'verificado' && r.status !== 'Verificado' && r.status !== 'Atendido') return false;
      if (statusFilter === 'reportado' && (r.status === 'Verificado' || r.status === 'Atendido')) return false;
      if (dateFilter && r.datetime.slice(0, 10) < dateFilter) return false;
      return true;
    });
  }, [citizenReports, typeFilter, statusFilter, dateFilter]);

  const filteredOfficialPoints = useMemo(() => {
    if (statusFilter === 'reportado') return [];
    return OFFICIAL_MAP_POINTS.filter((p) => {
      if (typeFilter !== 'todos' && typeFilter !== 'oficial') return false;
      if (dateFilter && p.date < dateFilter) return false;
      return true;
    });
  }, [typeFilter, statusFilter, dateFilter]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [HUAMANGA_CENTER.lat, HUAMANGA_CENTER.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    userLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    filteredOfficialPoints.forEach((p) => {
      const marker = L.marker([p.lat, p.lng], {
        icon: makePinIcon('#006398', p.title),
      });
      marker.on('click', () => {
        setSelectedDetail({
          kind: 'oficial',
          title: p.title,
          zone: p.zone,
          date: p.date,
          desc: p.desc,
          coords: `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`,
        });
      });
      marker.addTo(layer);
    });

    filteredCitizenWithCoords.forEach((r) => {
      if (!r.coords) return;
      const lat = Number(r.coords.lat);
      const lng = Number(r.coords.lng);
      const isVerified = r.status === 'Verificado' || r.status === 'Atendido';
      const color = isVerified ? '#15803D' : '#C2410C';
      const label = getIncidentLabel(r.type, locale);
      const marker = L.marker([lat, lng], {
        icon: makePinIcon(color, label),
      });
      marker.on('click', () => {
        setSelectedDetail({
          kind: 'ciudadano',
          id: r.id,
          title: label,
          zone: r.zone,
          date: r.datetime,
          desc: r.desc,
          reviewerTranslation: r.reviewerTranslation,
          status: t(`reportStatus.${r.status}`, r.status),
          syncState: t(`syncState.${r.syncState}`, r.syncState),
          coords: `${r.coords!.lat}, ${r.coords!.lng}`,
          photoData: r.photoData,
        });
      });
      marker.addTo(layer);
    });
  }, [filteredOfficialPoints, filteredCitizenWithCoords, locale, t]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setUserGpsMsg(t('mapa.gpsUnavailable'));
      return;
    }
    setUserGpsMsg(t('mapa.gpsGetting'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserGpsMsg(`${t('mapa.gpsCurrent')}: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        if (mapInstanceRef.current && userLayerRef.current) {
          userLayerRef.current.clearLayers();
          L.circleMarker([lat, lng], {
            radius: 9,
            color: '#FFFFFF',
            weight: 3,
            fillColor: '#0284C7',
            fillOpacity: 1,
          })
            .bindPopup(t('mapa.legendUser'))
            .addTo(userLayerRef.current);
          mapInstanceRef.current.setView([lat, lng], 15);
        }
      },
      () => {
        setUserGpsMsg(t('mapa.gpsDenied'));
      },
      { timeout: 6000 }
    );
  };

  const handleCenterHuamanga = () => {
    mapInstanceRef.current?.setView([HUAMANGA_CENTER.lat, HUAMANGA_CENTER.lng], 14);
  };

  const handleResetFilters = () => {
    setTypeFilter('todos');
    setStatusFilter('todos');
    setDateFilter('');
  };

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-primary">{t('mapa.title')}</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{t('mapa.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              my_location
            </span>
            <span>{t('mapa.myLocation')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('reportar')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-accent text-on-accent font-label text-label-md hover:bg-light-tertiary transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add_location_alt
            </span>
            <span>{t('mapa.registerIncident')}</span>
          </button>
        </div>
      </div>

      {!isOnline && cachedTilesCount === 0 && (
        <div
          role="status"
          className="p-4 rounded-md bg-warning-container text-on-warning-container border border-warning flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-headline-sm shrink-0" aria-hidden="true">
              map
            </span>
            <p className="font-body text-body-md">
              <strong>{t('mapa.noTilesTitle')}</strong> {t('mapa.noTilesBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSwitchTab('offline')}
            className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap"
          >
            {t('mapa.goOfflineBtn')}
          </button>
        </div>
      )}

      {userGpsMsg && <p className="font-mono text-mono-md text-light-secondary tabular-nums">{userGpsMsg}</p>}

      {/* Filtros */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-primary">{t('mapa.filterType')}</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="todos">{t('mapa.allTypes')}</option>
            <option value="aniego">{t('incidents.aniego')}</option>
            <option value="drenaje">{t('incidents.drenaje')}</option>
            <option value="desborde">{t('incidents.desborde')}</option>
            <option value="lluvia">{t('incidents.lluvia')}</option>
            <option value="lodo">{t('incidents.lodo')}</option>
            <option value="oficial">{t('mapa.officialEventType')}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-primary">{t('mapa.filterStatus')}</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="todos">{t('mapa.allStatuses')}</option>
            <option value="reportado">{t('mapa.onlyReported')}</option>
            <option value="verificado">{t('mapa.onlyVerified')}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-primary">{t('mapa.dateFrom')}</span>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          />
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-low font-label text-label-md text-light-primary hover:bg-light-surface-container transition-colors whitespace-nowrap"
          >
            {t('mapa.clearFilters')}
          </button>
        </div>
      </div>

      {/* Mapa + Ficha */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden flex flex-col">
          <div className="px-4 py-3 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="font-label text-label-md text-light-primary">{t('mapa.viewerTitle')}</span>
              <button
                type="button"
                onClick={handleCenterHuamanga}
                className="font-label text-label-sm text-light-secondary hover:underline"
              >
                {t('mapa.centerMap')}
              </button>
            </div>
            <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
              {cachedTilesCount > 0
                ? `${cachedTilesCount} ${t('mapa.tilesCached')}`
                : isOnline
                ? t('mapa.onlineMap')
                : t('mapa.noMapCache')}
            </span>
          </div>

          <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[430px] bg-sky-soft z-10" />

          {/* Leyenda estricta */}
          <div className="p-4 border-t border-light-outline-variant bg-light-surface-container-low flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-4 text-body-sm">
              <span className="inline-flex items-center gap-1.5 font-body text-light-secondary">
                <span className="w-3 h-3 rounded-full bg-light-secondary inline-block" /> {t('mapa.legendOfficial')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-accent">
                <span className="w-3 h-3 rounded-full bg-accent inline-block" /> {t('mapa.legendReported')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-success">
                <span className="w-3 h-3 rounded-full bg-success inline-block" /> {t('mapa.legendVerified')}
              </span>
              <span className="inline-flex items-center gap-1.5 font-body text-sky-highlight">
                <span className="w-3 h-3 rounded-full bg-sky-highlight inline-block" /> {t('mapa.legendUser')}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">{t('mapa.navHint')}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">{t('mapa.legendZoneNote')}</p>
          </div>
        </div>

        {/* Ficha + Sectores + Reportes sin GPS */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
            {!selectedDetail && (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-secondary">{t('mapa.detailTitle')}</span>
                  <span className="material-symbols-outlined text-light-on-surface-variant" aria-hidden="true">
                    pin_drop
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant">{t('mapa.detailEmpty')}</p>
              </>
            )}

            {selectedDetail?.kind === 'sector' && (
              <>
                <div className="flex items-center justify-between gap-2 text-label-sm font-label">
                  <span className="text-light-secondary">{t('mapa.sectorTag')}</span>
                  <span className="font-mono text-warning">{t('mapa.noGpsPolygon')}</span>
                </div>
                <h3 className="font-title text-title-lg text-light-primary">
                  {formatSectorName(selectedDetail.name, locale)}
                </h3>
                <p className="font-body text-body-md text-light-on-surface">{t('mapa.sectorOfficialNote')}</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">{t('mapa.sectorTextOnly')}</p>
              </>
            )}

            {selectedDetail?.kind === 'oficial' && (
              <>
                <div className="flex items-center justify-between gap-2 text-label-sm font-label">
                  <span className="text-light-secondary">{t('mapa.officialTag')}</span>
                  <span className="font-mono text-light-on-surface-variant tabular-nums">{selectedDetail.date}</span>
                </div>
                <h3 className="font-title text-title-lg text-light-primary">{selectedDetail.title}</h3>
                <p className="font-body text-body-sm text-light-secondary">{selectedDetail.zone}</p>
                <p className="font-body text-body-md text-light-on-surface">{selectedDetail.desc}</p>
                <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                  Ref: {selectedDetail.coords}
                </p>
              </>
            )}

            {selectedDetail?.kind === 'ciudadano' && (
              <>
                <div className="flex items-center justify-between gap-2 text-label-sm font-label">
                  <span className="text-accent">
                    {selectedDetail.status} · {selectedDetail.syncState}
                  </span>
                  <span className="font-mono text-light-on-surface-variant tabular-nums">{selectedDetail.date}</span>
                </div>
                <h3 className="font-title text-title-lg text-light-primary">{selectedDetail.title}</h3>
                <p className="font-body text-body-sm text-light-secondary">{selectedDetail.zone}</p>
                <p className="font-body text-body-md text-light-on-surface">{selectedDetail.desc}</p>
                {selectedDetail.reviewerTranslation && (
                  <p className="font-body text-body-sm text-light-secondary p-2 rounded bg-sky-soft">
                    <strong>{t('reportar.reviewerTransLabel')}:</strong> {selectedDetail.reviewerTranslation}
                  </p>
                )}
                {selectedDetail.coords && (
                  <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    GPS: {selectedDetail.coords}
                  </p>
                )}
                {selectedDetail.photoData && (
                  <img
                    src={selectedDetail.photoData}
                    alt={selectedDetail.zone}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded border border-light-outline-variant"
                  />
                )}
              </>
            )}
          </div>

          {/* 8 Sectores Documentados */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
            <div>
              <h2 className="font-title text-title-md text-light-primary">{t('mapa.sectorsListTitle')}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">{t('mapa.sectorsListSub')}</p>
            </div>
            <ul className="flex flex-col gap-1.5">
              {DEFENSORIA_SECTORS.map((sector) => (
                <li key={sector}>
                  <button
                    type="button"
                    onClick={() => setSelectedDetail({ kind: 'sector', name: sector })}
                    className="w-full text-left px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low hover:border-light-secondary flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="font-body text-body-md text-light-primary">
                      {formatSectorName(sector, locale)}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap">
                      {t('mapa.viewDetail')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Reportes sin coordenadas GPS */}
          {citizenWithoutCoords.length > 0 && (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
              <div>
                <h2 className="font-title text-title-md text-light-primary">
                  {t('mapa.textReportsTitle')} ({citizenWithoutCoords.length})
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">{t('mapa.textReportsSub')}</p>
              </div>
              <ul className="flex flex-col gap-2">
                {citizenWithoutCoords.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDetail({
                          kind: 'ciudadano',
                          id: r.id,
                          title: getIncidentLabel(r.type, locale),
                          zone: r.zone,
                          date: r.datetime,
                          desc: r.desc,
                          reviewerTranslation: r.reviewerTranslation,
                          status: t(`reportStatus.${r.status}`, r.status),
                          syncState: t(`syncState.${r.syncState}`, r.syncState),
                          coords: null,
                          photoData: r.photoData,
                        })
                      }
                      className="w-full text-left p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low hover:border-light-secondary"
                    >
                      <p className="font-label text-label-md text-light-primary">
                        {getIncidentLabel(r.type, locale)} — {r.zone}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {t(`reportStatus.${r.status}`, r.status)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
