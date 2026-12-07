import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

function parseCliArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  const eq = process.argv.find((a) => a.startsWith(`${flag}=`));
  return eq ? eq.slice(flag.length + 1) : undefined;
}

const PORT = Number(parseCliArg('--port') || process.env.PORT || 3000);
const HOST = parseCliArg('--host') || '0.0.0.0';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'store.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

type Role = 'admin' | 'revisor';

interface StoredReport {
  id: string;
  type: string;
  datetime: string;
  zone: string;
  desc: string;
  notes?: string;
  reportLanguage?: 'es' | 'qu-chanka';
  reviewerTranslation?: string;
  reviewerTranslationLang?: 'es' | 'qu-chanka';
  reviewerTranslationReviewed?: boolean;
  coords: { lat: string; lng: string } | null;
  hasPhoto: boolean;
  photoData: string | null;
  photoStatus: 'Sin foto' | 'Pendiente' | 'Validada' | 'Rechazada';
  status: 'Pendiente' | 'En revisión' | 'Verificado' | 'Atendido';
  syncState: string;
  updatedAt: string;
}

interface StoredAlert {
  id: string;
  entity: string;
  communiqueNumber: string;
  publishedDate: string;
  publishedTime: string;
  expiresAt: string;
  geographicScope: string;
  dangerLevel: 'Informativo' | 'Moderado' | 'Alto' | 'Muy Alto';
  description: string;
  translatedDescription?: string;
  translationReviewed?: boolean;
  source: string;
  sourceUrl?: string;
  verificationStatus: 'Verificado' | 'No verificado sin API' | 'Aviso interno administrativo';
  isInternal: boolean;
}

interface StoredOfficialDoc {
  id: string;
  title: string;
  institution: string;
  date: string;
  description: string;
  url: string;
}

interface StoredContact {
  id: string;
  institution: string;
  phone: string;
  role: string;
  schedule: string;
  source: string;
  lastVerified: string;
}

interface ServerStore {
  auth: {
    adminHash: string | null;
    reviewerHash: string | null;
  };
  reports: StoredReport[];
  alerts: StoredAlert[];
  officialDocs: StoredOfficialDoc[];
  contacts: StoredContact[];
  auditLog: string[];
}

const DEFAULT_ALERTS: StoredAlert[] = [
  {
    id: 'ALT-DEF-2026-01',
    entity: 'Defensoría del Pueblo',
    communiqueNumber: 'Nota de Prensa N.° 018-2026',
    publishedDate: '2026-01-20',
    publishedTime: '09:30',
    expiresAt: '2027-03-31T23:59:00',
    geographicScope: 'ENACE, Av. J. Pérez de Cuéllar, Wari–Accopampa, Pisco Tambo, Huáscaura, Vía Libertadores, Chaquihuaycco, Isla de Huáscaura',
    dangerLevel: 'Alto',
    description:
      'Alerta por riesgo de inundaciones debido a drenajes pluviales obstruidos en 8 sectores críticos de la provincia de Huamanga. Se requiere limpieza preventiva de cunetas y sumideros.',
    translatedDescription:
      'Huamanga provinciapi 8 sectorkunapi drenaje pluvial (yaku purinankuna) wichqasqa kasqanrayku yaku huntay peligro kanmi. Cunetakunata hinaspa sumiderokunata ñawpaqta pichanapaq mañakuchkan.',
    translationReviewed: true,
    source: 'Defensoría del Pueblo — Oficina Defensorial de Ayacucho',
    sourceUrl: 'https://www.defensoria.gob.pe/',
    verificationStatus: 'Verificado',
    isInternal: false,
  },
  {
    id: 'ALT-SEN-2026-REF',
    entity: 'SENAMHI',
    communiqueNumber: 'Consulta manual Ayacucho',
    publishedDate: '2026-05-17',
    publishedTime: '08:00',
    expiresAt: '2027-05-17T23:59:00',
    geographicScope: 'Provincia de Huamanga, Ayacucho',
    dangerLevel: 'Informativo',
    description:
      'Canal de consulta de avisos meteorológicos oficiales para Ayacucho. Sin integración automática de API meteorológica: verificar vigencia directamente en el portal oficial del SENAMHI.',
    translatedDescription:
      'Ayacucho llaqtapaq SENAMHIpa kamachikuq avisokuna qawana. Manam kikillanmanta APIwan tinkisqachu kachkan: internet kaptinqa senamhi.gob.pe portalninpi chiqapchay.',
    translationReviewed: false,
    source: 'Servicio Nacional de Meteorología e Hidrología del Perú',
    sourceUrl: 'https://www.senamhi.gob.pe/?p=aviso-meteorologico',
    verificationStatus: 'No verificado sin API',
    isInternal: false,
  },
  {
    id: 'ALT-INT-2026-02',
    entity: 'Plataforma Huamanga Previene',
    communiqueNumber: 'Aviso Interno N.° 02-2026',
    publishedDate: '2026-05-18',
    publishedTime: '10:15',
    expiresAt: '2027-04-30T23:59:00',
    geographicScope: 'Distrito de Ayacucho y sectores documentados',
    dangerLevel: 'Moderado',
    description:
      'Seguimiento preventivo ciudadano para registro de drenajes obstruidos y verificación en campo. Este aviso interno no reemplaza los comunicados de INDECI ni SENAMHI.',
    translatedDescription:
      'Llaqtamasikunapa wichqasqa drenajekuna qillqananpaq hinaspa qawanapaq yuyaychay. Kay interno willakuyqa manam INDECI nitaq SENAMHI qapariykunata tikranchu.',
    translationReviewed: true,
    source: 'Administración Huamanga Previene',
    verificationStatus: 'Aviso interno administrativo',
    isInternal: true,
  },
  {
    id: 'ALT-EXP-2026-00',
    entity: 'INDECI / SINPAD',
    communiqueNumber: 'Aviso Temporal Marzo 2026',
    publishedDate: '2026-03-30',
    publishedTime: '18:45',
    expiresAt: '2026-04-15T23:59:00',
    geographicScope: 'Distrito de Ayacucho, Huamanga',
    dangerLevel: 'Alto',
    description:
      'Aviso operativo inicial por lluvias intensas del 30 de marzo de 2026 (Código SINPAD 261193). Archivado automáticamente tras superar su fecha de vigencia; consultar Reporte Complementario N.° 7042.',
    translatedDescription:
      '30 marzo 2026 sinchi paramanta qallariy willakuy (SINPAD 261193). Pachan tukurusqanrayku waqaychasqaña; Reporte Complementario N.° 7042 nisqata qaway.',
    translationReviewed: false,
    source: 'INDECI — SINPAD 261193',
    sourceUrl: 'https://www.gob.pe/indeci',
    verificationStatus: 'Verificado',
    isInternal: false,
  },
];

const DEFAULT_OFFICIAL_DOCS: StoredOfficialDoc[] = [
  {
    id: 'doc-a',
    title: 'Alerta por riesgo de inundaciones debido a drenajes obstruidos',
    institution: 'Defensoría del Pueblo',
    date: '2026-01-20',
    description:
      'Señala 8 sectores críticos en Huamanga: ENACE, Av. Javier Pérez de Cuéllar, Wari–Accopampa, Pisco Tambo, Huáscaura, Vía Libertadores, Chaquihuaycco e Isla de Huáscaura.',
    url: 'https://www.defensoria.gob.pe/',
  },
  {
    id: 'doc-b',
    title: 'Reporte Complementario N.° 7042 — Lluvias intensas (30 mar 2026) · SINPAD 261193',
    institution: 'INDECI / SINPAD',
    date: '2026-05-17',
    description:
      'Emergencia en distrito de Ayacucho, provincia de Huamanga. Evaluación al 11 may 2026 (en proceso de actualización): 3 damnificados, 1 vivienda inhabitable, 10 m de vía vecinal, 1 templo religioso y 2 locales de patrimonio histórico inhabitables, 1 % red de agua potable sin servicio.',
    url: 'https://www.gob.pe/indeci',
  },
  {
    id: 'doc-d',
    title: 'Reporte de evento — Lluvias intensas en sector Andamarca',
    institution: 'INDECI',
    date: '2026-04-22',
    description:
      'Afectaciones por lluvias intensas en el sector Andamarca, distrito de Ayacucho, provincia de Huamanga.',
    url: 'https://www.gob.pe/indeci',
  },
  {
    id: 'doc-senamhi',
    title: 'Portal de avisos meteorológicos oficiales — Región Ayacucho',
    institution: 'SENAMHI',
    date: '2026-05-17',
    description:
      'Consulta directa de avisos meteorológicos vigentes (actualización manual por administrador cuando corresponda).',
    url: 'https://www.senamhi.gob.pe/?p=aviso-meteorologico',
  },
  {
    id: 'doc-cenepred',
    title: 'Sistema de Información para la Gestión del Riesgo de Desastres (SIGRID)',
    institution: 'CENEPRED / SIGRID',
    date: '2026-05-17',
    description:
      'Capas geoespaciales oficiales de peligros y vulnerabilidad para consulta técnica en Huamanga.',
    url: 'https://sigrid.cenepred.gob.pe/',
  },
  {
    id: 'doc-mph',
    title: 'Portal Institucional — Municipalidad Provincial de Huamanga',
    institution: 'Municipalidad Provincial de Huamanga',
    date: '2026-05-17',
    description:
      'Comunicados locales de Defensa Civil y limpieza de drenajes en la provincia de Huamanga.',
    url: 'https://www.gob.pe/munihuamanga',
  },
];

const DEFAULT_CONTACTS: StoredContact[] = [
  {
    id: 'cnt-116',
    institution: 'Cuerpo General de Bomberos Voluntarios del Perú',
    phone: '116',
    role: 'Rescate, atención de emergencias por inundaciones e incendios',
    schedule: '24 horas',
    source: 'Plataforma Digital Única del Estado Peruano (gob.pe)',
    lastVerified: '2026-05-17',
  },
  {
    id: 'cnt-105',
    institution: 'Policía Nacional del Perú (PNP)',
    phone: '105',
    role: 'Seguridad ciudadana, cierre de vías peligrosas y apoyo en emergencias',
    schedule: '24 horas',
    source: 'Plataforma Digital Única del Estado Peruano (gob.pe)',
    lastVerified: '2026-05-17',
  },
  {
    id: 'cnt-115',
    institution: 'Defensa Civil / INDECI',
    phone: '115',
    role: 'Orientación y coordinación ante emergencias y desastres naturales',
    schedule: '24 horas',
    source: 'Instituto Nacional de Defensa Civil (INDECI)',
    lastVerified: '2026-05-17',
  },
  {
    id: 'cnt-106',
    institution: 'SAMU — Sistema de Atención Móvil de Urgencia',
    phone: '106',
    role: 'Atención médica prehospitalaria de urgencias y emergencias',
    schedule: '24 horas',
    source: 'Ministerio de Salud (MINSA)',
    lastVerified: '2026-05-17',
  },
];

function createDefaultStore(): ServerStore {
  return {
    auth: {
      adminHash: null,
      reviewerHash: null,
    },
    reports: [],
    alerts: DEFAULT_ALERTS,
    officialDocs: DEFAULT_OFFICIAL_DOCS,
    contacts: DEFAULT_CONTACTS,
    auditLog: ['[Sistema] Carga inicial verificada de documentos, alertas y directorio oficial.'],
  };
}

function ensureStore(): ServerStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const safePath = path.resolve(DATA_DIR, 'store.json');
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ruta de almacenamiento inválida');
  }
  if (!fs.existsSync(safePath)) {
    const initial = createDefaultStore();
    fs.writeFileSync(safePath, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerStore>;
    return {
      auth: parsed.auth || { adminHash: null, reviewerHash: null },
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      alerts: Array.isArray(parsed.alerts)
        ? parsed.alerts.map((al) => {
            if (al.translatedDescription) return al;
            const def = DEFAULT_ALERTS.find((d) => d.id === al.id);
            return def
              ? {
                  ...al,
                  translatedDescription: def.translatedDescription,
                  translationReviewed: def.translationReviewed,
                }
              : al;
          })
        : DEFAULT_ALERTS,
      officialDocs: Array.isArray(parsed.officialDocs) ? parsed.officialDocs : DEFAULT_OFFICIAL_DOCS,
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : DEFAULT_CONTACTS,
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
    };
  } catch {
    const fallback = createDefaultStore();
    fs.writeFileSync(safePath, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let store: ServerStore = ensureStore();

function saveStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function verifyEnvPasscode(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signToken(role: Role): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role, expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyToken(token: string): { role: Role; expiresAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role: Role;
      expiresAt: number;
    };
    if (decoded.expiresAt < Date.now()) return null;
    if (decoded.role !== 'admin' && decoded.role !== 'revisor') return null;
    return decoded;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  userRole?: Role;
}

function requireAuth(allowedRoles: Role[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Autenticación requerida.' });
      return;
    }
    const session = verifyToken(token);
    if (!session || !allowedRoles.includes(session.role)) {
      res.status(403).json({ error: 'Permisos insuficientes para esta operación.' });
      return;
    }
    req.userRole = session.role;
    next();
  };
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidImageDataUrl(raw: string | null): boolean {
  if (!raw) return true;
  if (raw.length > 7_000_000) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw);
}

const app = express();
app.use(express.json({ limit: '12mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

// Bootstrap initial public data
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    reports: store.reports,
    alerts: store.alerts,
    officialDocs: store.officialDocs,
    contacts: store.contacts,
  });
});

// Auth status
app.get('/api/auth/status', (_req, res) => {
  const envAdmin = Boolean(process.env.ADMIN_ACCESS_CODE && process.env.ADMIN_ACCESS_CODE.trim());
  const envReviewer = Boolean(process.env.REVIEWER_ACCESS_CODE && process.env.REVIEWER_ACCESS_CODE.trim());
  res.json({
    adminConfigured: envAdmin || Boolean(store.auth.adminHash),
    reviewerConfigured: envReviewer || Boolean(store.auth.reviewerHash),
    envManaged: envAdmin,
  });
});

// First-run atomic admin claim (only when env passcode and stored hash are both unset)
app.post('/api/auth/claim', (req, res) => {
  const envAdmin = Boolean(process.env.ADMIN_ACCESS_CODE && process.env.ADMIN_ACCESS_CODE.trim());
  if (envAdmin || store.auth.adminHash) {
    res.status(409).json({ error: 'La credencial de administrador ya fue configurada.' });
    return;
  }
  const { adminPassword, reviewerPassword } = req.body as {
    adminPassword?: string;
    reviewerPassword?: string;
  };
  if (!adminPassword || typeof adminPassword !== 'string' || adminPassword.length < 8) {
    res.status(400).json({ error: 'La clave de administrador debe tener al menos 8 caracteres.' });
    return;
  }
  store.auth.adminHash = hashPassword(adminPassword);
  if (reviewerPassword && typeof reviewerPassword === 'string' && reviewerPassword.length >= 8) {
    store.auth.reviewerHash = hashPassword(reviewerPassword);
  }
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Credencial de administrador configurada inicialmente.`);
  saveStore();

  const session = signToken('admin');
  res.json({ token: session.token, role: 'admin', expiresAt: session.expiresAt });
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { role, password } = req.body as { role?: Role; password?: string };
  if ((role !== 'admin' && role !== 'revisor') || typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Rol y clave de acceso son obligatorios.' });
    return;
  }

  let valid = false;
  if (role === 'admin') {
    const envCode = process.env.ADMIN_ACCESS_CODE?.trim();
    if (envCode) {
      valid = verifyEnvPasscode(password, envCode);
    } else if (store.auth.adminHash) {
      valid = verifyPasswordHash(password, store.auth.adminHash);
    }
  } else {
    const envCode = process.env.REVIEWER_ACCESS_CODE?.trim();
    if (envCode) {
      valid = verifyEnvPasscode(password, envCode);
    } else if (store.auth.reviewerHash) {
      valid = verifyPasswordHash(password, store.auth.reviewerHash);
    }
  }

  if (!valid) {
    res.status(401).json({ error: 'Credenciales inválidas o rol no configurado.' });
    return;
  }

  const session = signToken(role);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Inicio de sesión autenticado (${role}).`);
  saveStore();
  res.json({ token: session.token, role, expiresAt: session.expiresAt });
});

app.get('/api/auth/session', requireAuth(['admin', 'revisor']), (req: AuthedRequest, res) => {
  res.json({ role: req.userRole });
});

app.post('/api/auth/reviewer-pass', requireAuth(['admin']), (req, res) => {
  const { reviewerPassword } = req.body as { reviewerPassword?: string };
  if (!reviewerPassword || typeof reviewerPassword !== 'string' || reviewerPassword.length < 8) {
    res.status(400).json({ error: 'La clave del revisor debe tener al menos 8 caracteres.' });
    return;
  }
  store.auth.reviewerHash = hashPassword(reviewerPassword);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Administrador configuró/actualizó clave de Revisor.`);
  saveStore();
  res.json({ ok: true });
});

// Citizen report sync (idempotent deduplication by id)
app.post('/api/reports/sync', (req, res) => {
  const { reports } = req.body as { reports?: StoredReport[] };
  if (!Array.isArray(reports)) {
    res.status(400).json({ error: 'Formato inválido de cola de reportes.' });
    return;
  }

  const syncedIds: string[] = [];
  for (const raw of reports) {
    if (!raw || typeof raw.id !== 'string' || !raw.type || !raw.datetime || !raw.zone || !raw.desc) {
      continue;
    }
    if (!isValidImageDataUrl(raw.photoData ?? null)) {
      continue;
    }
    const existing = store.reports.find((item) => item.id === raw.id);
    if (!existing) {
      const record: StoredReport = {
        id: raw.id.slice(0, 48),
        type: String(raw.type).slice(0, 32),
        datetime: String(raw.datetime).slice(0, 32),
        zone: String(raw.zone).slice(0, 200),
        desc: String(raw.desc).slice(0, 1200),
        notes: raw.notes ? String(raw.notes).slice(0, 500) : '',
        reportLanguage: raw.reportLanguage === 'qu-chanka' ? 'qu-chanka' : 'es',
        reviewerTranslation: '',
        reviewerTranslationLang: raw.reportLanguage === 'qu-chanka' ? 'es' : 'qu-chanka',
        reviewerTranslationReviewed: false,
        coords:
          raw.coords && typeof raw.coords.lat === 'string' && typeof raw.coords.lng === 'string'
            ? { lat: raw.coords.lat.slice(0, 20), lng: raw.coords.lng.slice(0, 20) }
            : null,
        hasPhoto: Boolean(raw.photoData),
        photoData: raw.photoData || null,
        photoStatus: raw.photoData ? 'Pendiente' : 'Sin foto',
        status: 'En revisión',
        syncState: 'Recibido por servidor',
        updatedAt: new Date().toISOString(),
      };
      store.reports.unshift(record);
      store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Reporte sincronizado: ${record.id} (${record.zone}).`);
    }
    syncedIds.push(raw.id);
  }

  saveStore();
  res.json({ syncedIds, reports: store.reports });
});

// Admin/Reviewer update report status, photo validation & optional reviewed translation (never mutates original citizen desc)
app.patch('/api/reports/:id', requireAuth(['admin', 'revisor']), (req: AuthedRequest, res) => {
  const { id } = req.params;
  const {
    status,
    photoStatus,
    reviewerTranslation,
    reviewerTranslationLang,
    reviewerTranslationReviewed,
  } = req.body as {
    status?: StoredReport['status'];
    photoStatus?: StoredReport['photoStatus'];
    reviewerTranslation?: string;
    reviewerTranslationLang?: 'es' | 'qu-chanka';
    reviewerTranslationReviewed?: boolean;
  };
  const target = store.reports.find((r) => r.id === id);
  if (!target) {
    res.status(404).json({ error: 'Reporte no encontrado.' });
    return;
  }
  const allowedStatus: StoredReport['status'][] = ['Pendiente', 'En revisión', 'Verificado', 'Atendido'];
  const allowedPhoto: StoredReport['photoStatus'][] = ['Sin foto', 'Pendiente', 'Validada', 'Rechazada'];

  if (status && allowedStatus.includes(status)) {
    target.status = status;
  }
  if (photoStatus && allowedPhoto.includes(photoStatus)) {
    target.photoStatus = photoStatus;
  }
  if (typeof reviewerTranslation === 'string') {
    target.reviewerTranslation = reviewerTranslation.slice(0, 1200);
    target.reviewerTranslationLang =
      reviewerTranslationLang === 'es' || reviewerTranslationLang === 'qu-chanka'
        ? reviewerTranslationLang
        : target.reportLanguage === 'qu-chanka'
        ? 'es'
        : 'qu-chanka';
    target.reviewerTranslationReviewed = Boolean(reviewerTranslationReviewed);
  }
  target.updatedAt = new Date().toISOString();
  store.auditLog.unshift(
    `[${new Date().toLocaleTimeString()}] ${req.userRole} actualizó ${target.id}: estado=${target.status}, foto=${target.photoStatus}.`
  );
  saveStore();
  res.json({ report: target });
});

// Alerts management (admin)
app.post('/api/alerts', requireAuth(['admin']), (req: AuthedRequest, res) => {
  const body = req.body as Partial<StoredAlert>;
  if (!body.entity || !body.communiqueNumber || !body.geographicScope || !body.description || !body.expiresAt) {
    res.status(400).json({ error: 'Faltan campos obligatorios de la alerta.' });
    return;
  }
  if (body.sourceUrl && !isValidHttpUrl(body.sourceUrl)) {
    res.status(400).json({ error: 'La URL de fuente debe ser http o https.' });
    return;
  }

  const now = new Date();
  const alert: StoredAlert = {
    id: `ALT-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    entity: String(body.entity).slice(0, 120),
    communiqueNumber: String(body.communiqueNumber).slice(0, 80),
    publishedDate: body.publishedDate || now.toISOString().slice(0, 10),
    publishedTime: body.publishedTime || now.toTimeString().slice(0, 5),
    expiresAt: body.expiresAt,
    geographicScope: String(body.geographicScope).slice(0, 220),
    dangerLevel: body.dangerLevel || 'Informativo',
    description: String(body.description).slice(0, 1000),
    translatedDescription: body.translatedDescription
      ? String(body.translatedDescription).slice(0, 1000)
      : undefined,
    translationReviewed: Boolean(body.translatedDescription && body.translationReviewed),
    source: String(body.source || body.entity).slice(0, 160),
    sourceUrl: body.sourceUrl || undefined,
    verificationStatus: body.isInternal ? 'Aviso interno administrativo' : 'Verificado',
    isInternal: Boolean(body.isInternal),
  };

  store.alerts.unshift(alert);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] ${req.userRole} publicó alerta ${alert.id} (${alert.communiqueNumber}).`);
  saveStore();
  res.json({ alert });
});

app.delete('/api/alerts/:id', requireAuth(['admin']), (req: AuthedRequest, res) => {
  const { id } = req.params;
  const idx = store.alerts.findIndex((a) => a.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Alerta no encontrada.' });
    return;
  }
  const [removed] = store.alerts.splice(idx, 1);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] ${req.userRole} eliminó alerta ${removed.id}.`);
  saveStore();
  res.json({ ok: true });
});

// Official docs (admin)
app.post('/api/official-docs', requireAuth(['admin']), (req: AuthedRequest, res) => {
  const body = req.body as Partial<StoredOfficialDoc>;
  if (!body.title || !body.institution || !body.date || !body.url || !body.description) {
    res.status(400).json({ error: 'Todos los campos del documento son obligatorios.' });
    return;
  }
  if (!isValidHttpUrl(body.url)) {
    res.status(400).json({ error: 'URL de fuente inválida (use http o https).' });
    return;
  }
  const doc: StoredOfficialDoc = {
    id: `doc-${Date.now()}`,
    title: String(body.title).slice(0, 200),
    institution: String(body.institution).slice(0, 120),
    date: String(body.date).slice(0, 20),
    url: String(body.url).slice(0, 400),
    description: String(body.description).slice(0, 1000),
  };
  store.officialDocs.unshift(doc);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Administrador agregó fuente: ${doc.title}`);
  saveStore();
  res.json({ doc });
});

// Directory contacts (admin)
app.post('/api/contacts', requireAuth(['admin']), (req: AuthedRequest, res) => {
  const body = req.body as Partial<StoredContact>;
  if (!body.institution || !body.phone || !body.role || !body.source) {
    res.status(400).json({ error: 'Institución, teléfono, función y fuente son obligatorios.' });
    return;
  }
  const contact: StoredContact = {
    id: `cnt-${Date.now()}`,
    institution: String(body.institution).slice(0, 140),
    phone: String(body.phone).slice(0, 32),
    role: String(body.role).slice(0, 220),
    schedule: String(body.schedule || '24 horas').slice(0, 60),
    source: String(body.source).slice(0, 160),
    lastVerified: new Date().toISOString().slice(0, 10),
  };
  store.contacts.push(contact);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Administrador agregó contacto verificado: ${contact.institution}`);
  saveStore();
  res.json({ contact });
});

app.delete('/api/contacts/:id', requireAuth(['admin']), (req: AuthedRequest, res) => {
  const { id } = req.params;
  const idx = store.contacts.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: 'Contacto no encontrado.' });
    return;
  }
  const [removed] = store.contacts.splice(idx, 1);
  store.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Administrador eliminó contacto: ${removed.institution}`);
  saveStore();
  res.json({ ok: true });
});

app.get('/api/audit-log', requireAuth(['admin', 'revisor']), (_req, res) => {
  res.json({ auditLog: store.auditLog });
});

// Preventive Assistant (Gemini AI when GEMINI_API_KEY is configured)
app.post('/api/assistant', async (req, res) => {
  const { question, situationMode, contextSummary, language } = req.body as {
    question?: string;
    situationMode?: string;
    contextSummary?: string;
    language?: 'es' | 'qu-chanka';
  };
  if (!question || typeof question !== 'string' || !question.trim()) {
    res.status(400).json({ error: 'La consulta es obligatoria.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      aiAvailable: false,
      error: 'El servicio de IA en línea no está configurado en este servidor. Se recomienda usar la biblioteca preventiva local.',
    });
    return;
  }

  const targetLang = language === 'qu-chanka' ? 'qu-chanka' : 'es';

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = [
      'Eres Kori, el Asistente Preventivo bilingüe de la plataforma cívica Huamanga Previene (provincia de Huamanga, Ayacucho, Perú).',
      'IDIOMA DE RESPUESTA OBLIGATORIO:',
      targetLang === 'qu-chanka'
        ? '- Responde EXCLUSIVAMENTE en Quechua chanka – Ayacucho con ortografía coherente trivocálica (a, i, u; sin eyectivas ni aspiradas cuzqueñas). Si un término técnico (ej. llave térmica, SENAMHI, INDECI, SINPAD, drenaje pluvial) no tiene traducción consensuada, conserva el término en español acompañado de una explicación simple en Quechua chanka.'
        : '- Responde en español sencillo, claro y directo.',
      '- Si no comprendes una expresión en quechua del usuario, no inventes ni fabriques una traducción: responde pidiendo amablemente que reformule con palabras más simples o use español.',
      'REGLAS ESTRICTAS DE SEGURIDAD Y CONFIABILIDAD:',
      '1. Responde únicamente con orientación preventiva verificada sobre lluvias intensas, inundaciones, aniegos, desbordes, lodo, drenajes obstruidos, preparación familiar y uso de la plataforma.',
      '2. Entiende consultas en español, quechua chanka y mensajes mixtos español + quechua.',
      '3. Si el usuario describe una emergencia activa, responde en formato muy breve (máximo 4 pasos urgentes), prioriza proteger vidas y recomienda llamar al 116 (Bomberos), 115 (INDECI), 105 (PNP) o 106 (SAMU).',
      '4. NUNCA recomiendes caminar, conducir o cruzar calles inundadas, ríos o quebradas, ni acercarse a cables o instalaciones eléctricas afectadas.',
      '5. NUNCA inventes pronósticos meteorológicos, alertas oficiales, direcciones, teléfonos ni cifras. NUNCA afirmes que una zona es segura sin datos técnicos de CENEPRED/Defensa Civil.',
      '6. NUNCA asegures que una emergencia fue reportada oficialmente si no tiene confirmación del servidor.',
      '7. Datos oficiales base verificados: Defensoría del Pueblo (20 ene 2026) señaló 8 sectores críticos por drenajes obstruidos (ENACE, Av. Javier Pérez de Cuéllar, Wari–Accopampa, Pisco Tambo, Huáscaura, Vía Libertadores, Chaquihuaycco e Isla de Huáscaura). INDECI SINPAD 261193 (evento 30 mar 2026, Rep. Comp. N.° 7042 al 11 may 2026 / pub. 17 may 2026): 3 damnificados, 1 vivienda inhabitable, 10 m de vía vecinal, 1 templo religioso, 2 locales patrimonio histórico y 1% red de agua sin servicio. Evento 22 abr 2026 en sector Andamarca.',
      '8. Si falta información importante en la consulta, incluye una pregunta aclaratoria breve en clarifyingQuestion y 2-3 opciones en clarifyingOptions.',
      '9. Devuelve siempre JSON válido siguiendo el esquema.',
    ].join('\n');

    const promptText = [
      `Idioma solicitado: ${targetLang === 'qu-chanka' ? 'Quechua chanka – Ayacucho' : 'Español'}`,
      `Modo seleccionado: ${String(situationMode || 'prevencion').slice(0, 32)}`,
      contextSummary ? `Contexto de la app: ${String(contextSummary).slice(0, 400)}` : '',
      `Consulta ciudadana: ${question.trim().slice(0, 600)}`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            urgency: { type: Type.STRING, enum: ['urgente', 'preventivo', 'educativo'] },
            summary: { type: Type.STRING },
            steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            importantNote: { type: Type.STRING },
            simpleText: { type: Type.STRING },
            clarifyingQuestion: { type: Type.STRING },
            clarifyingOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            actionTab: {
              type: Type.STRING,
              enum: ['none', 'mapa', 'reportar', 'alertas', 'estadisticas', 'directorio', 'emergencia', 'guia', 'oficial'],
            },
            actionLabel: { type: Type.STRING },
          },
          required: ['title', 'urgency', 'summary', 'steps', 'importantNote', 'simpleText'],
        },
      },
    });

    const rawText = response.text?.trim() || '{}';
    const parsed = JSON.parse(rawText) as {
      title?: string;
      urgency?: 'urgente' | 'preventivo' | 'educativo';
      summary?: string;
      steps?: string[];
      importantNote?: string;
      simpleText?: string;
      clarifyingQuestion?: string;
      clarifyingOptions?: string[];
      actionTab?: string;
      actionLabel?: string;
    };

    res.json({
      aiAvailable: true,
      answer: parsed.summary || 'Orientación preventiva generada.',
      structured: {
        title: parsed.title || 'Orientación preventiva',
        urgency: parsed.urgency || 'preventivo',
        summary: parsed.summary || '',
        steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 6) : [],
        importantNote:
          parsed.importantNote ||
          'HUAMANGA PREVIENE es una herramienta de orientación. En emergencia real llama al 116 o 115.',
        simpleText: parsed.simpleText || parsed.summary || '',
        clarifyingQuestion: parsed.clarifyingQuestion || undefined,
        clarifyingOptions: Array.isArray(parsed.clarifyingOptions)
          ? parsed.clarifyingOptions.slice(0, 4)
          : undefined,
        actionTab: parsed.actionTab && parsed.actionTab !== 'none' ? parsed.actionTab : undefined,
        actionLabel: parsed.actionLabel || undefined,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al consultar el modelo de IA.';
    res.status(502).json({
      aiAvailable: false,
      error: message,
    });
  }
});

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
]);

// Voice question transcription (Español & Quechua chanka – Ayacucho via gemini-3.5-transcribe)
app.post('/api/assistant/transcribe', async (req, res) => {
  const { audioBase64, mimeType, language } = req.body as {
    audioBase64?: string;
    mimeType?: string;
    language?: 'es' | 'qu-chanka';
  };

  if (!audioBase64 || typeof audioBase64 !== 'string' || !audioBase64.trim()) {
    res.status(400).json({ error: 'El audio grabado es obligatorio para transcribir.' });
    return;
  }

  const cleanBase64 = audioBase64.replace(/^data:audio\/[a-z0-9.+-]+(?:;[^,]*)?;base64,/i, '').trim();
  if (cleanBase64.length > 10_000_000 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
    res.status(400).json({ error: 'Formato o tamaño de audio inválido (máx. ~7 MB).' });
    return;
  }

  const baseMime = String(mimeType || 'audio/webm')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const normalizedMime = ALLOWED_AUDIO_MIMES.has(baseMime) ? baseMime : 'audio/webm';
  const targetLang = language === 'qu-chanka' ? 'qu-chanka' : 'es';

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      aiAvailable: false,
      error:
        targetLang === 'qu-chanka'
          ? 'Servidorpiqa manaraqmi kunka qillqaman tikraq (GEMINI_API_KEY) churasqachu kachkan.'
          : 'El servicio de transcripción de audio en línea no está configurado en este servidor.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const transcriptionPrompt =
      targetLang === 'qu-chanka'
        ? [
            'Transcribe accurately this spoken audio in Quechua chanka – Ayacucho (Peru).',
            'Use consistent trivocalic Chanka orthography (vowels a, i, u; without Cuzco ejective or aspirated consonants).',
            'Preserve mixed Spanish technical terms (e.g., INDECI, SENAMHI, drenaje, emergencia, sector) exactly as spoken.',
            'Output ONLY the verbatim plain-text transcription without quotation marks, labels, or explanations.',
            'If the audio has no intelligible speech, output an empty string.',
          ].join(' ')
        : [
            'Transcribe accurately this spoken audio in Peruvian Spanish (Ayacucho / Huamanga context).',
            'Output ONLY the verbatim plain-text transcription without quotation marks, labels, or explanations.',
            'If the audio has no intelligible speech, output an empty string.',
          ].join(' ');

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: normalizedMime,
              data: cleanBase64,
            },
          },
          { text: transcriptionPrompt },
        ],
      },
    });

    const transcript = (response.text || '').trim().replace(/^["«“]|["»”]$/g, '').trim();
    if (!transcript) {
      res.status(422).json({
        aiAvailable: true,
        error:
          targetLang === 'qu-chanka'
            ? 'Manam sutilla kunka uyarikunchu. Aswan hichpamanta rimay utaq makiwan qillqay.'
            : 'No se detectó voz comprensible en la grabación. Intenta hablar más cerca del micrófono.',
      });
      return;
    }

    res.json({
      aiAvailable: true,
      language: targetLang,
      transcript,
      needsUserReview: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al transcribir el audio.';
    res.status(502).json({
      aiAvailable: false,
      error: message,
    });
  }
});

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: number }).status === 'number'
      ? (err as { status: number }).status
      : 500;
  const message = err instanceof Error ? err.message : 'Error interno del servidor.';
  res.status(status).json({ error: message });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/manifest.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.json({
          id: '/',
          name: 'Huamanga Previene',
          short_name: 'Huamanga',
          description:
            'Plataforma offline-first de prevención de inundaciones, reporte ciudadano georreferenciado y emergencia en Huamanga, Ayacucho.',
          theme_color: '#00182C',
          background_color: '#FAF9FB',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          lang: 'es',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        });
      });
      app.get('/sw.js', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`
const CACHE_NAME = 'huamanga-previene-dev-v1';
self.addEventListener('install', (event) => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && url.pathname === '/api/bootstrap') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (req.mode === 'navigate' || url.pathname.endsWith('.png') || url.pathname.endsWith('.svg'))) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
`.trim());
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Huamanga Previene server running on http://${HOST}:${PORT}`);
  });
}

startServer();
