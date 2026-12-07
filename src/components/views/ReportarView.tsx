import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { getIncidentLabel } from '../../data/initialData';
import { useLanguage } from '../../i18n/LanguageContext';
import { CitizenReport, GpsCoords, IncidentType, LocaleCode } from '../../types';

interface ReportarViewProps {
  citizenReports: CitizenReport[];
  isOnline: boolean;
  onAddReport: (report: CitizenReport) => Promise<void>;
  onUpdateLocalReport: (report: CitizenReport) => Promise<void>;
  onDeleteLocalReport: (id: string) => Promise<void>;
  onSyncNow: () => Promise<void>;
}

function getDefaultLocalDatetime() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(
    now.getMinutes()
  )}`;
}

export function ReportarView({
  citizenReports,
  isOnline,
  onAddReport,
  onUpdateLocalReport,
  onDeleteLocalReport,
  onSyncNow,
}: ReportarViewProps) {
  const { locale, t } = useLanguage();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reportLanguage, setReportLanguage] = useState<LocaleCode>(locale);
  const [type, setType] = useState<string>('');
  const [datetime, setDatetime] = useState<string>(getDefaultLocalDatetime());
  const [zone, setZone] = useState<string>('');
  const [desc, setDesc] = useState<string>('');
  const [manualLat, setManualLat] = useState<string>('');
  const [manualLng, setManualLng] = useState<string>('');
  const [gpsStatus, setGpsStatus] = useState<string>('');
  const [coords, setCoords] = useState<GpsCoords | null>(null);
  const [locationSource, setLocationSource] = useState<'gps' | 'manual'>('manual');
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Camera modal state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        locale === 'qu-chanka'
          ? 'Web cámara manam kanchu; fotota akllayta ñitiy.'
          : 'Cámara directa no soportada; usa el botón de seleccionar/tomar imagen.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError(
        locale === 'qu-chanka'
          ? 'Manam cámara kichayta atinchu.'
          : 'No se concedió permiso de cámara o no hay cámara disponible.'
      );
    }
  };

  const captureFromCamera = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      setPhotoData(dataUrl);
    }
    stopCamera();
  };

  const handleCaptureGPS = () => {
    if (!navigator.geolocation) {
      setGpsStatus(t('mapa.gpsUnavailable'));
      return;
    }
    setGpsStatus(t('mapa.gpsGetting'));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        };
        setCoords(nextCoords);
        setLocationSource('gps');
        setManualLat(nextCoords.lat);
        setManualLng(nextCoords.lng);
        setGpsStatus(`GPS: ${nextCoords.lat}, ${nextCoords.lng}`);
      },
      () => {
        setGpsStatus(t('mapa.gpsDenied'));
      },
      { timeout: 6000 }
    );
  };

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({
        kind: 'error',
        message:
          locale === 'qu-chanka'
            ? 'Fotoqa 5 MBmanta aswan hatunmi.'
            : 'La fotografía supera el límite máximo de 5 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setPhotoData(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setEditingId(null);
    setReportLanguage(locale);
    setType('');
    setDatetime(getDefaultLocalDatetime());
    setZone('');
    setDesc('');
    setManualLat('');
    setManualLng('');
    setCoords(null);
    setLocationSource('manual');
    setPhotoData(null);
    setGpsStatus('');
  };

  const handleEdit = (report: CitizenReport) => {
    if (report.syncState === 'Recibido por servidor') return;
    setEditingId(report.id);
    setReportLanguage(report.reportLanguage || 'es');
    setType(report.type);
    setDatetime(report.datetime);
    setZone(report.zone);
    setDesc(report.desc);
    setCoords(report.coords);
    setLocationSource(report.locationSource || (report.coords ? 'gps' : 'manual'));
    setManualLat(report.coords?.lat || '');
    setManualLng(report.coords?.lng || '');
    setPhotoData(report.photoData);
    setGpsStatus(report.coords ? `GPS: ${report.coords.lat}, ${report.coords.lng}` : t('reportar.noGpsText'));
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!type || !datetime || !zone.trim() || !desc.trim()) {
      setFeedback({
        kind: 'error',
        message:
          locale === 'qu-chanka'
            ? 'Llapa * nisqawan churasqa qillqakunata huntachiy.'
            : 'Completa todos los campos obligatorios marcados con *.',
      });
      return;
    }

    let finalCoords: GpsCoords | null = coords;
    let finalSource: 'gps' | 'manual' = locationSource;
    if (!finalCoords && manualLat.trim() && manualLng.trim()) {
      const latNum = Number(manualLat);
      const lngNum = Number(manualLng);
      if (!Number.isNaN(latNum) && !Number.isNaN(lngNum) && Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180) {
        finalCoords = { lat: latNum.toFixed(5), lng: lngNum.toFixed(5) };
        finalSource = 'manual';
      }
    }

    if (editingId) {
      const existing = citizenReports.find((r) => r.id === editingId);
      if (existing) {
        await onUpdateLocalReport({
          ...existing,
          type: type as IncidentType,
          datetime,
          zone: zone.trim(),
          desc: desc.trim(),
          reportLanguage,
          coords: finalCoords,
          locationSource: finalSource,
          hasPhoto: Boolean(photoData),
          photoData,
          photoStatus: photoData ? 'Pendiente' : 'Sin foto',
          syncState: isOnline ? 'Pendiente de envío' : 'Guardado localmente',
        });
        setFeedback({
          kind: 'success',
          message:
            locale === 'qu-chanka'
              ? `${editingId} willakuyqa kay dispositivopi allichasqañam.`
              : `Reporte local ${editingId} actualizado en IndexedDB.`,
        });
      }
      resetForm();
      return;
    }

    const uniqueId = `HP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;

    const newReport: CitizenReport = {
      id: uniqueId,
      type: type as IncidentType,
      datetime,
      zone: zone.trim(),
      desc: desc.trim(),
      reportLanguage,
      coords: finalCoords,
      locationSource: finalSource,
      hasPhoto: Boolean(photoData),
      photoData,
      photoStatus: photoData ? 'Pendiente' : 'Sin foto',
      status: 'Pendiente',
      syncState: isOnline ? 'Pendiente de envío' : 'Guardado localmente',
      updatedAt: new Date().toISOString(),
    };

    await onAddReport(newReport);

    setFeedback({
      kind: 'success',
      message:
        locale === 'qu-chanka'
          ? isOnline
            ? `IndexedDBpi waqaychasqa (${uniqueId}). Servidorwan tinkichichkan...`
            : `Mana internetniyuq waqaychasqa (${uniqueId}). Internet kutimuptin apachikunqa.`
          : isOnline
          ? `Guardado en IndexedDB (${uniqueId}). Iniciando sincronización con el servidor...`
          : `Guardado localmente sin conexión (${uniqueId}). Se enviará automáticamente cuando vuelva internet.`,
    });

    resetForm();
    e.currentTarget.reset();
  };

  return (
    <section className="flex flex-col gap-8 max-w-4xl mx-auto w-full">
      <div>
        <h1 className="font-headline text-headline-lg text-light-primary">
          {editingId ? `${t('reportar.titleEdit')} (${editingId})` : t('reportar.titleNew')}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{t('reportar.subtitle')}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-5"
      >
        {/* Language of description (never forced to translate) */}
        <div className="bg-sky-soft/60 border border-light-secondary/30 rounded p-3.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-primary">{t('reportar.languageLabel')}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportLanguage('es')}
                className={`px-3 py-1 rounded text-label-sm font-label border ${
                  reportLanguage === 'es'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-white text-light-primary border-light-outline-variant'
                }`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => setReportLanguage('qu-chanka')}
                className={`px-3 py-1 rounded text-label-sm font-label border ${
                  reportLanguage === 'qu-chanka'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-white text-light-primary border-light-outline-variant'
                }`}
              >
                Quechua chanka – Ayacucho
              </button>
            </div>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('reportar.languageNote')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-primary">{t('reportar.typeLabel')}</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              required
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
            >
              <option value="">{t('reportar.selectCategory')}</option>
              <option value="aniego">{t('incidents.aniego')}</option>
              <option value="drenaje">{t('incidents.drenaje')}</option>
              <option value="desborde">{t('incidents.desborde')}</option>
              <option value="lluvia">{t('incidents.lluvia')}</option>
              <option value="lodo">{t('incidents.lodo')}</option>
              <option value="otro">{t('incidents.otro')}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-primary">{t('reportar.datetimeLabel')}</span>
            <input
              type="datetime-local"
              value={datetime}
              onChange={(e) => setDatetime(e.target.value)}
              required
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-primary">{t('reportar.zoneLabel')}</span>
          <input
            type="text"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            required
            placeholder={t('reportar.zonePlaceholder')}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-primary">
            {t('reportar.descLabel')} (
            {reportLanguage === 'qu-chanka' ? 'Quechua chanka – Ayacucho' : 'Español'})
          </span>
          <textarea
            rows={3}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            required
            placeholder={t('reportar.descPlaceholder')}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          />
        </label>

        {/* Ubicación GPS o manual */}
        <div className="bg-light-surface-container-low border border-light-outline-variant rounded p-4 flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="font-label text-label-md text-light-primary">{t('reportar.geoSectionTitle')}</span>
              <p className="font-mono text-mono-md text-light-on-surface-variant mt-0.5 tabular-nums">
                {gpsStatus || t('reportar.gpsNone')}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCaptureGPS}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                my_location
              </span>
              <span>{t('reportar.gpsBtn')}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-light-outline-variant">
            <label className="flex flex-col gap-1">
              <span className="font-body text-body-sm text-light-on-surface-variant">{t('reportar.latManual')}</span>
              <input
                type="text"
                value={manualLat}
                onChange={(e) => {
                  setManualLat(e.target.value);
                  setCoords(null);
                  setLocationSource('manual');
                }}
                placeholder="-13.16310"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-body text-body-sm text-light-on-surface-variant">{t('reportar.lngManual')}</span>
              <input
                type="text"
                value={manualLng}
                onChange={(e) => {
                  setManualLng(e.target.value);
                  setCoords(null);
                  setLocationSource('manual');
                }}
                placeholder="-74.22360"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-md"
              />
            </label>
          </div>
        </div>

        {/* Fotografía con cámara o galería */}
        <div className="flex flex-col gap-3">
          <span className="font-label text-label-md text-light-primary">{t('reportar.photoSectionTitle')}</span>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-secondary hover:text-light-on-secondary cursor-pointer transition-colors">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                photo_library
              </span>
              <span>{t('reportar.pickImage')}</span>
              <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
            </label>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-secondary-container cursor-pointer transition-colors">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                photo_camera
              </span>
              <span>{t('reportar.mobileCam')}</span>
              <input type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className="inline-flex items-center gap-2 px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-secondary-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                videocam
              </span>
              <span>{cameraActive ? t('reportar.webCamClose') : t('reportar.webCamOpen')}</span>
            </button>
          </div>

          {cameraError && <p className="font-body text-body-sm text-light-error">{cameraError}</p>}

          {cameraActive && (
            <div className="border border-light-outline-variant rounded-md p-3 bg-light-primary flex flex-col items-center gap-3">
              <video ref={videoRef} autoPlay playsInline className="w-full max-w-md rounded bg-black" />
              <button
                type="button"
                onClick={captureFromCamera}
                className="px-4 py-2 rounded bg-accent text-on-accent font-label text-label-md hover:bg-light-tertiary"
              >
                {t('reportar.captureBtn')}
              </button>
            </div>
          )}

          {photoData && (
            <div className="mt-1 flex items-start gap-3">
              <div className="w-48 border border-light-outline-variant rounded overflow-hidden">
                <img
                  src={photoData}
                  alt={zone || 'Preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-32 object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => setPhotoData(null)}
                className="px-3 py-1.5 rounded border border-light-outline-variant text-light-error font-label text-label-sm hover:bg-light-error-container"
              >
                {t('reportar.removePhoto')}
              </button>
            </div>
          )}
        </div>

        {feedback && (
          <div
            role="alert"
            className={`p-3.5 rounded font-body text-body-md ${
              feedback.kind === 'error'
                ? 'bg-light-error-container text-light-on-error-container'
                : 'bg-success-container text-on-success-container'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-container"
            >
              {t('reportar.cancelEdit')}
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-accent text-on-accent font-label text-label-lg hover:bg-light-tertiary transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {editingId ? 'save' : 'send'}
            </span>
            <span>{editingId ? t('reportar.saveEdit') : t('reportar.submitReport')}</span>
          </button>
        </div>
      </form>

      {/* Historial de reportes guardados en el dispositivo */}
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-title text-title-lg text-light-primary">
              {t('reportar.savedTitle')} ({citizenReports.length})
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">{t('reportar.savedSubtitle')}</p>
          </div>
          {isOnline && citizenReports.some((r) => r.syncState !== 'Recibido por servidor') && (
            <button
              type="button"
              onClick={() => void onSyncNow()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight transition-colors whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                cloud_upload
              </span>
              <span>{t('reportar.syncPendingBtn')}</span>
            </button>
          )}
        </div>

        {citizenReports.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant">{t('reportar.emptyList')}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {citizenReports.map((r) => {
              const isSynced = r.syncState === 'Recibido por servidor';
              return (
                <article
                  key={r.id}
                  className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="flex gap-3 min-w-0">
                    {r.photoData && (
                      <img
                        src={r.photoData}
                        alt={r.zone}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded object-cover border border-light-outline-variant shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-label-sm font-label">
                        <span className="font-mono text-light-primary">{r.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className={isSynced ? 'text-success' : 'text-accent'}>
                          {t(`syncState.${r.syncState}`, r.syncState)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-light-secondary">{t(`reportStatus.${r.status}`, r.status)}</span>
                        {r.reportLanguage && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="px-1.5 py-0.5 rounded bg-sky-soft text-light-primary text-[10px]">
                              {r.reportLanguage === 'qu-chanka' ? 'Quechua chanka – Ayacucho' : 'Español'}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-title text-title-md text-light-primary mt-0.5">
                        {getIncidentLabel(r.type, locale)} — {r.zone}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface mt-0.5">{r.desc}</p>
                      {r.reviewerTranslation && (
                        <div className="mt-1.5 p-2 rounded bg-sky-soft/70 border border-light-secondary/30 text-body-sm text-light-on-secondary-container">
                          <span className="font-label text-label-sm block">
                            {t('reportar.reviewerTransLabel')}:
                          </span>
                          <span>{r.reviewerTranslation}</span>
                        </div>
                      )}
                      <p className="font-mono text-body-sm text-light-on-surface-variant mt-1 tabular-nums">
                        {r.datetime}
                        {r.coords ? ` · ${r.coords.lat}, ${r.coords.lng}` : ` · ${t('reportar.noGpsText')}`}
                      </p>
                    </div>
                  </div>

                  {!isSynced && (
                    <div className="flex items-start gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEdit(r)}
                        className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-primary hover:bg-light-secondary-container"
                      >
                        {t('common.edit')}
                      </button>
                      {confirmDeleteId === r.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteLocalReport(r.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-1.5 rounded bg-light-error text-light-on-error font-label text-label-sm"
                          >
                            {t('common.confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded border border-light-outline-variant font-label text-label-sm"
                          >
                            {t('common.cancel')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(r.id)}
                          className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-error hover:bg-light-error-container"
                        >
                          {t('common.delete')}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
