'use client';
import type { GengYearSihua } from '../../lib/ziwei/school-config';
import { useState } from 'react';
import type { ZiweiChart } from '../../lib/ziwei/types';
import { initialTime } from '../../lib/view/chart';
import ChartGrid from './ChartGrid';
import TimeAxis from './TimeAxis';
import ChartPanel, { type PanelTab } from './ChartPanel';
export default function ChartWorkspace({
  chart,
  gengYearSihua,
  solarTime,
}: {
  chart: ZiweiChart;
  gengYearSihua?: GengYearSihua;
  solarTime?: string;
}) {
  const [selected, setSelected] = useState(chart.mingGongBranch);
  const [time, setTime] = useState(() => initialTime(chart));
  const [tab, setTab] = useState<PanelTab>('宫位详情');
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
        aria-label="打开 AI 占位面板"
        onClick={() => {
          setTab('AI');
          document
            .getElementById('chart-panel-body')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      >
        AI
      </button>
    </div>
  );
}
