import {
  AlertItem,
  AppNotification,
  AssistantMessage,
  CitizenReport,
  FamilyPlan,
  HelpContact,
  OfflineResourceItem,
  OfficialDoc,
} from '../types';

const DB_NAME = 'huamanga_previene_db';
const DB_VERSION = 3;

export function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function openHPDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains('reports')) {
        db.createObjectStore('reports', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('offline_bundle')) {
        db.createObjectStore('offline_bundle', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('resource_status')) {
        db.createObjectStore('resource_status', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('notifications')) {
        db.createObjectStore('notifications', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('assistant_history')) {
        db.createObjectStore('assistant_history', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('assistant_state')) {
        db.createObjectStore('assistant_state', { keyPath: 'key' });
      }
    };
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
    req.onerror = (e) => reject((e.target as IDBOpenDBRequest).error);
  });
}

export async function getAllReportsFromIDB(): Promise<CitizenReport[]> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('reports', 'readonly');
      const req = tx.objectStore('reports').getAll();
      req.onsuccess = () => resolve((req.result as CitizenReport[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return safeRead<CitizenReport[]>('hp_reports', []);
  }
}

export async function putReportToIDB(report: CitizenReport): Promise<boolean> {
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('reports', 'readwrite');
      tx.objectStore('reports').put(report);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteReportFromIDB(id: string): Promise<boolean> {
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('reports', 'readwrite');
      tx.objectStore('reports').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

export interface OfflineBundlePayload {
  key: string;
  downloadedAt: string;
  sectors: string[];
  officialDocs: OfficialDoc[];
  alerts: AlertItem[];
  contacts: HelpContact[];
  guide: {
    antes: string[];
    durante: string[];
    despues: string[];
  };
}

export async function saveBundleToIDB(payload: OfflineBundlePayload): Promise<number> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  const db = await openHPDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('offline_bundle', 'readwrite');
    tx.objectStore('offline_bundle').put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return bytes;
}

export async function getBundleFromIDB(): Promise<OfflineBundlePayload | null> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('offline_bundle', 'readonly');
      const req = tx.objectStore('offline_bundle').get('emergency_pack_v2');
      req.onsuccess = () => resolve((req.result as OfflineBundlePayload) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveResourceStatusToIDB(items: OfflineResourceItem[]): Promise<void> {
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('resource_status', 'readwrite');
      tx.objectStore('resource_status').put({ key: 'resources', items });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    safeWrite('hp_resource_status', items);
  }
}

export async function getResourceStatusFromIDB(): Promise<OfflineResourceItem[] | null> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('resource_status', 'readonly');
      const req = tx.objectStore('resource_status').get('resources');
      req.onsuccess = () => {
        const res = req.result as { key: string; items: OfflineResourceItem[] } | undefined;
        resolve(res?.items || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return safeRead<OfflineResourceItem[] | null>('hp_resource_status', null);
  }
}

export async function saveNotificationsToIDB(items: AppNotification[]): Promise<void> {
  try {
    const db = await openHPDatabase();
    const tx = db.transaction('notifications', 'readwrite');
    const store = tx.objectStore('notifications');
    store.clear();
    items.slice(0, 40).forEach((item) => store.put(item));
  } catch {
    safeWrite('hp_notifications', items.slice(0, 40));
  }
}

export async function getNotificationsFromIDB(): Promise<AppNotification[]> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('notifications', 'readonly');
      const req = tx.objectStore('notifications').getAll();
      req.onsuccess = () => {
        const list = (req.result as AppNotification[]) || [];
        resolve(list.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return safeRead<AppNotification[]>('hp_notifications', []);
  }
}

// Slippy map tile coordinates converter for Huamanga (-13.1631, -74.2236)
function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

export const MAP_TILE_CACHE_NAME = 'huamanga-map-tiles-v1';

export async function downloadHuamangaMapTiles(): Promise<{
  storedCount: number;
  totalAttempted: number;
  bytes: number;
}> {
  if (!('caches' in window)) {
    throw new Error('Cache Storage no soportado en este navegador.');
  }
  const cache = await caches.open(MAP_TILE_CACHE_NAME);
  const urls: string[] = [];
  // Zoom 13 and 14 grid centered around Plaza Mayor de Huamanga
  for (const zoom of [13, 14]) {
    const center = latLngToTile(-13.1631, -74.2236, zoom);
    const radius = zoom === 13 ? 1 : 2;
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        urls.push(`https://tile.openstreetmap.org/${zoom}/${center.x + dx}/${center.y + dy}.png`);
      }
    }
  }

  let storedCount = 0;
  let bytes = 0;
  for (const url of urls) {
    try {
      const response = await fetch(url, { mode: 'cors' });
      if (response.ok) {
        const clone = response.clone();
        const buf = await clone.arrayBuffer();
        bytes += buf.byteLength;
        await cache.put(url, response);
        storedCount++;
      }
    } catch {
      // Continue attempting remaining tiles; we check storedCount below
    }
  }

  if (storedCount === 0) {
    throw new Error('No se pudieron descargar teselas cartográficas. Verifica tu conexión a internet.');
  }

  return { storedCount, totalAttempted: urls.length, bytes };
}

export async function getCachedMapTilesCount(): Promise<number> {
  if (!('caches' in window)) return 0;
  try {
    const cache = await caches.open(MAP_TILE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

// Persistent Assistant Consultation History & Tools State
export async function saveAssistantHistoryToIDB(messages: AssistantMessage[]): Promise<void> {
  const sliced = messages.slice(-80);
  safeWrite('hp_assistant_history', sliced);
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('assistant_history', 'readwrite');
      const store = tx.objectStore('assistant_history');
      store.clear();
      sliced.forEach((msg, idx) => store.put({ ...msg, orderIdx: idx }));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback already saved in localStorage
  }
}

export async function getAssistantHistoryFromIDB(): Promise<AssistantMessage[]> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('assistant_history', 'readonly');
      const req = tx.objectStore('assistant_history').getAll();
      req.onsuccess = () => {
        const list = ((req.result as Array<AssistantMessage & { orderIdx?: number }>) || []).sort(
          (a, b) => (a.orderIdx ?? 0) - (b.orderIdx ?? 0)
        );
        resolve(list.length > 0 ? list : safeRead<AssistantMessage[]>('hp_assistant_history', []));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return safeRead<AssistantMessage[]>('hp_assistant_history', []);
  }
}

export async function clearAssistantHistoryInIDB(): Promise<void> {
  safeWrite('hp_assistant_history', []);
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('assistant_history', 'readwrite');
      tx.objectStore('assistant_history').clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB errors
  }
}

export async function saveAssistantToolState<T>(key: string, value: T): Promise<void> {
  safeWrite(`hp_assistant_${key}`, value);
  try {
    const db = await openHPDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('assistant_state', 'readwrite');
      tx.objectStore('assistant_state').put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Mirror already written to localStorage
  }
}

export async function getAssistantToolState<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await openHPDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('assistant_state', 'readonly');
      const req = tx.objectStore('assistant_state').get(key);
      req.onsuccess = () => {
        const res = req.result as { key: string; value: T } | undefined;
        resolve(res ? res.value : safeRead<T>(`hp_assistant_${key}`, fallback));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return safeRead<T>(`hp_assistant_${key}`, fallback);
  }
}

export const DEFAULT_FAMILY_PLAN: FamilyPlan = {
  trustedContacts: [],
  meetingPointPrimary: '',
  meetingPointBackup: '',
  safeZoneNote: '',
  vulnerableCareNote: '',
  updatedAt: '',
};

