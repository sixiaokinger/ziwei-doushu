import type { GengYearSihua } from '../ziwei/school-config';
import { getViewSiHuaByStem } from './sihua';
import type { Palace, Star, SiHua, ZiweiChart } from '../ziwei/types';
import { boshiShenName, jiangQianShenName, suiQianShenName } from '../ziwei/shier-shen';
import {
  CHILDHOOD_DAXIAN_INDEX,
  getChildhoodYears,
  getDaXianYears,
  getChildhoodDaXianPalace,
} from '../ziwei/yunxian-context';
import {
  getDaXianSiHua,
  getLiuNianSiHua,
  getLiuYueSiHua,
  getLiuRiSiHua,
  getYearBranchIndex,
} from '../ziwei/sihua';
import { Lunar, LunarMonth } from 'lunar-javascript';

export const AUXILIARY_STARS = new Set(
  '左辅 右弼 文昌 文曲 天魁 天钺 擎羊 陀罗 火星 铃星 地空 地劫 禄存 天马'.split(' '),
);
export function classifyStars(stars: Star[]) {
  return {
    major: stars.filter((s) => s.type === 'major'),
    auxiliary: stars.filter((s) => s.type !== 'major' && AUXILIARY_STARS.has(s.name)),
    minor: stars.filter((s) => s.type !== 'major' && !AUXILIARY_STARS.has(s.name)),
  };
}
export function getSanFangSiZheng(branch: number): [number, number, number, number] {
  return [branch, (branch + 6) % 12, (branch + 4) % 12, (branch + 8) % 12];
}
export function getBorrowedStars(chart: ZiweiChart, palace: Palace): Star[] {
  const opposite = chart.palaces.find((p) => p.branch === (palace.branch + 6) % 12);
  return (palace.borrowedStars ?? []).flatMap((name) => {
    const star = opposite?.stars.find((s) => s.name === name);
    return star ? [{ ...star }] : [];
  });
}
export const GRID_POS: Record<number, [number, number]> = {
  5: [1, 1],
  6: [1, 2],
  7: [1, 3],
  8: [1, 4],
  4: [2, 1],
  9: [2, 4],
  3: [3, 1],
  10: [3, 4],
  2: [4, 1],
  1: [4, 2],
  0: [4, 3],
  11: [4, 4],
};
export const LEVELS = ['本命', '大限', '流年', '流月', '流日'] as const;
export type ViewLevel = (typeof LEVELS)[number];
export interface TimeSelection {
  level: ViewLevel;
  dx: number;
  year: number;
  month: number;
  day: number;
}
export function getDaXianList(chart: ZiweiChart) {
  const childhood = getChildhoodYears(chart);
  return [
    ...(childhood.length
      ? [
          {
            index: CHILDHOOD_DAXIAN_INDEX,
            years: childhood,
            label: `童限 · 1–${childhood.length}岁 · ${childhood[0]}–${childhood.at(-1)}`,
          },
        ]
      : []),
    ...chart.daXians.map((dx, index) => {
      const years = getDaXianYears(chart, index);
      return { index, years, label: `${dx.startAge}–${dx.endAge}岁 · ${years[0]}–${years.at(-1)}` };
    }),
  ];
}
export function initialTime(chart: ZiweiChart, year = new Date().getFullYear()): TimeSelection {
  const list = getDaXianList(chart);
  const entry = list.find((d) => d.years.includes(year)) ?? list[0];
  return {
    level: '本命',
    dx: entry?.index ?? -1,
    year: entry?.years.includes(year) ? year : (entry?.years[0] ?? year),
    month: 1,
    day: 1,
  };
}
export function getFlowMonths(year: number): { month: number; days: number }[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).flatMap((month) =>
    [month, -month].flatMap((key) => {
      const m = LunarMonth.fromYm(year, key);
      return m ? [{ month: key, days: m.getDayCount() }] : [];
    }),
  );
}
export function getTimeLayers(
  chart: ZiweiChart,
  time: TimeSelection,
  variant: GengYearSihua = 'GYWYT',
) {
  const transforms = (layer: { stemIndex: number }) => getViewSiHuaByStem(layer.stemIndex, variant);
  const depth = LEVELS.indexOf(time.level);
  const layers: { label: string; transforms: Record<SiHua, string> }[] = [];
  const dx = getDaXianSiHua(chart, time.dx, time.year);
  if (depth >= 1 && dx) layers.push({ label: '限', transforms: transforms(dx) });
  const year = getLiuNianSiHua(time.year);
  if (depth >= 2) layers.push({ label: '年', transforms: transforms(year) });
  if (depth >= 3)
    layers.push({
      label: '月',
      transforms: transforms(
        getLiuYueSiHua(year.stemIndex, Math.abs(time.month), {
          isLeapMonth: time.month < 0,
          liuriDay: time.day,
          nextYearStem: (year.stemIndex + 1) % 10,
        }),
      ),
    });
  const day =
    depth >= 4 ? getLiuRiSiHua(time.year, Math.abs(time.month), time.day, time.month < 0) : null;
  if (day) layers.push({ label: '日', transforms: transforms(day) });
  return layers;
}
export type TimeLayers = ReturnType<typeof getTimeLayers>;
export function getTimeMarkers(chart: ZiweiChart, time: TimeSelection) {
  const depth = LEVELS.indexOf(time.level);
  return {
    dx:
      depth >= 1
        ? time.dx === CHILDHOOD_DAXIAN_INDEX
          ? getChildhoodDaXianPalace(chart, time.year)?.branch
          : chart.daXians[time.dx]?.palaceBranch
        : undefined,
    year: depth >= 2 ? getYearBranchIndex(time.year) : undefined,
  };
}
export function getTwelveGods(chart: ZiweiChart, branch: number, time?: TimeSelection) {
  const marker = time ? getTimeMarkers(chart, time) : undefined;
  const anchor = marker?.year ?? marker?.dx ?? chart.lunarInfo.yearBranch;
  return {
    boshi: boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, branch),
    jiangQian: jiangQianShenName(anchor, branch),
    suiQian: suiQianShenName(anchor, branch),
  };
}

/** Display the chart's lunar date, using the lunar new year rather than Li Chun. */
export function formatLunarDate(info: ZiweiChart['lunarInfo']): string {
  const lunar = Lunar.fromYmd(
    info.lunarYear,
    info.isLeapMonth ? -Math.abs(info.lunarMonth) : info.lunarMonth,
    info.lunarDay,
  );
  const display = lunar as typeof lunar & {
    getYearInGanZhi(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
  };
  return `${display.getYearInGanZhi()}年${display.getMonthInChinese()}月${display.getDayInChinese()}`;
}
