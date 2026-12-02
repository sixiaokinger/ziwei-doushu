import type { Person } from '../../lib/archive/types';
import Chat from '../ai/Chat';
import type { GengYearSihua } from '../../lib/ziwei/school-config';
import { useMemo } from 'react';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { BRANCHES, STEMS } from '../../lib/ziwei/constants';
import { detectPatterns } from '../../lib/ziwei/patterns';
import { getCurrentDingZa } from '../../lib/ziwei/patterns-dingza';
import {
  getSanFangSiZheng,
  getTimeLayers,
  getTwelveGods,
  type TimeSelection,
} from '../../lib/view/chart';
import { StarGroups } from './PalaceCard';
import InterpPanel from './InterpPanel';
export const PANEL_TABS = ['命盘分析', '宫位详情', '格局', '运限', 'AI'] as const;
export type PanelTab = (typeof PANEL_TABS)[number];
export default function ChartPanel({
  chart,
  person,
  solarTime,
  gengYearSihua,
  selected,
  time,
  tab,
  onTab,
}: {
  chart: ZiweiChart;
  person?: Person;
  solarTime?: string;
  gengYearSihua?: GengYearSihua;
  selected: number;
  time: TimeSelection;
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
}) {
  const patterns = useMemo(() => detectPatterns(chart), [chart]);
  const hits = useMemo(
    () =>
      getCurrentDingZa(chart).filter(
        (hit, index, all) =>
          all.findIndex((other) => other.name === hit.name && other.note === hit.note) === index,
      ),
    [chart],
  );
  const palace = chart.palaces.find((p) => p.branch === selected)!;
  const layers = getTimeLayers(chart, time, gengYearSihua);
  const gods = getTwelveGods(chart, selected, time);
  return (
    <aside className="chart-panel">
      <div className="chart-panel-tabs" role="tablist" aria-label="命盘面板">
        {PANEL_TABS.map((t) => (
          <button
            type="button"
            role="tab"
            aria-selected={tab === t}
            aria-controls="chart-panel-body"
            key={t}
            onClick={() => onTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="chart-panel-body" id="chart-panel-body" role="tabpanel" aria-label={tab}>
        {tab === '命盘分析' && <InterpPanel chart={chart} patternCount={patterns.length} onPatterns={() => onTab('格局')} onAI={() => onTab('AI')} />}
        {tab === '宫位详情' && (
          <>
            <h2>
              {palace.name} · {STEMS[palace.stem]}
              {BRANCHES[selected]} {palace.isShenGong && <small>身宫</small>}
            </h2>
            <StarGroups palace={palace} chart={chart} layers={layers} />
            <p>十二神：{Object.values(gods).join(' / ')}</p>
            <h3>三方四正</h3>
            {getSanFangSiZheng(selected).map((b, i) => {
              const p = chart.palaces.find((p) => p.branch === b)!;
              return (
                <section key={b} className="chart-detail-card">
                  <h3>
                    {i === 0 ? '本宫' : i === 1 ? '四正' : '三方'} · {BRANCHES[b]}
                    {p.name}
                  </h3>
                  <StarGroups palace={p} chart={chart} layers={layers} />
                </section>
              );
            })}
          </>
        )}
        {tab === '格局' &&
          (['excellent', 'good', 'neutral', 'caution'] as const).map((level, i) => (
            <section key={level}>
              <h2>{['上格', '吉格', '平格', '警示'][i]}</h2>
              {patterns
                .filter((p) => p.level === level)
                .map((p, j) => (
                  <article className="chart-detail-card" key={p.name + j}>
                    <h3>{p.name}</h3>
                    <p>{p.description}</p>
                    {p.conditions &&
                      Object.entries(p.conditions)
                        .filter(([, conditions]) =>
                          conditions.some((condition: string) => condition.trim()),
                        )
                        .map(([key, conditions]) => (
                          <div key={key}>
                            {{ required: '成立条件', bonus: '加分条件', breaking: '破格警示' }[key]}
                            ：{conditions.join('；')}
                          </div>
                        ))}
                    {p.source?.trim() && <p className="chart-muted">出处：{p.source}</p>}
                  </article>
                ))}
              {!patterns.some((p) => p.level === level) && <p className="chart-muted">无命中</p>}
            </section>
          ))}
        {tab === '运限' && (
          <>
            <h2>
              {time.year} · {time.level}四化
            </h2>
            <p className="chart-muted">生年四化始终保留；以下为叠加层</p>
            {layers.map((l) => (
              <section className="chart-detail-card" key={l.label}>
                <h3>{{ 限: '大限', 年: '流年', 月: '流月', 日: '流日' }[l.label]}</h3>
                {Object.entries(l.transforms).map(([hua, star]) => (
                  <p key={hua}>
                    {star}化{hua}
                  </p>
                ))}
              </section>
            ))}
            {!layers.length && (
              <p>
                本命：
                {chart.palaces
                  .flatMap((p) =>
                    p.stars.filter((s) => s.siHua).map((s) => `${s.name}化${s.siHua}`),
                  )
                  .join('、')}
              </p>
            )}
            <h2>当前运限 · 定杂局</h2>
            <p className="chart-muted">按现实当前虚岁 {chart.currentAge} 岁筛选</p>
            {hits.map((h, i) => (
              <article className="chart-detail-card" key={i}>
                <h3>{h.name}</h3>
                <p>{h.note}</p>
                {(h.why || h.detail) && (
                  <details>
                    <summary>依据</summary>
                    {h.why && <p>{h.why}</p>}
                    {h.detail && <p>{h.detail}</p>}
                  </details>
                )}
              </article>
            ))}
            {!hits.length && <p>当前无命中</p>}
          </>
        )}
        {tab === 'AI' &&
          (person ? (
            <Chat
              chart={chart}
              person={person}
              solarTime={solarTime}
              selected={selected}
              focus={`${palace.name}；${time.level}；大限${chart.daXians[time.dx]?.startAge ?? '童限'}–${chart.daXians[time.dx]?.endAge ?? ''}岁；流年${time.year}；流月${time.month}；流日${time.day}；叠加四化${JSON.stringify(layers)}`}
            />
          ) : (
            <p>请先选择人物档案。</p>
          ))}
      </div>
    </aside>
  );
}
