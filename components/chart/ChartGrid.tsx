import type { GengYearSihua } from '../../lib/ziwei/school-config';
import { formatLunarDate } from '../../lib/view/chart';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { BRANCHES } from '../../lib/ziwei/constants';
import {
  GRID_POS,
  getSanFangSiZheng,
  getTimeLayers,
  getTimeMarkers,
  type TimeSelection,
} from '../../lib/view/chart';
import PalaceCard from './PalaceCard';
import { StarText } from './PalaceCard';

export default function ChartGrid({
  chart,
  gengYearSihua,
  selected,
  onSelect,
  time,
  solarTime,
}: {
  chart: ZiweiChart;
  gengYearSihua?: GengYearSihua;
  selected: number;
  onSelect: (branch: number) => void;
  time: TimeSelection;
  solarTime?: string;
}) {
  const branches = getSanFangSiZheng(selected);
  const markers = getTimeMarkers(chart, time);
  const layers = getTimeLayers(chart, time, gengYearSihua);
  const info = chart.birthInfo;
  const orig = info.origInput ?? info;
  const lunar = chart.lunarInfo;
  const summary = branches
    .map(
      (b, i) =>
        `${i === 0 ? '本宫' : i === 1 ? '四正' : '三方'}：${BRANCHES[b]}${chart.palaces.find((p) => p.branch === b)?.name}`,
    )
    .join(' / ');
  const point = (b: number) => {
    const [r, c] = GRID_POS[b];
    return [(c - 0.5) * 25, (r - 0.5) * 25];
  };
  const start = point(selected);
  return (
    <div className="chart-grid">
      {chart.palaces.map((p) => {
        const [r, c] = GRID_POS[p.branch];
        return (
          <div key={p.branch} style={{ gridRow: r, gridColumn: c }}>
            <PalaceCard
              palace={p}
              chart={chart}
              layers={layers}
              time={time}
              selected={p.branch === selected}
              relation={
                p.branch === branches[1]
                  ? '四正'
                  : branches.slice(2).includes(p.branch)
                    ? '三方'
                    : undefined
              }
              dxMing={markers.dx === p.branch}
              yearMing={markers.year === p.branch}
              onClick={() => onSelect(p.branch)}
            />
          </div>
        );
      })}
      <section className="chart-center">
        <div className="chart-center-columns">
          <div>
            <h2>
              {info.name || '出生信息'} · {info.gender === 'male' ? '男' : '女'}
            </h2>
            <p>
              公历：{orig.year}-{orig.month}-{orig.day}
            </p>
            <p>农历：{formatLunarDate(lunar)}</p>
            <p>出生地：{info.city || info.province || '未填写'}</p>
            <p>真太阳时：{solarTime ?? '时辰不详'}</p>
          </div>
          <div>
            <h2>四柱（年月日时）</h2>
            <div className="chart-pillars">
              {lunar.fourPillars?.map((p, i) => (
                <span key={i}>{p}</span>
              ))}
            </div>
            <p>{chart.wuxingJuName}</p>
            <p>
              命主：{chart.mingZhu} / 身主：{chart.shenZhu}
            </p>
          </div>
        </div>
        <p className="chart-relations">{summary}</p>
        <div className="chart-natal">
          <h3>生年四化（本命）</h3>
          {chart.palaces.flatMap((p) =>
            p.stars.filter((s) => s.siHua).map((s) => <StarText key={s.name} star={s} />),
          )}
        </div>
        <p className="chart-mobile-hint">点击宫位查看详情</p>
      </section>
      <svg className="chart-lines" aria-hidden="true">
        {branches.slice(1).map((b) => {
          const end = point(b);
          return (
            <line
              key={b}
              x1={`${start[0]}%`}
              y1={`${start[1]}%`}
              x2={`${end[0]}%`}
              y2={`${end[1]}%`}
            />
          );
        })}
      </svg>
    </div>
  );
}
