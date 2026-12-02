'use client';
import type { Person } from '../../lib/archive/types';
import type { GengYearSihua } from '../../lib/ziwei/school-config';
import { useEffect, useState } from 'react';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { initialTime, getTimeLayers } from '../../lib/view/chart';
import ChartGrid from './ChartGrid';
import TimeAxis from './TimeAxis';
import ChartPanel, { type PanelTab } from './ChartPanel';
import { Sparkles } from 'lucide-react';
export default function ChartWorkspace({
  chart,
  gengYearSihua,
  solarTime,
  person,
}: {
  chart: ZiweiChart;
  gengYearSihua?: GengYearSihua;
  solarTime?: string;
  person?: Person;
}) {
  const [selected, setSelected] = useState(chart.mingGongBranch);
  const [time, setTime] = useState(() => initialTime(chart));
  useEffect(() => {
    const p = new URLSearchParams(location.search).get('palace');
    if (p !== null && /^([0-9]|1[01])$/.test(p)) setSelected(Number(p));
  }, []);
  const [tab, setTab] = useState<PanelTab>('命盘分析');
  return (
    <div className="chart-layout">
      <div className="chart-main">
        <ChartGrid
          chart={chart}
          gengYearSihua={gengYearSihua}
          selected={selected}
          onSelect={(b) => {
            setSelected(b);
            setTab('宫位详情');
          }}
          time={time}
          solarTime={solarTime}
        />
        <TimeAxis chart={chart} time={time} onChange={setTime} />
      </div>
      <ChartPanel
        person={person}
        solarTime={solarTime}
        gengYearSihua={gengYearSihua}
        chart={chart}
        selected={selected}
        time={time}
        tab={tab}
        onTab={setTab}
      />
      <button
        type="button"
        className="chart-floating-ai"
        aria-label="打开 AI 对话"
        onClick={() => {
          if (person) {
            const focus = `${chart.palaces.find((p) => p.branch === selected)?.name}；${time.level}；大限${chart.daXians[time.dx]?.startAge ?? '童限'}–${chart.daXians[time.dx]?.endAge ?? ''}岁；流年${time.year}；流月${time.month}；流日${time.day}；叠加四化${JSON.stringify(getTimeLayers(chart, time, gengYearSihua))}`;
            location.href = `/ai?id=${encodeURIComponent(person.id)}&palace=${selected}&focus=${encodeURIComponent(focus)}`;
            return;
          }
          setTab('AI');
          document
            .getElementById('chart-panel-body')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      >
        <Sparkles size={20} aria-hidden="true" />
        <span>问命盘</span>
      </button>
    </div>
  );
}
