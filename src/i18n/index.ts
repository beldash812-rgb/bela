import es from './es.json';
import quChanka from './qu-chanka.json';
import { LinguisticValidationStatus, LocaleCode } from '../types';

export const LINGUISTIC_UPDATED_AT = '2026-05-18';

export const DICTIONARIES = {
  es,
  'qu-chanka': quChanka,
} as const;

export type DictionarySchema = typeof es;

export function getDictionary(locale: LocaleCode): DictionarySchema {
  return DICTIONARIES[locale] || DICTIONARIES.es;
}

export function translateKey(locale: LocaleCode, keyPath: string, fallback?: string): string {
  const dict = getDictionary(locale) as unknown as Record<string, unknown>;
  const parts = keyPath.split('.');
  let cur: unknown = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      cur = undefined;
      break;
    }
  }
  if (typeof cur === 'string') return cur;

  // Fallback to Spanish if key missing
  if (locale !== 'es') {
    let esCur: unknown = DICTIONARIES.es as unknown as Record<string, unknown>;
    for (const part of parts) {
      if (esCur && typeof esCur === 'object' && part in (esCur as Record<string, unknown>)) {
        esCur = (esCur as Record<string, unknown>)[part];
      } else {
        esCur = undefined;
        break;
      }
    }
    if (typeof esCur === 'string') return esCur;
  }

  return fallback ?? keyPath;
}

// Preserves official geographic names while displaying validated local Chanka names where applicable
export const BILINGUAL_SECTOR_LABELS: Record<
  string,
  { es: string; 'qu-chanka': string; chankaNote?: string }
> = {
  ENACE: {
    es: 'ENACE',
    'qu-chanka': 'ENACE (sector urbano)',
  },
  'Avenida Javier Pérez de Cuéllar': {
    es: 'Avenida Javier Pérez de Cuéllar',
    'qu-chanka': 'Avenida Javier Pérez de Cuéllar',
  },
  'Wari–Accopampa': {
    es: 'Wari–Accopampa',
    'qu-chanka': 'Wari–Accopampa (Aqupampa)',
    chankaNote: 'Aqupampa: pampa de arena',
  },
  'Pisco Tambo': {
    es: 'Pisco Tambo',
    'qu-chanka': 'Pisco Tambo (Pisku Tampu)',
  },
  'Huáscaura': {
    es: 'Huáscaura',
    'qu-chanka': 'Huáscaura (Waskawra)',
  },
  'Vía Libertadores': {
    es: 'Vía Libertadores',
    'qu-chanka': 'Vía Libertadores (ñan)',
  },
  Chaquihuaycco: {
    es: 'Chaquihuaycco',
    'qu-chanka': 'Chaquihuaycco (Chaki Wayqu — quebrada seca)',
    chankaNote: 'Chaki = seco, Wayqu = quebrada',
  },
  'Isla de Huáscaura': {
    es: 'Isla de Huáscaura',
    'qu-chanka': 'Isla de Huáscaura (Waskawra Isla)',
  },
};

export function formatSectorName(sector: string, locale: LocaleCode): string {
  const mapped = BILINGUAL_SECTOR_LABELS[sector];
  if (!mapped) return sector;
  return locale === 'qu-chanka' ? mapped['qu-chanka'] : mapped.es;
}

export interface TranslationAuditEntry {
  module: string;
  scope: string;
  status: LinguisticValidationStatus;
  note: string;
}

export const TRANSLATION_AUDIT_REGISTRY: TranslationAuditEntry[] = [
  {
    module: 'Navegación, Inicio, Modo Emergencia y Reportes',
    scope: 'Interfaz general, formularios, estados y acciones rápidas',
    status: 'validada_base',
    note: 'Ortografía trivocálica Quechua Chanka – Ayacucho coherente (a, i, u); términos sin consenso técnico conservan español con explicación.',
  },
  {
    module: 'Las 5 preguntas principales de Kori y glosario base',
    scope: 'Lluvia intensa, calle inundada, preparar casa, drenaje tapado y proteger familia',
    status: 'validada_base',
    note: 'Redacción natural ayacuchana orientada a acción inmediata y seguridad.',
  },
  {
    module: 'Evaluador familiar, simulador educativo y tablas estadísticas',
    scope: 'Conceptos técnicos SINAGERD, CENEPRED, INDECI, SENAMHI',
    status: 'pendiente_revision_hablante',
    note: 'Traducción base comprensible; requiere validación de terminología técnica con hablantes locales y especialistas lingüísticos de Ayacucho.',
  },
  {
    module: 'Alertas oficiales nuevas y descripciones técnicas externas',
    scope: 'Comunicados institucionales añadidos por administradores o revisores',
    status: 'pendiente_revision_hablante',
    note: 'Se muestra siempre el texto original oficial junto a la traducción marcada explícitamente hasta su revisión.',
  },
];
