import {
  ASSISTANT_KB_UPDATED_AT,
  RICH_ASSISTANT_KB,
  RichKnowledgeEntry,
} from '../data/assistantKnowledge';
import {
  AlertItem,
  AssistantMessage,
  AssistantSituationMode,
  CitizenReport,
  LocaleCode,
} from '../types';

// Normalize Spanish accents, Quechua Chanka words, and common Ayacucho/mixed ES+QU expressions
export function normalizeQuery(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    // Quechua Chanka & mixed ES-QU equivalents mapped to canonical searchable terms
    .replace(/\bsinchi para\b/g, 'sinchi para lluvia fuerte')
    .replace(/\bpara chayamun\b/g, 'para chayamun lluvia fuerte')
    .replace(/\bwakichiyman\b|\bwakichiy\b/g, 'wakichiy preparar casa')
    .replace(/\byakun?\s+wasiman\b/g, 'yakun wasiman entrando agua')
    .replace(/\bwasiyman\s+yaku\b/g, 'wasiyman yaku entrando agua')
    .replace(/\bwasita\b|\bwasiyta\b/g, 'wasiyta preparar casa')
    .replace(/\byaku\s+purinan\b/g, 'yaku purinan drenaje obstruido')
    .replace(/\bwichqasqa\b|\bwischqasqa\b/g, 'wichqasqa drenaje obstruido')
    .replace(/\blluqlla\b|\bwayqu\b|\bwayco\b|\bguayco\b|\bhuayco\b/g, 'lluqlla quebrada')
    .replace(/\bturu\b|\bmitu\b/g, 'turu lodo')
    .replace(/\baylluy?\b|\baylluyta\b/g, 'ayllu familia')
    .replace(/\bwawa(kuna|s)?\b|\bguagua(s)?\b/g, 'wawa nino')
    .replace(/\babuelito(s)?\b|\banciano(s)?\b|\bkuraq(kuna|kunata)?\b/g, 'adulto mayor')
    .replace(/\ballqu\b|\buywa(kuna|kunata)?\b|\bperrito(s)?\b/g, 'mascota')
    .replace(/\bwillakuy\b|\bwillakusaq\b|\bwillakuyman\b/g, 'willakuy reportar')
    .replace(/\bimayna\b|\bimatam\b/g, 'que hacer')
    .replace(/\bllubia(s)?\b|\byubia(s)?\b|\byuvia(s)?\b/g, 'lluvia')
    .replace(/\baguacero\b/g, 'lluvia fuerte')
    .replace(/\binundasion(es)?\b|\binundazion\b/g, 'inundacion')
    .replace(/\banyego\b/g, 'aniego')
    .replace(/\bdrenage(s)?\b|\bdreanje(s)?\b/g, 'drenaje')
    .replace(/\balkantarilla(s)?\b|\balcantariya(s)?\b/g, 'alcantarilla')
    .replace(/\bwamanga\b/g, 'huamanga')
    .replace(/\benase\b/g, 'enace')
    .replace(/\bacopampa\b/g, 'accopampa')
    .replace(/\bchaquihuayco\b/g, 'chaquihuaycco')
    .replace(/\bsenami\b/g, 'senamhi')
    .replace(/\bindesi\b/g, 'indeci')
    .replace(/\bkable(s)?\b/g, 'cable')
    .replace(/\belectrisidad\b/g, 'electrico')
    .replace(/\s+/g, ' ')
    .trim();
}

export const normalizeSpanishQuery = normalizeQuery;

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

function tokenMatches(queryTokens: string[], normalizedQuery: string, keyword: string): number {
  const normKw = normalizeQuery(keyword);
  if (!normKw) return 0;
  if (normalizedQuery.includes(normKw)) return normKw.includes(' ') ? 4 : 3;
  const kwTokens = normKw.split(' ');
  let fuzzyHits = 0;
  for (const kt of kwTokens) {
    if (kt.length < 4) continue;
    for (const qt of queryTokens) {
      if (qt.length < 4) continue;
      if (qt === kt || levenshtein(qt, kt) <= 1) {
        fuzzyHits++;
        break;
      }
    }
  }
  return fuzzyHits >= kwTokens.length ? 2 : fuzzyHits > 0 ? 1 : 0;
}

export function detectActiveEmergency(normalized: string): boolean {
  const urgentTriggers = [
    'entrando agua',
    'entra agua',
    'inundando',
    'inundado',
    'se desbordo',
    'desbordando',
    'cable caido',
    'chispas',
    'electrocut',
    'atrapad',
    'auxilio',
    'socorro',
    'urgente',
    'derrumb',
    'sinchi para',
    'yakun wasiman',
    'wasiyman yaku',
    'lluqlla',
  ];
  return urgentTriggers.some((t) => normalized.includes(t));
}

function looksLikeQuechua(raw: string): boolean {
  const low = raw.toLowerCase();
  const markers = [
    'imatam',
    'imayna',
    'sinchi',
    'para',
    'yaku',
    'wasi',
    'wichqasqa',
    'turu',
    'lluqlla',
    'ayllu',
    'wawa',
    'kuraq',
    'maypi',
    'kaptin',
    'rurasaq',
    'yanapay',
    'qaway',
    'willakuy',
    'chay',
    'kay',
    'ñuqa',
    'nuqa',
  ];
  return markers.some((m) => low.includes(m));
}

export interface LocalAssistantContext {
  situationMode: AssistantSituationMode;
  isOnline: boolean;
  alerts: AlertItem[];
  citizenReports: CitizenReport[];
  locale?: LocaleCode;
}

function formatEntryForLocale(
  entry: RichKnowledgeEntry,
  locale: LocaleCode,
  isClarifyingPrompt = false
): AssistantMessage {
  const isQu = locale === 'qu-chanka';
  const nowIso = new Date().toISOString();
  const steps = isQu ? entry.stepsQu : entry.steps;
  const trimmedSteps = entry.urgency === 'urgente' ? steps.slice(0, 4) : steps;

  return {
    id: `loc-${Date.now()}`,
    isUser: false,
    language: locale,
    mode: 'offline',
    situationMode: entry.situationMode,
    urgency: entry.urgency,
    validationStatus: entry.validationStatus,
    title: isQu ? entry.titleQu : entry.title,
    text: isQu ? entry.summaryQu : entry.summary,
    steps: trimmedSteps,
    importantNote: isQu ? entry.importantNoteQu : entry.importantNote,
    simpleText: isQu ? entry.simpleTextQu : entry.simpleText,
    clarifyingQuestion: isClarifyingPrompt
      ? isQu
        ? '¿Kunanpacha sasachakuymantachu tapukuchkanki utaq para ñawpaqta wakichikuymantachu?'
        : '¿Necesitas orientación para una emergencia que ocurre ahora mismo o prevención?'
      : undefined,
    clarifyingOptions: isClarifyingPrompt
      ? isQu
        ? [
            'Wasiman yaku yaykumuchkan',
            'Callepi drenaje wichqasqa kachkan',
            'Wasiyta paramanta wakichiyta munani',
          ]
        : [
            'Ocurre ahora mismo en mi vivienda',
            'Es un drenaje obstruido en mi cuadra',
            'Quiero prepararme antes de lluvias',
          ]
      : undefined,
    sourceLabel: `${isQu ? entry.sourceLabelQu : entry.sourceLabel} · ${
      isQu ? 'Waqaychasqa willakuy' : 'Información guardada'
    }`,
    updatedAt: entry.updatedAt,
    actionTab: entry.actionTab,
    actionLabel: isQu ? entry.actionLabelQu || entry.actionLabel : entry.actionLabel,
    timestamp: nowIso,
  };
}

export function buildLocalAssistantReply(
  rawQuestion: string,
  ctx: LocalAssistantContext
): AssistantMessage {
  const locale: LocaleCode = ctx.locale || (looksLikeQuechua(rawQuestion) ? 'qu-chanka' : 'es');
  const isQu = locale === 'qu-chanka';
  const normalized = normalizeQuery(rawQuestion);
  const queryTokens = normalized.split(' ').filter(Boolean);
  const isUrgent = detectActiveEmergency(normalized) || ctx.situationMode === 'durante';
  const nowIso = new Date().toISOString();

  // Weather / live alerts honesty check
  if (
    normalized.includes('va a llover') ||
    normalized.includes('llovera') ||
    normalized.includes('pronostico') ||
    normalized.includes('alerta vigente') ||
    normalized.includes('paramunqachu') ||
    normalized.includes('paqarin paranqa')
  ) {
    const activeAlerts = ctx.alerts.filter((a) => new Date(a.expiresAt).getTime() >= Date.now());
    return {
      id: `loc-${Date.now()}`,
      isUser: false,
      language: locale,
      mode: 'offline',
      situationMode: ctx.situationMode,
      urgency: 'educativo',
      validationStatus: 'validada_base',
      title: isQu
        ? 'SENAMHIpa qapariynin hinaspa para watuy'
        : 'Consulta de alertas y pronóstico meteorológico',
      text: isQu
        ? ctx.isOnline
          ? `Kay app ukhupiqa ${activeAlerts.length} qapariy waqaychasqam kachkan, ichaqa manam SENAMHI APIwan kikillanmanta tinkisqachu.`
          : `Mana internetniyuqmi kachkanki; manam musuq willakuykunata qawayta atikunchu. Dispositivopi ${activeAlerts.length} qapariy waqaychasqa.`
        : ctx.isOnline
        ? `Actualmente hay ${activeAlerts.length} registro(s) vigentes en el Centro de Alertas local, pero esta plataforma no cuenta con API automática de pronóstico climático del SENAMHI.`
        : `Estás sin conexión y no es posible comprobar nuevas alertas ni pronósticos en tiempo real. Últimos registros guardados en el dispositivo: ${activeAlerts.length} aviso(s).`,
      steps: isQu
        ? [
            'Qapariykuna nisqapi kamachikuqkunapa waqaychasqa qillqanta qaway.',
            'Internet kaptinqa senamhi.gob.pe portalninpi chiqapchay.',
            'Ama yanqa willakuykunata mastariychu.',
          ]
        : [
            'Revisa el Centro de Alertas de la app para ver los comunicados guardados con entidad, número y vigencia.',
            'Cuando tengas conexión, confirma el aviso vigente directamente en senamhi.gob.pe.',
            'No difundas predicciones ni cadenas sin documento oficial.',
          ],
      importantNote: isQu
        ? 'Kay appqa manam parata watunchu nitaq yanqa qapariykunata paqarichinchu.'
        : 'Esta aplicación no predice el clima ni inventa alertas meteorológicas.',
      simpleText: isQu
        ? 'Manam paqarin paranqachu icha manachu niyta atinichu. Internet kaptinqa senamhi.gob.pe nisqapi qaway.'
        : 'No puedo predecir si va a llover ni ver avisos en vivo sin API del SENAMHI. Revisa el Centro de Alertas o senamhi.gob.pe.',
      sourceLabel: isQu ? 'Qapariykuna / SENAMHI' : 'Centro de Alertas local / SENAMHI',
      updatedAt: ASSISTANT_KB_UPDATED_AT,
      actionTab: 'alertas',
      actionLabel: isQu ? 'Qapariykunaman riy' : 'Ir a Centro de Alertas',
      timestamp: nowIso,
    };
  }

  // Citizen report delivery verification check
  if (
    (normalized.includes('mi reporte') || normalized.includes('ya llego') || normalized.includes('chayarunchu')) &&
    (normalized.includes('report') || normalized.includes('willakuy'))
  ) {
    const confirmed = ctx.citizenReports.filter((r) => r.syncState === 'Recibido por servidor').length;
    const pending = ctx.citizenReports.filter((r) => r.syncState !== 'Recibido por servidor').length;
    return {
      id: `loc-${Date.now()}`,
      isUser: false,
      language: locale,
      mode: 'offline',
      situationMode: ctx.situationMode,
      urgency: 'preventivo',
      validationStatus: 'validada_base',
      title: isQu ? 'Willakuyniykikunapa kaynin' : 'Estado real de tus reportes en este dispositivo',
      text: isQu
        ? `${confirmed} willakuymi "Servidor chaskirunña" nirqaña; ${pending} willakuymi apachinapaq suyachkan.`
        : `Tienes ${confirmed} reporte(s) con confirmación "Recibido por servidor" y ${pending} reporte(s) pendientes en cola local.`,
      steps: isQu
        ? [
            '"Servidor chaskirunña" niqkunallam servidorpiña kachkanku.',
            'Utqaylla peligro kaptinqa amapuni suyankichu: 116 (Bomberos) utaq 115 (INDECI) qayay.',
          ]
        : [
            'Solo los reportes marcados como "Recibido por servidor" cuentan con confirmación del backend.',
            'Ante peligro inmediato llama directo al 116 (Bomberos) o 115 (INDECI).',
          ],
      importantNote: isQu
        ? 'Kaypi waqaychasqaqa manaraq internetwan apachisqachu.'
        : 'Un reporte guardado localmente no garantiza recepción oficial sin sincronización confirmada.',
      simpleText: isQu
        ? `${confirmed} willakuy apachisqaña, ${pending} suyachkanraq. Utqaylla kaptinqa 116 qayay.`
        : `Hay ${confirmed} reportes confirmados y ${pending} pendientes. Si es urgente, llama al 116 o 115.`,
      sourceLabel: 'IndexedDB local',
      updatedAt: ASSISTANT_KB_UPDATED_AT,
      actionTab: 'reportar',
      actionLabel: isQu ? 'Willakuyniykunata qaway' : 'Revisar mis reportes',
      timestamp: nowIso,
    };
  }

  // Score knowledge base entries strictly by keywords (do not add mode bonus when zero keywords match)
  let bestEntry: RichKnowledgeEntry | null = null;
  let bestScore = 0;

  for (const entry of RICH_ASSISTANT_KB) {
    let keywordScore = 0;
    for (const kw of entry.keywords) {
      keywordScore += tokenMatches(queryTokens, normalized, kw);
    }
    if (keywordScore === 0) continue;
    let totalScore = keywordScore;
    if (entry.situationMode === ctx.situationMode) totalScore += 1;
    if (detectActiveEmergency(normalized) && entry.urgency === 'urgente') totalScore += 2;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestEntry = entry;
    }
  }

  // Strict non-fabrication rule when Quechua or unknown expression has zero keyword matches
  if (bestScore === 0 || !bestEntry) {
    return {
      id: `loc-${Date.now()}`,
      isUser: false,
      language: locale,
      mode: 'offline',
      situationMode: ctx.situationMode,
      urgency: isUrgent ? 'urgente' : 'educativo',
      validationStatus: 'validada_base',
      title: isQu
        ? 'Manam kay tapukuyta allinta hapinichu (ama pantanapaq)'
        : 'Necesito un poco más de detalle para responder sin inventar',
      text: isQu
        ? 'Manam yanqa tikrayta ruraymanchu mana allinta entiendespayqa. Ama hina kaspa huk rimaykunawan tapuway, urapi tapukuykunata akllay utaq Español simiman tikray.'
        : 'No encontré una coincidencia exacta en la biblioteca preventiva. Por seguridad no invento respuestas: elige una opción rápida o reformula con palabras más simples.',
      steps: isQu
        ? [
            'Chay tapukuyniykita huk simikunawan qillqay (ej: sinchi para, wasi, drenaje wichqasqa, ayllu).',
            'Utqaylla peligro kaptinqa 116 (Bomberos), 115 (INDECI), 105 (PNP) utaq 106 (SAMU) qayay.',
          ]
        : [
            'Elige una opción abajo o describe si es lluvia intensa, calle inundada, drenaje tapado o preparación familiar.',
            'En peligro inmediato llama al 116 (Bomberos), 115 (INDECI), 105 (PNP) o 106 (SAMU).',
          ],
      importantNote: isQu
        ? 'Mana allinta entiendespaqa manam yanqa yuyaychayta quychikmanchu.'
        : 'Para emergencias activas prioriza tu seguridad personal y llama al 116 o 115.',
      simpleText: isQu
        ? 'Ama hina kaspa aswan sutilla rimaykunawan tapuway utaq Españolta akllay. Utqaylla kaptinqa 116 qayay.'
        : 'Reformula con palabras más simples o elige una opción rápida. En emergencia llama al 116.',
      clarifyingQuestion: isQu
        ? '¿Mayqin tapukuytam munanki?'
        : '¿Cuál de estas situaciones describe mejor tu consulta?',
      clarifyingOptions: isQu
        ? [
            '¿Imatam rurasaq sinchi para kaptinqa?',
            '¿Imatam rurasaq calle yakuwan huntasqa kaptinqa?',
            '¿Imaynatam wasiyta paramanta wakichiyman?',
            '¿Imaynatam wichqasqa drenajeta willakuyman?',
            '¿Imaynatam aylluyta waqaychasaq?',
          ]
        : [
            '¿Qué hacer si llueve muy fuerte?',
            '¿Qué hacer si hay una calle inundada?',
            '¿Cómo preparar mi casa ante lluvias?',
            '¿Cómo reportar un drenaje tapado?',
            '¿Cómo proteger a mi familia?',
          ],
      sourceLabel: isQu ? 'Huamanga Previene yachay' : 'Biblioteca preventiva local',
      updatedAt: ASSISTANT_KB_UPDATED_AT,
      timestamp: nowIso,
    };
  }

  // Short/ambiguous hit -> include helpful follow-up prompt
  const isShort = queryTokens.length <= 2 && bestScore < 4;
  return formatEntryForLocale(bestEntry, locale, isShort);
}
