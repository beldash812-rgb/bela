import { FormEvent, useEffect, useState } from 'react';
import { getIncidentLabel } from '../../data/initialData';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  AdminRole,
  AlertItem,
  CitizenReport,
  DangerLevel,
  HelpContact,
  LocaleCode,
  OfficialDoc,
  PhotoValidationStatus,
  ReportStatus,
} from '../../types';

interface AdminViewProps {
  isOnline: boolean;
  citizenReports: CitizenReport[];
  alerts: AlertItem[];
  contacts: HelpContact[];
  onRefreshBootstrap: () => Promise<void>;
}

interface AuthStatus {
  adminConfigured: boolean;
  reviewerConfigured: boolean;
  envManaged: boolean;
}

export function AdminView({
  isOnline,
  citizenReports,
  alerts,
  contacts,
  onRefreshBootstrap,
}: AdminViewProps) {
  const { locale, t } = useLanguage();
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<AdminRole | null>(null);

  // Claim / Login state
  const [selectedRole, setSelectedRole] = useState<AdminRole>('admin');
  const [password, setPassword] = useState('');
  const [claimAdminPass, setClaimAdminPass] = useState('');
  const [claimReviewerPass, setClaimReviewerPass] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Admin workspace data
  const [auditLog, setAuditLog] = useState<string[]>([]);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [csvPreview, setCsvPreview] = useState<string | null>(null);

  // Per-report reviewer translation drafts (never modifies original citizen desc)
  const [translationDrafts, setTranslationDrafts] = useState<Record<string, string>>({});
  const [translationReviewedDrafts, setTranslationReviewedDrafts] = useState<Record<string, boolean>>({});

  // Official Doc form
  const [docTitle, setDocTitle] = useState('');
  const [docInst, setDocInst] = useState('INDECI / SINPAD');
  const [docDate, setDocDate] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docDesc, setDocDesc] = useState('');

  // Alert form
  const [alEntity, setAlEntity] = useState('Plataforma Huamanga Previene');
  const [alNum, setAlNum] = useState('');
  const [alScope, setAlScope] = useState('Distrito de Ayacucho, Huamanga');
  const [alDanger, setAlDanger] = useState<DangerLevel>('Moderado');
  const [alExpires, setAlExpires] = useState('');
  const [alDesc, setAlDesc] = useState('');
  const [alTranslatedDesc, setAlTranslatedDesc] = useState('');
  const [alTransReviewed, setAlTransReviewed] = useState(false);
  const [alInternal, setAlInternal] = useState(true);

  // Contact form
  const [cntInst, setCntInst] = useState('');
  const [cntPhone, setCntPhone] = useState('');
  const [cntRole, setCntRole] = useState('');
  const [cntSource, setCntSource] = useState('');

  // Reviewer password setup inside admin
  const [newReviewerPass, setNewReviewerPass] = useState('');

  const loadAuthStatus = async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        setAuthStatus((await res.json()) as AuthStatus);
      }
    } catch {
      // Offline
    }
  };

  const loadAuditLog = async (token: string) => {
    try {
      const res = await fetch('/api/audit-log', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { auditLog: string[] };
        setAuditLog(data.auditLog || []);
      }
    } catch {
      // Ignore offline
    }
  };

  useEffect(() => {
    if (isOnline) {
      void loadAuthStatus();
    }
  }, [isOnline]);

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (claimAdminPass.length < 8) {
      setAuthError('La clave de administrador debe tener al menos 8 caracteres.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPassword: claimAdminPass,
          reviewerPassword: claimReviewerPass || undefined,
        }),
      });
      const data = (await res.json()) as { token?: string; role?: AdminRole; error?: string };
      if (!res.ok || !data.token || !data.role) {
        setAuthError(data.error || 'No se pudo configurar la credencial.');
      } else {
        setAuthToken(data.token);
        setActiveRole(data.role);
        setClaimAdminPass('');
        setClaimReviewerPass('');
        await loadAuthStatus();
        await loadAuditLog(data.token);
      }
    } catch {
      setAuthError('Error de conexión con el servidor.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole, password }),
      });
      const data = (await res.json()) as { token?: string; role?: AdminRole; error?: string };
      if (!res.ok || !data.token || !data.role) {
        setAuthError(data.error || 'Credenciales inválidas.');
      } else {
        setAuthToken(data.token);
        setActiveRole(data.role);
        setPassword('');
        await loadAuditLog(data.token);
      }
    } catch {
      setAuthError('Se requiere conexión con el servidor para autenticar.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setActiveRole(null);
    setCsvPreview(null);
    setActionMsg(null);
  };

  const handleUpdateReport = async (
    id: string,
    patch: {
      status?: ReportStatus;
      photoStatus?: PhotoValidationStatus;
      reviewerTranslation?: string;
      reviewerTranslationLang?: LocaleCode;
      reviewerTranslationReviewed?: boolean;
    }
  ) => {
    if (!authToken) return;
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setActionMsg(`Reporte ${id} actualizado en el servidor.`);
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    } else {
      const err = (await res.json()) as { error?: string };
      setActionMsg(err.error || 'Error al actualizar reporte.');
    }
  };

  const handleAddOfficialDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || activeRole !== 'admin') return;
    const res = await fetch('/api/official-docs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: docTitle.trim(),
        institution: docInst,
        date: docDate,
        url: docUrl.trim(),
        description: docDesc.trim(),
      } satisfies Partial<OfficialDoc>),
    });
    if (res.ok) {
      setDocTitle('');
      setDocDate('');
      setDocUrl('');
      setDocDesc('');
      setActionMsg('Documento oficial agregado al repositorio.');
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    } else {
      const err = (await res.json()) as { error?: string };
      setActionMsg(err.error || 'Error al agregar documento.');
    }
  };

  const handleCreateAlert = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || activeRole !== 'admin') return;
    const res = await fetch('/api/alerts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        entity: alEntity.trim(),
        communiqueNumber: alNum.trim(),
        geographicScope: alScope.trim(),
        dangerLevel: alDanger,
        expiresAt: `${alExpires}T23:59:00`,
        description: alDesc.trim(),
        translatedDescription: alTranslatedDesc.trim() || undefined,
        translationReviewed: alTranslatedDesc.trim() ? alTransReviewed : false,
        isInternal: alInternal,
      }),
    });
    if (res.ok) {
      setAlNum('');
      setAlDesc('');
      setAlTranslatedDesc('');
      setAlTransReviewed(false);
      setAlExpires('');
      setActionMsg('Aviso/alerta publicado.');
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    } else {
      const err = (await res.json()) as { error?: string };
      setActionMsg(err.error || 'Error al publicar alerta.');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    if (!authToken || activeRole !== 'admin') return;
    const res = await fetch(`/api/alerts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      setActionMsg(`Alerta ${id} eliminada.`);
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    }
  };

  const handleAddContact = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || activeRole !== 'admin') return;
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        institution: cntInst.trim(),
        phone: cntPhone.trim(),
        role: cntRole.trim(),
        source: cntSource.trim(),
      }),
    });
    if (res.ok) {
      setCntInst('');
      setCntPhone('');
      setCntRole('');
      setCntSource('');
      setActionMsg('Contacto verificado agregado al directorio.');
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!authToken || activeRole !== 'admin') return;
    const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      await onRefreshBootstrap();
      await loadAuditLog(authToken);
    }
  };

  const handleSetReviewerPass = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || activeRole !== 'admin' || newReviewerPass.length < 8) return;
    const res = await fetch('/api/auth/reviewer-pass', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ reviewerPassword: newReviewerPass }),
    });
    if (res.ok) {
      setNewReviewerPass('');
      setActionMsg('Clave de Revisor actualizada en el servidor.');
      await loadAuthStatus();
      await loadAuditLog(authToken);
    }
  };

  const handleExportCSV = () => {
    const rows = [['ID', 'Tipo', 'Zona', 'Fecha', 'Estado', 'Foto', 'Idioma', 'DescripcionOriginal', 'TraduccionRevisor']];
    citizenReports.forEach((r) =>
      rows.push([
        r.id,
        getIncidentLabel(r.type, locale),
        r.zone.replace(/,/g, ' '),
        r.datetime,
        r.status,
        r.photoStatus || 'Sin foto',
        r.reportLanguage || 'es',
        r.desc.replace(/,/g, ' '),
        (r.reviewerTranslation || '').replace(/,/g, ' '),
      ])
    );
    const csv = rows.map((r) => r.join(',')).join('\n');
    setCsvPreview(csv);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `huamanga-reportes-admin-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const serverReports = citizenReports.filter((r) => r.syncState === 'Recibido por servidor');

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-headline-lg text-light-primary">{t('admin.title')}</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">{t('admin.subtitle')}</p>
      </div>

      {!isOnline && !authToken && (
        <div className="p-4 rounded bg-warning-container text-on-warning-container border border-warning font-body text-body-md">
          {t('admin.offlineNote')}
        </div>
      )}

      {!authToken ? (
        authStatus && !authStatus.adminConfigured ? (
          <form
            onSubmit={handleClaim}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 max-w-lg flex flex-col gap-4"
          >
            <div>
              <h2 className="font-title text-title-lg text-light-primary">
                Configuración inicial de acceso administrativo
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                No existe ninguna contraseña predeterminada. Define la clave inicial del Administrador (mínimo 8
                caracteres); se almacenará cifrada en el servidor y esta configuración quedará bloqueada.
              </p>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-primary">Nueva clave de Administrador *</span>
              <input
                type="password"
                required
                minLength={8}
                value={claimAdminPass}
                onChange={(e) => setClaimAdminPass(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-primary">
                Clave de Revisor (opcional, mín. 8 caracteres)
              </span>
              <input
                type="password"
                minLength={8}
                value={claimReviewerPass}
                onChange={(e) => setClaimReviewerPass(e.target.value)}
                placeholder="Opcional"
                className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
              />
            </label>
            {authError && <p className="font-body text-body-sm text-light-error">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {authLoading ? 'Configurando...' : 'Registrar credencial inicial'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleLogin}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 max-w-md flex flex-col gap-4"
          >
            <h2 className="font-title text-title-lg text-light-primary">Inicio de sesión autenticado</h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-primary">Rol de acceso</span>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value as AdminRole)}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
              >
                <option value="admin">Administrador (gestión total, alertas y fuentes)</option>
                <option value="revisor">Revisor (validación de reportes, fotos y traducciones)</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-primary">Clave de acceso</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa tu clave configurada"
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
              />
            </label>
            {authError && <p className="font-body text-body-sm text-light-error">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading || !isOnline}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                lock_open
              </span>
              <span>{authLoading ? 'Verificando...' : 'Ingresar al panel'}</span>
            </button>
          </form>
        )
      ) : (
        <div className="flex flex-col gap-6">
          {/* Barra de sesión */}
          <div className="bg-light-primary-container text-light-on-primary-container rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined" aria-hidden="true">
                verified_user
              </span>
              <span className="font-label text-label-lg">
                Sesión autenticada: {activeRole === 'admin' ? 'Administrador' : 'Revisor'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:bg-sky-highlight"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  download
                </span>
                <span>{t('estadisticas.exportCsv')}</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded border border-light-outline-variant text-light-on-primary-container font-label text-label-md hover:bg-light-primary"
              >
                Cerrar sesión
              </button>
            </div>
          </div>

          {actionMsg && (
            <div className="p-3 rounded bg-success-container text-on-success-container font-body text-body-sm">
              {actionMsg}
            </div>
          )}

          {csvPreview && (
            <pre className="p-3 rounded bg-light-surface-container text-light-on-surface font-mono text-mono-md overflow-x-auto border border-light-outline-variant">
              {csvPreview}
            </pre>
          )}

          {/* Revisión de reportes, fotos y traducción opcional (preservando texto original) */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
            <h2 className="font-title text-title-lg text-light-primary">
              Revisión de reportes, fotografías y traducción bilingüe ({serverReports.length} en servidor)
            </h2>
            {serverReports.length === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant">
                No hay reportes sincronizados con el servidor todavía.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {serverReports.map((r) => {
                  const targetTranslationLang: LocaleCode =
                    r.reportLanguage === 'qu-chanka' ? 'es' : 'qu-chanka';
                  const draftValue =
                    translationDrafts[r.id] !== undefined
                      ? translationDrafts[r.id]
                      : r.reviewerTranslation || '';
                  const draftReviewed =
                    translationReviewedDrafts[r.id] !== undefined
                      ? translationReviewedDrafts[r.id]
                      : Boolean(r.reviewerTranslationReviewed);

                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col gap-3"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex gap-3 min-w-0">
                          {r.photoData && (
                            <img
                              src={r.photoData}
                              alt={`Foto reporte ${r.id}`}
                              referrerPolicy="no-referrer"
                              className="w-20 h-20 rounded object-cover border border-light-outline-variant shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-title text-title-md text-light-primary">
                                {getIncidentLabel(r.type, locale)} — {r.zone}
                              </p>
                              <span className="font-mono text-label-sm px-2 py-0.5 rounded bg-sky-soft text-light-primary">
                                {r.reportLanguage === 'qu-chanka'
                                  ? 'Quechua chanka – Ayacucho'
                                  : 'Español'}
                              </span>
                            </div>
                            <p className="font-body text-body-sm text-light-on-surface mt-1">
                              <strong>Texto original ciudadano (intacto):</strong> {r.desc}
                            </p>
                            <p className="font-mono text-body-sm text-light-on-surface-variant tabular-nums mt-0.5">
                              {r.id} · {r.datetime}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            aria-label={`Estado de ${r.id}`}
                            value={r.status}
                            onChange={(e) =>
                              void handleUpdateReport(r.id, { status: e.target.value as ReportStatus })
                            }
                            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm"
                          >
                            <option value="Pendiente">Pendiente</option>
                            <option value="En revisión">En revisión</option>
                            <option value="Verificado">Verificado</option>
                            <option value="Atendido">Atendido</option>
                          </select>

                          {r.hasPhoto && (
                            <select
                              aria-label={`Validación fotográfica de ${r.id}`}
                              value={r.photoStatus || 'Pendiente'}
                              onChange={(e) =>
                                void handleUpdateReport(r.id, {
                                  photoStatus: e.target.value as PhotoValidationStatus,
                                })
                              }
                              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-body text-body-sm"
                            >
                              <option value="Pendiente">Foto: Pendiente</option>
                              <option value="Validada">Foto: Validada</option>
                              <option value="Rechazada">Foto: Rechazada</option>
                            </select>
                          )}
                        </div>
                      </div>

                      {/* Bloque de traducción del revisor sin sobrescribir el original ciudadano */}
                      <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-2">
                        <label className="font-label text-label-sm text-light-primary">
                          Traducción de apoyo hacia{' '}
                          {targetTranslationLang === 'es' ? 'Español' : 'Quechua chanka – Ayacucho'} (nunca
                          altera la descripción original)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={draftValue}
                            onChange={(e) =>
                              setTranslationDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            placeholder={`Agregar traducción revisada al ${
                              targetTranslationLang === 'es' ? 'Español' : 'Quechua chanka – Ayacucho'
                            }...`}
                            className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-1.5 font-body text-body-sm"
                          />
                          <label className="inline-flex items-center gap-1.5 font-body text-body-sm whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={draftReviewed}
                              onChange={(e) =>
                                setTranslationReviewedDrafts((prev) => ({
                                  ...prev,
                                  [r.id]: e.target.checked,
                                }))
                              }
                            />
                            <span>Revisada por hablante</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateReport(r.id, {
                                reviewerTranslation: draftValue.trim(),
                                reviewerTranslationLang: targetTranslationLang,
                                reviewerTranslationReviewed: draftReviewed,
                              })
                            }
                            className="px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:bg-sky-highlight whitespace-nowrap"
                          >
                            Guardar traducción
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {activeRole === 'admin' && (
            <>
              {/* Gestión de Alertas */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
                <h2 className="font-title text-title-lg text-light-primary">
                  Gestión de alertas y avisos internos (solo Administrador)
                </h2>
                <form onSubmit={handleCreateAlert} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={alEntity}
                    onChange={(e) => setAlEntity(e.target.value)}
                    placeholder="Entidad emisora"
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <input
                    type="text"
                    required
                    value={alNum}
                    onChange={(e) => setAlNum(e.target.value)}
                    placeholder="N.° de comunicado (Ej. Aviso Interno N.° 03-2026)"
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <input
                    type="text"
                    required
                    value={alScope}
                    onChange={(e) => setAlScope(e.target.value)}
                    placeholder="Ámbito geográfico"
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={alDanger}
                      onChange={(e) => setAlDanger(e.target.value as DangerLevel)}
                      className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                    >
                      <option value="Informativo">Informativo</option>
                      <option value="Moderado">Moderado</option>
                      <option value="Alto">Alto</option>
                      <option value="Muy Alto">Muy Alto</option>
                    </select>
                    <input
                      type="date"
                      required
                      value={alExpires}
                      onChange={(e) => setAlExpires(e.target.value)}
                      title="Fecha de vencimiento"
                      className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={alDesc}
                    onChange={(e) => setAlDesc(e.target.value)}
                    placeholder="Descripción oficial original del aviso (Español)..."
                    className="sm:col-span-2 rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <textarea
                    rows={2}
                    value={alTranslatedDesc}
                    onChange={(e) => setAlTranslatedDesc(e.target.value)}
                    placeholder="Traducción opcional al Quechua chanka – Ayacucho (el texto original se conserva intacto)..."
                    className="sm:col-span-2 rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <label className="flex items-center gap-2 font-body text-body-sm">
                    <input
                      type="checkbox"
                      checked={alTransReviewed}
                      onChange={(e) => setAlTransReviewed(e.target.checked)}
                    />
                    <span>Traducción Quechua chanka validada por hablante</span>
                  </label>
                  <label className="flex items-center gap-2 font-body text-body-sm">
                    <input
                      type="checkbox"
                      checked={alInternal}
                      onChange={(e) => setAlInternal(e.target.checked)}
                    />
                    <span>Marcar explícitamente como Aviso Interno Administrativo</span>
                  </label>
                  <button
                    type="submit"
                    className="sm:col-span-2 justify-self-start px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                  >
                    Publicar aviso
                  </button>
                </form>

                <div className="divide-y divide-light-outline-variant border-t border-light-outline-variant pt-3">
                  {alerts.map((a) => (
                    <div key={a.id} className="py-2 flex items-center justify-between gap-2 text-body-sm">
                      <span>
                        <strong>{a.id}</strong> · {a.entity} ({a.communiqueNumber})
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAlert(a.id)}
                        className="text-light-error font-label text-label-sm hover:underline"
                      >
                        {t('common.delete')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Administración de Fuentes Oficiales */}
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-4">
                <h2 className="font-title text-title-lg text-light-primary">
                  Registro manual de comunicado oficial
                </h2>
                <form onSubmit={handleAddOfficialDoc} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Título del documento oficial"
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <select
                    required
                    value={docInst}
                    onChange={(e) => setDocInst(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  >
                    <option value="INDECI / SINPAD">INDECI / SINPAD</option>
                    <option value="SENAMHI">SENAMHI</option>
                    <option value="CENEPRED / SIGRID">CENEPRED / SIGRID</option>
                    <option value="Defensoría del Pueblo">Defensoría del Pueblo</option>
                    <option value="Municipalidad Provincial de Huamanga">Municipalidad Provincial de Huamanga</option>
                  </select>
                  <input
                    type="date"
                    required
                    value={docDate}
                    onChange={(e) => setDocDate(e.target.value)}
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <input
                    type="url"
                    required
                    value={docUrl}
                    onChange={(e) => setDocUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <textarea
                    rows={2}
                    required
                    value={docDesc}
                    onChange={(e) => setDocDesc(e.target.value)}
                    placeholder="Resumen verificado del documento..."
                    className="sm:col-span-2 rounded border border-light-outline-variant px-3 py-2 font-body text-body-md"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 justify-self-start px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                  >
                    Agregar comunicado oficial
                  </button>
                </form>
              </div>

              {/* Gestión de Contactos y Clave Revisor */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
                  <h2 className="font-title text-title-lg text-light-primary">Gestión de contactos de ayuda</h2>
                  <form onSubmit={handleAddContact} className="flex flex-col gap-2.5">
                    <input
                      type="text"
                      required
                      value={cntInst}
                      onChange={(e) => setCntInst(e.target.value)}
                      placeholder="Institución verificada"
                      className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={cntPhone}
                        onChange={(e) => setCntPhone(e.target.value)}
                        placeholder="Teléfono oficial"
                        className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                      />
                      <input
                        type="text"
                        required
                        value={cntSource}
                        onChange={(e) => setCntSource(e.target.value)}
                        placeholder="Fuente oficial"
                        className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={cntRole}
                      onChange={(e) => setCntRole(e.target.value)}
                      placeholder="Función de atención"
                      className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                    />
                    <button
                      type="submit"
                      className="self-start px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-sm"
                    >
                      Agregar contacto verificado
                    </button>
                  </form>
                  <div className="divide-y divide-light-outline-variant border-t border-light-outline-variant pt-2">
                    {contacts.map((c) => (
                      <div key={c.id} className="py-1.5 flex items-center justify-between text-body-sm">
                        <span>
                          {c.institution} ({c.phone})
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteContact(c.id)}
                          className="text-light-error font-label text-label-sm"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
                  <h2 className="font-title text-title-lg text-light-primary">Gestión de rol Revisor</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Configura o actualiza la clave de acceso del equipo revisor (almacenada con hash scrypt en el
                    servidor).
                  </p>
                  <form onSubmit={handleSetReviewerPass} className="flex flex-col gap-2.5">
                    <input
                      type="password"
                      minLength={8}
                      required
                      value={newReviewerPass}
                      onChange={(e) => setNewReviewerPass(e.target.value)}
                      placeholder="Nueva clave para Revisor (mín. 8 caracteres)"
                      className="rounded border border-light-outline-variant px-3 py-2 font-body text-body-sm"
                    />
                    <button
                      type="submit"
                      className="self-start px-4 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm"
                    >
                      Guardar clave de Revisor
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}

          {/* Historial de Modificaciones */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 flex flex-col gap-3">
            <h2 className="font-title text-title-lg text-light-primary">Historial de modificaciones del servidor</h2>
            <ul className="flex flex-col gap-1.5 font-mono text-mono-md text-light-on-surface-variant max-h-60 overflow-y-auto">
              {auditLog.map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
