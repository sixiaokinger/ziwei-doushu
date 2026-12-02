import { decompress } from 'fzstd';
import type { ZiweiChart } from '../ziwei/types';
import type { TopicKey } from '../ziwei/db-analysis';

export const INTERP_TOPICS: TopicKey[] = ['overview','personality','love','career','wealth','health','family','children','move','friends','home','spirit','parents'];
export type Interpretation = Record<TopicKey, string>;
type Shard = { v: number; dims: TopicKey[]; keys0: string; n: number; paras: string[]; texts: number[][]; charts: number[] };

/** birthInfo is the engine's effective date/time, never origInput. */
export function interpKeyFor(chart: Pick<ZiweiChart, 'birthInfo'>) {
  const { year, month, day, hour, gender } = chart.birthInfo;
  if (!Number.isInteger(year) || year < 1950 || year > 2026 || !Number.isInteger(hour) || hour < 0 || hour > 11 || !['male', 'female'].includes(gender)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (!Number.isInteger(month) || !Number.isInteger(day) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  const index = (date.getTime() - Date.UTC(year, 0, 1)) / 86400000 * 24 + hour * 2 + (gender === 'female' ? 1 : 0);
  return { year, index, key: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}-${hour}-${gender}` };
}

const cache = new Map<number, Shard>();
const pending = new Map<number, Promise<Shard>>();
async function loadYear(year: number): Promise<Shard> {
  const hit = cache.get(year);
  if (hit) { cache.delete(year); cache.set(year, hit); return hit; }
  let request = pending.get(year);
  if (!request) {
    request = (async () => {
      const response = await fetch(`/interp-v4/${year}.json.zst`);
      if (!response.ok) throw new Error(`Interpretation shard ${year}: HTTP ${response.status}`);
      const shard = JSON.parse(new TextDecoder().decode(decompress(new Uint8Array(await response.arrayBuffer())))) as Shard;
      const expected = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000 * 24;
      if (shard.v !== 1 || shard.keys0 !== `${year}-01-01-0-male` || shard.n !== expected || shard.dims?.join() !== INTERP_TOPICS.join() || shard.charts?.length !== expected * 13 || !Array.isArray(shard.paras) || !Array.isArray(shard.texts)) throw new Error('Invalid interpretation shard');
      cache.set(year, shard);
      while (cache.size > 2) cache.delete(cache.keys().next().value!);
      return shard;
    })();
    pending.set(year, request);
  }
  try { return await request; } finally { pending.delete(year); }
}

/** null means unsupported date; network/corrupt/missing shard errors reject for retry UI. */
export async function loadInterpretation(chart: Pick<ZiweiChart, 'birthInfo'>): Promise<Interpretation | null> {
  const key = interpKeyFor(chart);
  if (!key) return null;
  const shard = await loadYear(key.year);
  const result = {} as Interpretation;
  INTERP_TOPICS.forEach((topic, i) => {
    const ids = shard.texts[shard.charts[key.index * 13 + i]];
    if (!Array.isArray(ids)) throw new Error('Invalid interpretation text');
    result[topic] = ids.map(id => {
      if (!Number.isInteger(id) || typeof shard.paras[id] !== 'string') throw new Error('Invalid interpretation paragraph');
      return shard.paras[id];
    }).join('\n\n');
  });
  return result;
}
