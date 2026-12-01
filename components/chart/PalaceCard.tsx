import type { Palace, Star, ZiweiChart } from '../../lib/ziwei/types';
import { BRANCHES, STEMS } from '../../lib/ziwei/constants';
import {
  classifyStars,
  getBorrowedStars,
  getTwelveGods,
  type TimeLayers,
  type TimeSelection,
} from '../../lib/view/chart';

const huaClass = { 禄: 'badge-lu', 权: 'badge-quan', 科: 'badge-ke', 忌: 'badge-ji' };
export function StarText({ star, layers = [] }: { star: Star; layers?: TimeLayers }) {
  return (
    <span className="chart-star">
      {star.name}
      {star.brightnessRaw && <small>{star.brightnessRaw}</small>}
      {star.siHua && <span className={`sihua-badge ${huaClass[star.siHua]}`}>{star.siHua}</span>}
      {layers.flatMap((layer) =>
        Object.entries(layer.transforms)
          .filter(([, name]) => name === star.name)
          .map(([hua]) => (
            <span
              key={layer.label + hua}
              className={`sihua-badge ${huaClass[hua as keyof typeof huaClass]}`}
            >
              {layer.label}
              {hua}
            </span>
          )),
      )}
    </span>
  );
}
export function StarGroups({
  palace,
  chart,
  layers = [],
}: {
  palace: Palace;
  chart?: ZiweiChart;
  layers?: TimeLayers;
}) {
  const groups = classifyStars(palace.stars);
  const borrowed = chart ? getBorrowedStars(chart, palace) : [];
  return (
    <>
      <div className="chart-major" data-stars="major">
        {groups.major.map((s) => (
          <StarText key={s.name} star={s} layers={layers} />
        ))}
        {borrowed.length > 0 && (
          <span className="chart-borrowed">
            借{' '}
            {borrowed.map((s) => (
              <StarText key={s.name} star={s} layers={layers} />
            ))}
          </span>
        )}
      </div>
      <div className="chart-auxiliary" data-stars="auxiliary">
        辅：
        {groups.auxiliary.length
          ? groups.auxiliary.map((s) => <StarText key={s.name} star={s} layers={layers} />)
          : '—'}
      </div>
      <div className="chart-minor" data-stars="minor">
        杂：
        {groups.minor.length
          ? groups.minor.map((s) => <StarText key={s.name} star={s} layers={layers} />)
          : '—'}
      </div>
    </>
  );
}
export interface PalaceCardProps {
  palace: Palace;
  chart?: ZiweiChart;
  layers?: TimeLayers;
  time?: TimeSelection;
  shierShen?: ReturnType<typeof getTwelveGods>;
  selected?: boolean;
  relation?: string;
  dxMing?: boolean;
  yearMing?: boolean;
  onClick?: () => void;
}
export default function PalaceCard({
  palace,
  chart,
  layers,
  time,
  shierShen,
  selected,
  relation,
  dxMing,
  yearMing,
  onClick,
}: PalaceCardProps) {
  const gods = shierShen ?? (chart ? getTwelveGods(chart, palace.branch, time) : undefined);
  return (
    <button
      type="button"
      aria-pressed={!!selected}
      onClick={onClick}
      className={`chart-palace ${selected ? 'is-selected' : relation ? 'is-related' : ''}`}
    >
      <div className="chart-palace-title">
        <strong>{palace.name.endsWith('宫') ? palace.name : `${palace.name}宫`}</strong>
        <span>
          {STEMS[palace.stem]}
          {BRANCHES[palace.branch]}
        </span>
        {relation && <em>{relation}</em>}
      </div>
      <StarGroups palace={palace} chart={chart} layers={layers} />
      <div className="chart-palace-flags">
        {palace.isShenGong && <span>身宫</span>}
        {dxMing && <span>限命</span>}
        {yearMing && <span>年命</span>}
      </div>
      <div className="chart-palace-footer">
        {palace.daXianAge && (
          <div className={palace.isCurrentDaXian ? 'current-daxian' : ''}>
            大限：{palace.daXianAge.join('–')}岁
          </div>
        )}
        {gods && (
          <div className="chart-gods">
            十二神：<span data-shier-shen="boshi">{gods.boshi}</span>
            <span data-shier-shen="jiangQian">{gods.jiangQian}</span>
            <span data-shier-shen="suiQian">{gods.suiQian}</span>
          </div>
        )}
      </div>
    </button>
  );
}
