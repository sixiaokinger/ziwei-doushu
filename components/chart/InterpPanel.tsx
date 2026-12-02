'use client';
import { useEffect, useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { TOPIC_LABEL, type TopicKey } from '../../lib/ziwei/db-analysis';
import { getMingGongSummary } from '../../lib/ziwei/patterns';
import { INTERP_TOPICS, interpKeyFor, loadInterpretation, type Interpretation } from '../../lib/interp/dataset';
import { parseInterpSections } from '../../lib/interp/sections';
import { generateArchetype, type Archetype } from '../../lib/interp/archetype';
import { useSettings } from '../../lib/settings/useSettings';
const styles = { panel: 'interp-panel', badges: 'interp-badges', topics: 'interp-topics', highlight: 'interp-highlight', details: 'interp-details' };

const GROUPS = ['紫府廉武相', '杀破狼', '机月同梁', '巨日'];
const MEMBERS = ['紫微 天府 廉贞 武曲 天相', '七杀 破军 贪狼', '天机 太阴 天同 天梁', '巨门 太阳'];
function OverviewFeatures({ chart, overviewText }: { chart: ZiweiChart; overviewText?: string }) {
  const { settings, ready } = useSettings();
  const [attempt, setAttempt] = useState(0);
  const source = useMemo(() => ({ chart, overviewText, ai: settings.ai, attempt }), [chart, overviewText, settings.ai, attempt]);
  const [state, setState] = useState<{ source: typeof source; result?: Archetype; error?: string }>();
  useEffect(() => {
    if (!ready || !source.ai.apiKey.trim() || !source.overviewText) return;
    const controller = new AbortController();
    generateArchetype({ chart: source.chart, overviewText: source.overviewText, settings: source.ai, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setState({ source, result }); })
      .catch(error => { if (!controller.signal.aborted) setState({ source, error: error instanceof Error ? error.message : '生成失败，请重试。' }); });
    return () => controller.abort();
  }, [source, ready]);
  const current = state?.source === source ? state : undefined;
  const result = current?.result;
  const supported = !!interpKeyFor(chart);
  return <div className="interp-overview">
    {result && <header className="interp-archetype-heading"><h2>{result.gist}</h2><p>{result.chartNote}</p></header>}
    {supported && (ready && !settings.ai.apiKey.trim() ? <p>配置 AI 后可生成命格标题与卡片 <a href="/settings">去设置 ›</a></p>
      : current?.error ? <p role="alert">{current.error} <button type="button" onClick={() => setAttempt(a => a + 1)}>重试</button></p>
      : result ? <div className="interp-cards">{([['advantage', '核心优势'], ['relation', '关系模式'], ['growth', '成长课题']] as const).map(([key, label]) => <article className="interp-card" key={key}><h3>{label}</h3><p>{result[key]}</p><small>AI 生成</small></article>)}</div>
      : overviewText && <div className="interp-cards" role="status" aria-label="正在生成命格标题与卡片">{[0, 1, 2].map(i => <div className="interp-card interp-skeleton" key={i}>正在生成…</div>)}</div>)}
  </div>;
}
export default function InterpPanel({ chart, patternCount, onPatterns, onAI }: {
  chart: ZiweiChart; patternCount: number; onPatterns: () => void; onAI: () => void;
}) {
  const [topic, setTopic] = useState<TopicKey>('overview');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string | undefined; data?: Interpretation; error?: boolean }>({ key: undefined });
  const key = interpKeyFor(chart)?.key;
  useEffect(() => {
    if (!key) return;
    let active = true;
    setState({ key });
    loadInterpretation(chart).then(data => {
      if (active) setState({ key, data: data ?? undefined });
    }).catch(() => { if (active) setState({ key, error: true }); });
    return () => { active = false; };
  }, [chart, key, attempt]);
  const summary = useMemo(() => {
    const own = getMingGongSummary(chart);
    return own.stars.length ? own : getMingGongSummary({ ...chart, mingGongBranch: (chart.mingGongBranch + 6) % 12 });
  }, [chart]);
  const borrowed = !chart.palaces.find(p => p.branch === chart.mingGongBranch)?.stars.some(s => s.type === 'major');
  const group = MEMBERS.findIndex(m => summary.stars[0] && m.split(' ').includes(summary.stars[0]));
  const data = state.key === key ? state.data : undefined;
  const sections = parseInterpSections(data?.[topic] ?? '');
  const primary = sections.filter(s => s.primary).sort((a, b) => {
    const rank = (title: string) => title.includes('一句话定调') ? 0 : title.includes('总览') ? 1 : 2;
    return rank(a.title) - rank(b.title);
  });
  return <section className={styles.panel} aria-label="命盘分析">
    <div className={styles.badges}>
      <span>{borrowed ? '借入 ' : ''}{summary.stars.join('、') || '空宫'} · {summary.nature}</span>
      {group >= 0 && <span>{GROUPS[group]}</span>}
      <button type="button" onClick={onPatterns}>古书格局 {patternCount} 个 ›</button>
    </div>
    <div className={styles.topics} role="tablist" aria-label="分析维度">
      {INTERP_TOPICS.map(t => <button type="button" role="tab" aria-selected={t === topic} aria-controls="interp-topic-body" key={t} onClick={() => setTopic(t)}>{TOPIC_LABEL[t]}</button>)}
    </div>
    <div id="interp-topic-body" role="tabpanel" aria-label={TOPIC_LABEL[topic]} aria-live="polite">
      {topic === 'overview' && <OverviewFeatures chart={chart} overviewText={data?.overview} />}
      {!key ? <p>离线解读支持 1950–2026 年，此命盘超出数据范围。<button type="button" onClick={onAI}>问 AI</button></p>
        : state.key === key && state.error ? <p role="alert">解读分片缺失或读取失败。<button type="button" onClick={() => setAttempt(a => a + 1)}>重试</button> <button type="button" onClick={onAI}>问 AI</button></p>
        : !data ? <p role="status">正在加载本地解读…</p> : <>
          {primary.map((s, i) => <article key={i} className={s.title.includes('一句话定调') ? styles.highlight : undefined}>
            <h3>{s.title}</h3><Markdown remarkPlugins={[remarkGfm]}>{s.body}</Markdown>
          </article>)}
          {sections.some(s => !s.primary) && <details className={styles.details}><summary>想深看再展开</summary>
            {sections.filter(s => !s.primary).map((s, i) => <article key={i}><h3>{s.title}</h3><Markdown remarkPlugins={[remarkGfm]}>{s.body}</Markdown></article>)}
          </details>}
        </>}
    </div>
    <p className="chart-muted"><small>解读文本来自<a href="https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d" target="_blank" rel="noreferrer">紫微斗数开源解读数据集 v4.0</a>（2026-10-15，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>，王多鱼AI）</small></p>
  </section>;
}
