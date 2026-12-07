export type LocaleCode = 'es' | 'qu-chanka';

export type LinguisticValidationStatus = 'validada_base' | 'pendiente_revision_hablante';

export type TabId =
  | 'inicio'
  | 'mapa'
  | 'reportar'
  | 'estadisticas'
  | 'oficial'
  | 'alertas'
  | 'directorio'
  | 'admin'
  | 'offline'
  | 'emergencia'
  | 'guia'
  | 'asistente'
  | 'diagnostico';

export type IncidentType =
  | 'aniego'
  | 'drenaje'
  | 'desborde'
  | 'lluvia'
  | 'lodo'
  | 'otro';

export type ReportStatus = 'Pendiente' | 'En revisión' | 'Verificado' | 'Atendido';

export type SyncState =
  | 'Guardado localmente'
  | 'Pendiente de envío'
  | 'Enviando'
  | 'Recibido por servidor';

export type PhotoValidationStatus = 'Sin foto' | 'Pendiente' | 'Validada' | 'Rechazada';

export interface GpsCoords {
  lat: string;
  lng: string;
}

export interface CitizenReport {
  id: string;
  type: IncidentType;
  datetime: string;
  zone: string;
  desc: string;
  notes?: string;
  reportLanguage?: LocaleCode;
  reviewerTranslation?: string;
  reviewerTranslationLang?: LocaleCode;
  reviewerTranslationReviewed?: boolean;
  coords: GpsCoords | null;
  locationSource?: 'gps' | 'manual';
  hasPhoto: boolean;
  photoData: string | null;
  photoStatus?: PhotoValidationStatus;
  status: ReportStatus;
  syncState: SyncState;
  updatedAt?: string;
}

export interface OfficialDoc {
  id: string;
  title: string;
  institution: string;
  date: string;
  description: string;
  url: string;
}

export interface OfficialMapPoint {
  id: string;
  kind: 'oficial';
  type: 'oficial';
  title: string;
  zone: string;
  date: string;
  lat: number;
  lng: number;
  desc: string;
}

export type DangerLevel = 'Informativo' | 'Moderado' | 'Alto' | 'Muy Alto';

export interface AlertItem {
  id: string;
  entity: string;
  communiqueNumber: string;
  publishedDate: string;
  publishedTime: string;
  expiresAt: string;
  geographicScope: string;
  dangerLevel: DangerLevel;
  description: string;
  translatedDescription?: string;
  translationReviewed?: boolean;
  source: string;
  sourceUrl?: string;
  verificationStatus: 'Verificado' | 'No verificado sin API' | 'Aviso interno administrativo';
  isInternal: boolean;
}

export interface HelpContact {
  id: string;
  institution: string;
  phone: string;
  role: string;
  schedule: string;
  source: string;
  lastVerified: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: 'alerta' | 'reporte' | 'sincronizacion' | 'sistema';
  timestamp: string;
  read: boolean;
}

export type ResourceDownloadStatus = 'pending' | 'downloading' | 'stored' | 'error';

export interface OfflineResourceItem {
  key:
    | 'app_shell'
    | 'icons_assets'
    | 'guides'
    | 'huamanga_sectors'
    | 'map_tiles'
    | 'official_stats'
    | 'help_directory';
  label: string;
  description: string;
  status: ResourceDownloadStatus;
  bytes: number;
  updatedAt?: string;
  errorMsg?: string;
  detail?: string;
}

export interface OfflineReadyState {
  ready: boolean;
  at: string;
  bytes: number;
}

export type AdminRole = 'admin' | 'revisor';

export type AssistantSituationMode = 'prevencion' | 'durante' | 'despues' | 'aprendizaje';

export interface AssistantMessage {
  id: string;
  text: string;
  isUser: boolean;
  language?: LocaleCode;
  mode?: 'offline' | 'ai';
  situationMode?: AssistantSituationMode;
  title?: string;
  urgency?: 'urgente' | 'preventivo' | 'educativo';
  steps?: string[];
  importantNote?: string;
  simpleText?: string;
  clarifyingQuestion?: string;
  clarifyingOptions?: string[];
  sourceLabel?: string;
  updatedAt?: string;
  validationStatus?: LinguisticValidationStatus;
  actionTab?: TabId;
  actionLabel?: string;
  timestamp?: string;
}

export interface FamilyContactPerson {
  id: string;
  name: string;
  relation: string;
  phone: string;
}

export interface FamilyPlan {
  trustedContacts: FamilyContactPerson[];
  meetingPointPrimary: string;
  meetingPointBackup: string;
  safeZoneNote: string;
  vulnerableCareNote: string;
  updatedAt: string;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  definition: string;
  exampleHuamanga: string;
  category: 'fenomeno' | 'gestion' | 'infraestructura';
}

export interface SimulatorOption {
  id: string;
  label: string;
  isSafe: boolean;
  feedback: string;
}

export interface SimulatorScenario {
  id: string;
  title: string;
  context: string;
  situationMode: AssistantSituationMode;
  options: SimulatorOption[];
  takeaway: string;
}

export interface OfficialFeedStatus {
  id: string;
  institution: string;
  scope: string;
  apiStatus: 'Pendiente de integración API institucional';
  lastLocalUpdate: string;
  portalUrl: string;
  note: string;
}
