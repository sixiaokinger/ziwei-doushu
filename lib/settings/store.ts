import { SCHOOL_DEFAULT_CONFIG, SCHOOL_OPTIONS, type SchoolConfig } from '../ziwei/school-config';
import { DEFAULT_DEEPSEEK_MODEL, migrateDeepSeekModel } from '../ai/models';
export interface AppSettings {
  schemaVersion: 1;
  ai: { apiKey: string; baseUrl: string; model: string; historyLimit: number };
  chart: SchoolConfig;
  appearance: { theme: 'light' | 'dark' | 'system' };
}
export const SETTINGS_KEY = 'ziwei-settings';
export const SETTINGS_EVENT = 'ziwei-settings-changed';
export const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 1,
  ai: {
    apiKey: '',
    baseUrl: 'https://api.deepseek.com',
    model: DEFAULT_DEEPSEEK_MODEL,
    historyLimit: 20,
  },
  chart: { ...SCHOOL_DEFAULT_CONFIG },
  appearance: { theme: 'light' },
};
export function normalizeSettings(value: unknown): AppSettings {
  const result = structuredClone(DEFAULT_SETTINGS);
  if (!value || typeof value !== 'object') return result;
  const v = value as Partial<AppSettings>;
  if (v.schemaVersion !== undefined && v.schemaVersion !== 1) return result;
  for (const key of ['apiKey', 'baseUrl', 'model'] as const) {
    if (typeof v.ai?.[key] === 'string') result.ai[key] = v.ai[key];
  }
  result.ai.model = migrateDeepSeekModel(result.ai.baseUrl, result.ai.model);
  if (Number.isInteger(v.ai?.historyLimit) && v.ai!.historyLimit >= 0 && v.ai!.historyLimit <= 1000)
    result.ai.historyLimit = v.ai!.historyLimit;
  for (const key of Object.keys(SCHOOL_OPTIONS) as (keyof SchoolConfig)[]) {
    const candidate = v.chart?.[key];
    if (SCHOOL_OPTIONS[key].some((o) => o.value === candidate))
      Object.assign(result.chart, { [key]: candidate });
  }
  if (v.chart?.brightnessSchool === 'QS') result.chart.brightnessSchool = 'default';
  if (['light', 'dark', 'system'].includes(v.appearance?.theme ?? ''))
    result.appearance.theme = v.appearance!.theme;
  return result;
}
export function loadSettings(storage?: Pick<Storage, 'getItem'>): AppSettings {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    return normalizeSettings(JSON.parse(target?.getItem(SETTINGS_KEY) ?? 'null'));
  } catch {
    return normalizeSettings(null);
  }
}
export function saveSettings(value: AppSettings, storage?: Pick<Storage, 'setItem'>): AppSettings {
  const next = normalizeSettings(value);
  const target = storage ?? window.localStorage;
  target.setItem(SETTINGS_KEY, JSON.stringify(next));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SETTINGS_EVENT));
  return next;
}
export function subscribeSettings(update: () => void) {
  const storage = (e: StorageEvent) => {
    if (e.key === SETTINGS_KEY || e.key === null) update();
  };
  window.addEventListener(SETTINGS_EVENT, update);
  window.addEventListener('storage', storage);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, update);
    window.removeEventListener('storage', storage);
  };
}
