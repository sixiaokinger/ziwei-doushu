import index from './reference-index.json';
import type { Reference } from './types';
import type { ZiweiChart } from '../ziwei/types';
import { detectPatterns } from '../ziwei/patterns';
import { getSanFangSiZheng } from '../view/chart';
export function retrieve(
  question: string,
  chart: ZiweiChart,
  selected = chart.mingGongBranch,
  budget = 6000,
  limit = 8,
): Reference[] {
  if (limit <= 0 || budget <= 0) return [];
  const themes: [RegExp, string][] = [
    [/事业|工作/, '官禄'],
    [/婚|感情|配偶/, '夫妻'],
    [/财|钱/, '财帛'],
    [/健康|身体/, '疾厄'],
  ];
  const names = themes.filter(([r]) => r.test(question)).map(([, n]) => n);
  const anchors = chart.palaces
    .filter((p) => names.some((n) => p.name.includes(n)))
    .map((p) => p.branch);
  const related = new Set((anchors.length ? anchors : [selected]).flatMap(getSanFangSiZheng));
  const terms = chart.palaces
    .filter((p) => related.has(p.branch))
    .flatMap((p) => [
      p.name,
      ...p.stars.map((s) => s.name),
      ...p.stars.filter((s) => s.siHua).map((s) => `化${s.siHua}`),
    ]);
  const patterns = detectPatterns(chart).map((p) => p.name);
  const grams = [
    ...new Set(
      question
        .match(/[\u4e00-\u9fff]{2,}/g)
        ?.flatMap((t) => Array.from({ length: t.length - 1 }, (_, i) => t.slice(i, i + 2))) ?? [],
    ),
  ];
  const scored = (index as Reference[])
    .map((r) => ({
      r,
      score:
        r.tags.reduce((s, t) => s + (question.includes(t) ? 12 : terms.includes(t) ? 2 : 0), 0) +
        grams.filter((t) => r.text.includes(t)).length * 3 +
        patterns.filter((t) => r.text.includes(t)).length * 5,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.r.id.localeCompare(b.r.id));
  const result: Reference[] = [];
  let size = 0;
  for (const { r } of scored) {
    const length = referenceText(r).length;
    if (size + length > budget) continue;
    result.push(r);
    size += length;
    if (result.length >= limit) break;
  }
  return result;
}
export const referenceText = (r: Reference) => `[${r.id}] ${r.source}\n${r.text}\n`;
export function checkCitations(answer: string, refs: Reference[]): string[] {
  const ids = [...answer.matchAll(/\[(R\d+)\]/g)].map((m) => m[1]);
  const unknown = ids.filter((id) => !refs.some((r) => r.id === id));
  return [
    ...(!ids.length ? ['回答未引用本次资料，论断待核查。'] : []),
    ...(ids.length &&
    answer.split(/\n\s*\n/).some((p) => p.replace(/[#*\s]/g, '').length > 20 && !/\[R\d+\]/.test(p))
      ? ['部分段落未附引用，论断待核查。']
      : []),
    ...(unknown.length ? [`引用不在本次资料内：${[...new Set(unknown)].join('、')}`] : []),
  ];
}
