import { useEffect, useRef } from 'react';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { LEVELS, getDaXianList, getFlowMonths, type TimeSelection } from '../../lib/view/chart';
export default function TimeAxis({
  chart,
  time,
  onChange,
}: {
  chart: ZiweiChart;
  time: TimeSelection;
  onChange: (time: TimeSelection) => void;
}) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    root.current?.querySelectorAll<HTMLElement>('.chart-chips').forEach((row) => {
      const active = row.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (active)
        row.scrollLeft = Math.max(
          0,
          active.offsetLeft - row.offsetLeft - row.clientWidth / 2 + active.clientWidth / 2,
        );
    });
  }, [time.dx, time.year]);
  const list = getDaXianList(chart);
  const years = list.find((d) => d.index === time.dx)?.years ?? [];
  const months = getFlowMonths(time.year);
  const days = months.find((m) => m.month === time.month)?.days ?? 29;
  return (
    <nav ref={root} className="chart-time" aria-label="运限时间轴">
      <div className="chart-levels">
        {LEVELS.map((level) => (
          <button
            type="button"
            key={level}
            aria-pressed={time.level === level}
            onClick={() => onChange({ ...time, level })}
          >
            {level}
          </button>
        ))}
        <span>当前{time.level}四化</span>
      </div>
      <div className="chart-time-row">
        <strong>① 大限</strong>
        <div className="chart-chips">
          {list.map((d) => (
            <button
              type="button"
              key={d.index}
              aria-pressed={time.dx === d.index}
              onClick={() =>
                onChange({
                  ...time,
                  dx: d.index,
                  year: d.years.includes(time.year) ? time.year : d.years[0],
                  month: 1,
                  day: 1,
                })
              }
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-time-row">
        <strong>② 流年</strong>
        <div className="chart-chips">
          {years.map((year) => (
            <button
              type="button"
              key={year}
              aria-pressed={time.year === year}
              onClick={() => onChange({ ...time, year, month: 1, day: 1 })}
            >
              {year}
            </button>
          ))}
        </div>
      </div>
      <div className="chart-time-selects">
        <label>
          流月{' '}
          <select
            aria-label="流月"
            value={time.month}
            onChange={(e) => onChange({ ...time, month: Number(e.target.value), day: 1 })}
          >
            {months.map((m) => (
              <option key={m.month} value={m.month}>
                {m.month < 0 ? '闰' : ''}
                {Math.abs(m.month)}月
              </option>
            ))}
          </select>
        </label>
        <label>
          流日{' '}
          <select
            aria-label="流日"
            value={time.day}
            onChange={(e) => onChange({ ...time, day: Number(e.target.value) })}
          >
            {Array.from({ length: days }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1}日
              </option>
            ))}
          </select>
        </label>
        <span>农历流年 · 虚岁；流月、流日叠加四化</span>
      </div>
    </nav>
  );
}
